import type {
  Card,
  GameRoom,
  Player,
  PrivateState,
  RoleType,
  SerializableGameRoom,
} from "./types";
import {
  autoAction,
  checkAction,
  teammatesOf,
  turnFor,
} from "../game/actions";
import { resolveNight } from "../game/resolver";
import {
  ALL_ARTIFACTS,
  CENTER_CARDS,
  MAX_PLAYERS,
  ROLE_MAP,
  deckProblems,
  isAlien,
} from "../game/roles";
import { countVotes, finalRoles, judge } from "../game/winConditions";

const rooms = new Map<string, GameRoom>();

export type Outcome<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const fail = (error: string) => ({ ok: false as const, error });
const done = { ok: true as const };

export const VOTE_TIMER_SECONDS = 60;
const MAX_NAME = 16;

// ─── Helpers ──────────────────────────────────────────────────────────────────

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateRoomCode(): string {
  let code: string;
  do {
    code = Array.from(
      { length: 5 },
      () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
    ).join("");
  } while (rooms.has(code));
  return code;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export function cleanName(name: unknown): string {
  return typeof name === "string" ? name.replace(/\s+/g, " ").trim().slice(0, MAX_NAME) : "";
}

/** Two players called Sam would make the night report impossible to read. */
function uniqueName(room: GameRoom, name: string): string {
  const taken = new Set([...room.players.values()].map((p) => p.name.toLowerCase()));
  let result = name;
  for (let n = 2; taken.has(result.toLowerCase()); n++) result = `${name} ${n}`;
  return result;
}

const freshGame = () => ({
  dealtCards: new Map(),
  dealtCenter: [],
  playerCards: new Map(),
  centerCards: [],
  nightActions: new Map(),
  copied: null,
  reports: new Map(),
  nightLog: [],
  shieldedPlayerIds: new Set<string>(),
  revealedPlayerIds: new Set<string>(),
  revealedCenterIndices: new Set<number>(),
  artifacts: new Map(),
  discussionEndTime: null,
  voteEndTime: null,
  votes: new Map(),
  eliminated: [],
  result: null,
});

// ─── Rooms and players ────────────────────────────────────────────────────────

export function createRoom(hostId: string, hostName: string, socketId: string): GameRoom {
  const code = generateRoomCode();
  const room: GameRoom = {
    code,
    hostId,
    players: new Map([
      [hostId, { id: hostId, name: cleanName(hostName) || "Host", socketId, isConnected: true }],
    ]),
    selectedRoles: [],
    phase: "lobby",
    discussionMinutes: 5,
    ...freshGame(),
    createdAt: Date.now(),
  };
  rooms.set(code, room);
  return room;
}

export function getRoom(code: string): GameRoom | undefined {
  return rooms.get(code.toUpperCase());
}

export function getRoomCount(): number {
  return rooms.size;
}

export function deleteRoom(code: string): void {
  rooms.delete(code);
}

/** Joins a room, or picks up where you left off if you were already in it. */
export function joinRoom(
  code: string,
  playerId: string,
  name: string,
  socketId: string
): Outcome<{ room: GameRoom; player: Player }> {
  const room = getRoom(code);
  if (!room) return fail("There's no game with that code");

  const existing = room.players.get(playerId);
  if (existing) {
    existing.socketId = socketId;
    existing.isConnected = true;
    return { ...done, room, player: existing };
  }

  if (room.phase !== "lobby") return fail("That game has already started");
  if (room.players.size >= MAX_PLAYERS) return fail(`That game is full (${MAX_PLAYERS} players)`);

  const player: Player = {
    id: playerId,
    name: uniqueName(room, cleanName(name) || "Player"),
    socketId,
    isConnected: true,
  };
  room.players.set(playerId, player);
  return { ...done, room, player };
}

/** In the lobby you're gone. Mid-game your cards stay on the table, so you only go offline. */
export function leaveRoom(room: GameRoom, playerId: string): void {
  const player = room.players.get(playerId);
  if (!player) return;
  if (room.phase === "lobby") {
    room.players.delete(playerId);
    if (room.players.size === 0) return deleteRoom(room.code);
    if (room.hostId === playerId) handOverHost(room);
  } else {
    player.isConnected = false;
    if (room.hostId === playerId) handOverHost(room);
  }
}

/** Gives the host's seat to somebody who is actually here. */
export function handOverHost(room: GameRoom): boolean {
  if (room.players.get(room.hostId)?.isConnected) return false;
  const next = [...room.players.values()].find((p) => p.isConnected);
  if (!next) return false;
  room.hostId = next.id;
  return true;
}

export function kickPlayer(room: GameRoom, hostId: string, targetId: string): Outcome {
  if (room.hostId !== hostId) return fail("Only the host can do that");
  if (targetId === hostId) return fail("You can't remove yourself");
  if (room.phase !== "lobby") return fail("You can't remove players during a game");
  if (!room.players.delete(targetId)) return fail("That player already left");
  return done;
}

export function setSelectedRoles(room: GameRoom, hostId: string, roles: unknown): Outcome {
  if (room.hostId !== hostId) return fail("Only the host can do that");
  if (room.phase !== "lobby") return fail("The game has already started");
  if (!Array.isArray(roles) || roles.length > MAX_PLAYERS + CENTER_CARDS + 5) {
    return fail("That deck isn't valid");
  }
  if (!roles.every((r) => ROLE_MAP.has(r))) return fail("That deck has an unknown role");
  room.selectedRoles = roles as RoleType[];
  return done;
}

export function setDiscussionMinutes(room: GameRoom, hostId: string, minutes: unknown): Outcome {
  if (room.hostId !== hostId) return fail("Only the host can do that");
  const n = Math.round(Number(minutes));
  if (!Number.isFinite(n)) return fail("That isn't a number of minutes");
  room.discussionMinutes = Math.max(1, Math.min(10, n));
  return done;
}

// ─── Dealing ──────────────────────────────────────────────────────────────────

export function startGame(room: GameRoom, hostId: string): Outcome {
  if (room.hostId !== hostId) return fail("Only the host can start the game");
  if (room.phase !== "lobby") return fail("The game has already started");

  const offline = [...room.players.values()].find((p) => !p.isConnected);
  if (offline) return fail(`${offline.name} is offline. Wait for them or remove them`);
  const [problem] = deckProblems(room.selectedRoles, room.players.size);
  if (problem) return fail(problem);

  deal(room, shuffle(room.selectedRoles));
  return done;
}

/** Hands out roles in order: one for each player, then the center. */
export function deal(room: GameRoom, roles: RoleType[]): void {
  Object.assign(room, freshGame());
  const cards: Card[] = roles.map((role, id) => ({ id, role }));
  const seats = [...room.players.keys()];

  seats.forEach((id, i) => room.dealtCards.set(id, cards[i]!));
  room.dealtCenter = cards.slice(seats.length);
  // The Alpha Wolf brings an extra Werewolf card along
  if (roles.includes("AlphaWolf")) room.dealtCenter.push({ id: cards.length, role: "Werewolf" });

  room.playerCards = new Map(room.dealtCards);
  room.centerCards = [...room.dealtCenter];
  room.phase = "night-action";
}

// ─── Night ────────────────────────────────────────────────────────────────────

/** The role a player is acting as: the one they were dealt, or the one they copied. */
function roleNow(room: GameRoom, playerId: string): RoleType | null {
  if (room.copied?.copierId === playerId) return room.copied.role;
  return room.dealtCards.get(playerId)?.role ?? null;
}

function teammates(room: GameRoom, playerId: string): string[] | null {
  const role = roleNow(room, playerId);
  const dealt = new Map([...room.dealtCards].map(([id, card]) => [id, card.role]));
  return role && teammatesOf(playerId, role, dealt);
}

/** What a player has to decide right now. */
const currentTurn = (room: GameRoom, playerId: string) =>
  turnFor(roleNow(room, playerId)!, teammates(room, playerId), {
    playerId,
    seats: [...room.players.keys()],
    centerCount: room.dealtCenter.length,
  });

const mustCopyFirst = (room: GameRoom, playerId: string) =>
  room.dealtCards.get(playerId)?.role === "Doppelganger" && room.copied?.copierId !== playerId;

export function submitNightAction(room: GameRoom, playerId: string, raw: unknown): Outcome {
  if (room.phase !== "night-action") return fail("The night is over");
  if (!room.dealtCards.has(playerId)) return fail("You aren't in this game");
  if (room.nightActions.has(playerId)) return fail("You already made your move");

  const { spec, ctx } = currentTurn(room, playerId);
  const checked = checkAction(spec, raw, ctx);
  if ("error" in checked) return fail(checked.error);

  // The Doppelganger finds out who they are straight away, then takes a second turn as that role
  if (mustCopyFirst(room, playerId)) {
    const target = checked.action.players[0]!;
    room.copied = { copierId: playerId, playerId: target, role: room.dealtCards.get(target)!.role };
    return done;
  }

  room.nightActions.set(playerId, checked.action);
  if (room.nightActions.size === room.players.size) endNight(room);
  return done;
}

export function isNightStalled(room: GameRoom): boolean {
  if (room.phase !== "night-action") return false;
  return [...room.players.values()].every((p) => !p.isConnected || room.nightActions.has(p.id));
}

/** Lets the host move on when the only missing moves belong to players who dropped out. */
export function continueNight(room: GameRoom, hostId: string): Outcome {
  if (room.hostId !== hostId) return fail("Only the host can do that");
  if (!isNightStalled(room)) return fail("Somebody is still choosing");
  for (const id of room.players.keys()) {
    while (room.phase === "night-action" && !room.nightActions.has(id)) {
      const { spec, ctx } = currentTurn(room, id);
      submitNightAction(room, id, autoAction(spec, ctx));
    }
  }
  return done;
}

function endNight(room: GameRoom): void {
  const outcome = resolveNight({
    seats: [...room.players.keys()],
    names: new Map([...room.players.values()].map((p) => [p.id, p.name])),
    playerCards: room.dealtCards,
    centerCards: room.dealtCenter,
    actions: room.nightActions,
    copied: room.copied,
    // An Alien Artifact would make no sense in a game without aliens
    artifactPool: room.selectedRoles.some(isAlien)
      ? ALL_ARTIFACTS
      : ALL_ARTIFACTS.filter((a) => a !== "AlienArtifact"),
  });
  Object.assign(room, outcome);
  room.phase = "night-result";
}

// ─── Day and vote ─────────────────────────────────────────────────────────────

export function startDay(room: GameRoom, hostId: string): Outcome {
  if (room.hostId !== hostId) return fail("Only the host can do that");
  if (room.phase !== "night-result") return fail("It isn't morning yet");
  room.phase = "day";
  room.discussionEndTime = Date.now() + room.discussionMinutes * 60_000;
  return done;
}

export function startVote(room: GameRoom): Outcome {
  if (room.phase !== "day") return fail("It isn't time to vote");
  room.phase = "vote";
  room.discussionEndTime = null;
  room.voteEndTime = Date.now() + VOTE_TIMER_SECONDS * 1000;
  return done;
}

export function submitVote(room: GameRoom, voterId: string, targetId: unknown): Outcome {
  if (room.phase !== "vote") return fail("It isn't time to vote");
  if (!room.players.has(voterId)) return fail("You aren't in this game");
  if (room.votes.has(voterId)) return fail("You already voted");
  if (typeof targetId !== "string" || !room.players.has(targetId)) return fail("Pick a player");
  if (targetId === voterId) return fail("You can't vote for yourself");

  room.votes.set(voterId, targetId);
  if (room.votes.size === room.players.size) finishVote(room);
  return done;
}

/** Counts up. Anybody who hasn't voted by now has missed their chance. */
export function finishVote(room: GameRoom): void {
  if (room.phase !== "vote") return;
  for (const id of room.players.keys()) {
    if (!room.votes.has(id)) room.votes.set(id, null);
  }
  const input = { ...room, seats: [...room.players.keys()] };
  const roles = finalRoles(input);
  room.eliminated = countVotes(input, roles);
  room.result = judge(input, room.eliminated, roles);
  room.voteEndTime = null;
  room.phase = "result";
}

export function resetGame(room: GameRoom, hostId: string): Outcome {
  if (room.hostId !== hostId) return fail("Only the host can do that");
  Object.assign(room, freshGame());
  room.phase = "lobby";
  return done;
}

// ─── What everybody may see ───────────────────────────────────────────────────

export function serializeRoom(room: GameRoom): SerializableGameRoom {
  const isDay = room.phase === "day" || room.phase === "vote" || room.phase === "result";
  const list = (cards: Map<string, Card>) =>
    [...cards].map(([playerId, card]) => ({ playerId, card }));

  return {
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    players: [...room.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      isConnected: p.isConnected,
      isHost: p.id === room.hostId,
    })),
    selectedRoles: room.selectedRoles,
    centerCount: room.dealtCenter.length || CENTER_CARDS,
    nightStalled: isNightStalled(room),
    discussionMinutes: room.discussionMinutes,
    now: Date.now(),
    discussionEndTime: room.discussionEndTime,
    voteEndTime: room.voteEndTime,
    votesSubmittedCount: room.votes.size,
    shieldedPlayerIds: isDay ? [...room.shieldedPlayerIds] : [],
    artifactPlayerIds: isDay ? [...room.artifacts.keys()] : [],
    revealedPlayers: isDay
      ? [...room.revealedPlayerIds].map((playerId) => ({
          playerId,
          role: room.playerCards.get(playerId)!.role,
        }))
      : [],
    revealedCenter: isDay
      ? [...room.revealedCenterIndices].map((index) => ({
          index,
          role: room.centerCards[index]!.role,
        }))
      : [],
    result:
      room.phase === "result" && room.result
        ? {
            ...room.result,
            eliminated: room.eliminated,
            votes: [...room.votes].map(([voterId, targetId]) => ({ voterId, targetId })),
            dealtPlayers: list(room.dealtCards),
            dealtCenter: room.dealtCenter,
            finalPlayers: list(room.playerCards),
            finalCenter: room.centerCards,
            artifacts: [...room.artifacts].map(([playerId, artifact]) => ({ playerId, artifact })),
            nightLog: room.nightLog,
          }
        : null,
  };
}

export function privateState(room: GameRoom, playerId: string): PrivateState {
  const isNight = room.phase === "night-action";
  const isDay = room.phase === "day" || room.phase === "vote" || room.phase === "result";
  const copied = room.copied?.copierId === playerId ? room.copied : null;
  return {
    role: room.dealtCards.get(playerId)?.role ?? null,
    copied: copied && { playerId: copied.playerId, role: copied.role },
    teammates: teammates(room, playerId),
    hasSubmitted: room.nightActions.has(playerId),
    report: isNight ? null : (room.reports.get(playerId) ?? null),
    artifact: isDay ? (room.artifacts.get(playerId) ?? null) : null,
    hasVoted: room.votes.has(playerId),
  };
}

// ─── Cleanup of abandoned rooms ───────────────────────────────────────────────

const DAY_MS = 24 * 60 * 60 * 1000;

setInterval(() => {
  const cutoff = Date.now() - DAY_MS;
  for (const [code, room] of rooms) {
    const empty = [...room.players.values()].every((p) => !p.isConnected);
    if (room.createdAt < cutoff && empty) rooms.delete(code);
  }
}, 60 * 60 * 1000).unref();
