import type { Server as SocketIOServer, Socket } from "socket.io";
import type { NightAction, RoleType, ArtifactType } from "./store/types";
import {
  createRoom,
  getRoom,
  addPlayer,
  reconnectPlayer,
  disconnectPlayer,
  findRoomBySocketId,
  kickPlayer,
  setSelectedRoles,
  setDiscussionMinutes,
  startGame,
  submitNightAction,
  submitDoppelgangerSubAction,
  startDay,
  endDiscussion,
  submitVote,
  resetGame,
  serializeRoom,
  allSubmitted,
  VOTE_TIMER_SECONDS,
} from "./store/gameStore";
import { resolveNightActions } from "./game/resolver";
import { resolveEliminations, evaluateWinners } from "./game/winConditions";
import { getRoleDefinition } from "./game/roles";

function emitRoomState(io: SocketIOServer, roomCode: string): void {
  const room = getRoom(roomCode);
  if (!room) return;
  io.to(roomCode).emit("room:state", serializeRoom(room));
}

function emitSubmissionsCount(io: SocketIOServer, roomCode: string): void {
  const room = getRoom(roomCode);
  if (!room) return;
  io.to(roomCode).emit("game:submissions-count", {
    submitted: room.nightActions.size,
    total: room.players.size,
  });
}

export function registerSocketHandlers(io: SocketIOServer): void {
  io.on("connection", (socket: Socket) => {

    // ── room:create ──────────────────────────────────────────────────────────
    socket.on(
      "room:create",
      (data: { playerId: string; name: string }) => {
        const room = createRoom(data.playerId, data.name.trim(), socket.id);
        socket.join(room.code);
        socket.emit("room:created", { code: room.code });
        emitRoomState(io, room.code);
      }
    );

    // ── room:join ────────────────────────────────────────────────────────────
    socket.on(
      "room:join",
      (data: { playerId: string; name: string; roomCode: string }) => {
        const code = data.roomCode.toUpperCase();
        const existingRoom = getRoom(code);

        if (!existingRoom) {
          socket.emit("room:error", { message: "Room not found" });
          return;
        }

        // Reconnect path: player already in room
        if (existingRoom.players.has(data.playerId)) {
          const room = reconnectPlayer(code, data.playerId, socket.id);
          if (!room) return;
          socket.join(code);
          socket.emit("room:joined", { code });
          emitRoomState(io, code);

          // Re-send private data if applicable
          if (room.phase === "night-result") {
            const result = room.nightResults.get(data.playerId);
            if (result) socket.emit("game:night-result", { result });
          }
          if (room.phase === "night-action") {
            const myRole = room.originalCards.get(data.playerId);
            if (myRole) socket.emit("game:your-role", { role: myRole });
          }
          return;
        }

        const result = addPlayer(code, data.playerId, data.name, socket.id);
        if ("error" in result) {
          socket.emit("room:error", { message: result.error });
          return;
        }

        socket.join(code);
        socket.emit("room:joined", { code });
        emitRoomState(io, code);
      }
    );

    // ── room:kick ────────────────────────────────────────────────────────────
    socket.on("room:kick", (data: { targetPlayerId: string }) => {
      const found = findRoomBySocketId(socket.id);
      if (!found) return;
      const { room, playerId } = found;

      // Capture socketId BEFORE kickPlayer removes the player from the room
      const kickedPlayer = room.players.get(data.targetPlayerId);

      const result = kickPlayer(room.code, playerId, data.targetPlayerId);
      if ("error" in result) {
        socket.emit("room:error", { message: result.error });
        return;
      }

      if (kickedPlayer) {
        io.to(kickedPlayer.socketId).emit("room:kicked");
      }

      emitRoomState(io, room.code);
    });

    // ── room:set-roles ───────────────────────────────────────────────────────
    socket.on("room:set-roles", (data: { roles: RoleType[] }) => {
      const found = findRoomBySocketId(socket.id);
      if (!found) return;
      const { room, playerId } = found;

      const result = setSelectedRoles(room.code, playerId, data.roles);
      if ("error" in result) {
        socket.emit("room:error", { message: result.error });
        return;
      }

      emitRoomState(io, room.code);
    });

    // ── game:set-timer ───────────────────────────────────────────────────────
    socket.on("game:set-timer", (data: { minutes: number }) => {
      const found = findRoomBySocketId(socket.id);
      if (!found) return;
      const { room, playerId } = found;

      const result = setDiscussionMinutes(room.code, playerId, data.minutes);
      if (!("error" in result)) emitRoomState(io, room.code);
    });

    // ── room:start-game ──────────────────────────────────────────────────────
    socket.on("room:start-game", () => {
      const found = findRoomBySocketId(socket.id);
      if (!found) return;
      const { room, playerId } = found;

      const result = startGame(room.code, playerId);
      if ("error" in result) {
        socket.emit("room:error", { message: result.error });
        return;
      }

      // Emit private role to each player
      for (const [pid, player] of result.room.players) {
        const role = result.room.originalCards.get(pid);
        if (role) {
          io.to(player.socketId).emit("game:your-role", { role });
        }
      }

      emitRoomState(io, room.code);
    });

    // ── game:night-action ─────────────────────────────────────────────────────
    socket.on("game:night-action", (data: { action: NightAction }) => {
      const found = findRoomBySocketId(socket.id);
      if (!found) return;
      const { room, playerId } = found;

      const result = submitNightAction(room.code, playerId, data.action);

      if (result.status === "error") {
        socket.emit("room:error", { message: result.error });
        return;
      }

      if (result.status === "doppelganger-step1") {
        socket.emit("game:doppelganger-viewed", { role: result.viewedRole });
        if (!result.needsSubAction) {
          emitSubmissionsCount(io, room.code);
          checkAndResolve(io, room.code);
        }
        return;
      }

      if (result.status === "witch-peek") {
        socket.emit("game:witch-center", { card: result.centerCard });
        return;
      }

      emitSubmissionsCount(io, room.code);

      if (result.status === "all-submitted") {
        checkAndResolve(io, room.code);
      }
    });

    // ── game:doppelganger-sub-action ─────────────────────────────────────────
    socket.on("game:doppelganger-sub-action", (data: { action: NightAction }) => {
      const found = findRoomBySocketId(socket.id);
      if (!found) return;
      const { room, playerId } = found;

      const result = submitDoppelgangerSubAction(room.code, playerId, data.action);

      if (result.status === "error") {
        socket.emit("room:error", { message: result.error });
        return;
      }

      emitSubmissionsCount(io, room.code);

      if (result.status === "all-submitted") {
        checkAndResolve(io, room.code);
      }
    });

    // ── game:start-day ────────────────────────────────────────────────────────
    socket.on("game:start-day", () => {
      const found = findRoomBySocketId(socket.id);
      if (!found) return;
      const { room, playerId } = found;

      const result = startDay(room.code, playerId);
      if ("error" in result) {
        socket.emit("room:error", { message: result.error });
        return;
      }

      emitRoomState(io, room.code);

      // Server-side discussion timer
      const endTime = result.room.discussionEndTime!;
      const remaining = endTime - Date.now();
      if (remaining > 0) {
        setTimeout(() => {
          const r = getRoom(room.code);
          if (r && r.phase === "day") {
            endDiscussion(room.code);
            emitRoomState(io, room.code);
            scheduleVoteTimeout(io, room.code);
          }
        }, remaining);
      }
    });

    // ── game:end-discussion ───────────────────────────────────────────────────
    socket.on("game:end-discussion", () => {
      const found = findRoomBySocketId(socket.id);
      if (!found) return;
      const { room, playerId } = found;

      const r = getRoom(room.code);
      if (!r || r.hostId !== playerId) return;

      endDiscussion(room.code);
      emitRoomState(io, room.code);
      scheduleVoteTimeout(io, room.code);
    });

    // ── game:vote ─────────────────────────────────────────────────────────────
    socket.on("game:vote", (data: { targetId: string | null }) => {
      const found = findRoomBySocketId(socket.id);
      if (!found) return;
      const { room, playerId } = found;

      const result = submitVote(room.code, playerId, data.targetId);

      if (result.status === "error") {
        socket.emit("room:error", { message: result.error });
        return;
      }

      if (result.status === "all-voted") {
        resolveVotesAndFinish(io, room.code);
        return;
      }

      emitRoomState(io, room.code);
    });

    // ── game:reset ────────────────────────────────────────────────────────────
    socket.on("game:reset", () => {
      const found = findRoomBySocketId(socket.id);
      if (!found) return;
      const { room, playerId } = found;

      const result = resetGame(room.code, playerId);
      if ("error" in result) return;

      emitRoomState(io, room.code);
    });

    // ── disconnect ────────────────────────────────────────────────────────────
    socket.on("disconnect", () => {
      const found = findRoomBySocketId(socket.id);
      if (!found) return;
      const { room, playerId } = found;

      disconnectPlayer(room.code, playerId);
      emitRoomState(io, room.code);
    });
  });
}

