import type { Server as SocketIOServer, Socket } from "socket.io";
import type { GameRoom } from "./store/types";
import {
  cleanName,
  continueNight,
  createRoom,
  finishVote,
  getRoom,
  handOverHost,
  joinRoom,
  kickPlayer,
  leaveRoom,
  privateState,
  resetGame,
  serializeRoom,
  setCardsEach,
  setDiscussionMinutes,
  setSelectedRoles,
  startDay,
  startGame,
  startVote,
  submitNightAction,
  submitVote,
  type Outcome,
} from "./store/gameStore";

/** How long a host may be gone before somebody else gets the job. */
export const HOST_GRACE_MS = 20_000;

// One countdown per room, so a timer from an old game can never end a new one
const countdowns = new Map<string, NodeJS.Timeout>();

/** Player ids also name the places on the table, which use "#", so that can't be part of one. */
const isPlayerId = (id: unknown): id is string => typeof id === "string" && /^[\w-]{1,64}$/.test(id);

function stopCountdown(code: string) {
  clearTimeout(countdowns.get(code));
  countdowns.delete(code);
}

/**
 * Sends everybody the public state together with their own secrets. One message,
 * so nobody ever draws a new phase with the secrets of the old one.
 */
function sync(io: SocketIOServer, room: GameRoom): void {
  const state = serializeRoom(room);
  for (const player of room.players.values()) {
    if (player.isConnected) {
      io.to(player.socketId).emit("room:state", state, privateState(room, player.id));
    }
  }
}

/** Starts the right countdown for the phase the room is in, or stops it. */
function updateCountdown(io: SocketIOServer, room: GameRoom): void {
  stopCountdown(room.code);
  const end = room.phase === "day" ? room.discussionEndTime : room.voteEndTime;
  if (!end || (room.phase !== "day" && room.phase !== "vote")) return;
  countdowns.set(
    room.code,
    setTimeout(() => {
      if (room.phase === "day") startVote(room);
      else finishVote(room);
      updateCountdown(io, room);
      sync(io, room);
    }, Math.max(0, end - Date.now()))
  );
}

/** If the host is still missing after a while, somebody who is here takes over. */
function checkHostLater(io: SocketIOServer, room: GameRoom): void {
  setTimeout(() => {
    if (getRoom(room.code) === room && handOverHost(room)) sync(io, room);
  }, HOST_GRACE_MS).unref();
}

export function registerSocketHandlers(io: SocketIOServer): void {
  io.on("connection", (socket: Socket) => {
    const error = (message: string) => socket.emit("room:error", { message });

    /** The room and player this socket speaks for, as long as it's still the current one. */
    const seat = (): { room: GameRoom; playerId: string } | null => {
      const { code, playerId } = socket.data as { code?: string; playerId?: string };
      const room = code ? getRoom(code) : undefined;
      if (!room || !playerId || room.players.get(playerId)?.socketId !== socket.id) return null;
      return { room, playerId };
    };

    const sitDown = (room: GameRoom, playerId: string) => {
      socket.data = { code: room.code, playerId };
      void socket.join(room.code);
    };

    const leave = () => {
      const found = seat();
      if (!found) return;
      leaveRoom(found.room, found.playerId);
      void socket.leave(found.room.code);
      socket.data = {};
      sync(io, found.room);
    };

    /** An event that changes the game. Bad input gets a message, everything else gets synced. */
    const on = (event: string, run: (room: GameRoom, playerId: string, data: Record<string, unknown>) => Outcome) => {
      socket.on(event, (data?: Record<string, unknown>) => {
        const found = seat();
        if (!found) return error("You aren't in this game any more");
        const before = found.room.phase;
        const result = run(found.room, found.playerId, data ?? {});
        if (!result.ok) return error(result.error);
        if (found.room.phase !== before) updateCountdown(io, found.room);
        sync(io, found.room);
      });
    };

    // ── Coming and going ─────────────────────────────────────────────────────

    socket.on("room:create", (data?: { playerId?: string; name?: string }) => {
      if (!isPlayerId(data?.playerId)) return error("Try reloading the page");
      if (!cleanName(data.name)) return error("Enter your name first");
      leave();
      const room = createRoom(data.playerId, data.name!, socket.id);
      sitDown(room, data.playerId);
      socket.emit("room:created", { code: room.code });
      sync(io, room);
    });

    socket.on("room:join", (data?: { playerId?: string; name?: string; roomCode?: string }) => {
      if (!isPlayerId(data?.playerId)) return error("Try reloading the page");
      if (typeof data.roomCode !== "string") return error("Enter a game code");
      const code = data.roomCode.trim().toUpperCase();

      const current = seat();
      if (current && current.room.code !== code) leave();

      const result = joinRoom(code, data.playerId, data.name ?? "", socket.id);
      if (!result.ok) {
        socket.emit("room:join-failed", { message: result.error });
        return;
      }
      sitDown(result.room, data.playerId);
      socket.emit("room:joined", { code });
      sync(io, result.room);
      if (!result.room.players.get(result.room.hostId)?.isConnected) checkHostLater(io, result.room);
    });

    socket.on("room:leave", leave);

    socket.on("disconnect", () => {
      const found = seat();
      if (!found) return;
      const { room, playerId } = found;
      room.players.get(playerId)!.isConnected = false;
      sync(io, room);
      checkHostLater(io, room);
    });

    // ── Lobby ────────────────────────────────────────────────────────────────

    on("room:kick", (room, playerId, data) => {
      const target = room.players.get(String(data.targetPlayerId));
      const result = kickPlayer(room, playerId, String(data.targetPlayerId));
      if (result.ok && target) {
        io.to(target.socketId).emit("room:kicked");
        io.in(target.socketId).socketsLeave(room.code);
      }
      return result;
    });
    on("room:set-roles", (room, playerId, data) => setSelectedRoles(room, playerId, data.roles));
    on("game:set-timer", (room, playerId, data) => setDiscussionMinutes(room, playerId, data.minutes));
    on("game:set-cards", (room, playerId, data) => setCardsEach(room, playerId, data.cards));
    on("room:start-game", startGame);

    // ── Game ─────────────────────────────────────────────────────────────────

    on("game:night-action", (room, playerId, data) => submitNightAction(room, playerId, data.action, data.turn));
    on("game:continue-night", continueNight);
    on("game:start-day", startDay);
    on("game:end-discussion", (room, playerId) =>
      room.hostId === playerId ? startVote(room) : { ok: false, error: "Only the host can do that" }
    );
    on("game:vote", (room, playerId, data) => submitVote(room, playerId, data.targetId));
    on("game:reset", resetGame);
  });
}