// ─── Vote timeout helper ──────────────────────────────────────────────────────

function resolveVotesAndFinish(io: SocketIOServer, roomCode: string): void {
  const room = getRoom(roomCode);
  if (!room || room.phase !== "vote") return;

  const eliminated = resolveEliminations(room);
  const winners = evaluateWinners(room, eliminated);

  room.eliminatedPlayerIds = eliminated;
  room.winners = winners;
  room.phase = "result";

  emitRoomState(io, roomCode);
}

function scheduleVoteTimeout(io: SocketIOServer, roomCode: string): void {
  setTimeout(() => {
    const room = getRoom(roomCode);
    if (!room || room.phase !== "vote") return;

    // Auto-submit null (no kill) for every player who hasn't voted yet
    for (const playerId of room.players.keys()) {
      if (!room.votes.has(playerId)) {
        room.votes.set(playerId, null);
      }
    }

    resolveVotesAndFinish(io, roomCode);
  }, VOTE_TIMER_SECONDS * 1000);
}

// ─── Night resolution helper ──────────────────────────────────────────────────

function checkAndResolve(io: SocketIOServer, roomCode: string): void {
  const room = getRoom(roomCode);
  if (!room || room.phase !== "night-action") return;
  if (!allSubmitted(room)) return;

  const results = resolveNightActions(room);

  // Send each player their private result
  for (const [pid, player] of room.players) {
    const result = results.get(pid);
    if (result) {
      io.to(player.socketId).emit("game:night-result", { result });
    }
  }

  emitRoomState(io, roomCode);
}
