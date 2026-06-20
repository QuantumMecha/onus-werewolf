import type {
  GameRoom,
  GamePhase,
  Player,
  RoleType,
  ArtifactType,
  NightAction,
  SerializableGameRoom,
  WinnerResult,
} from "./types";
import { ROLE_DEFINITIONS, getRoleDefinition } from "../game/roles";

const rooms = new Map<string, GameRoom>();

// ─── Room code generation ─────────────────────────────────────────────────────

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

// ─── Fisher-Yates shuffle ──────────────────────────────────────────────────────

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

// ─── CRUD ─────────────────────────────────────────────────────────────────────

export function createRoom(
  hostId: string,
  hostName: string,
  hostSocketId: string
): GameRoom {
  const code = generateRoomCode();
  const host: Player = {
    id: hostId,
    name: hostName,
    socketId: hostSocketId,
    isConnected: true,
  };
  const room: GameRoom = {
    code,
    hostId,
    players: new Map([[hostId, host]]),
    selectedRoles: [],
    phase: "lobby",
    originalCards: new Map(),
    playerCards: new Map(),
    centerCards: ["Villager", "Villager", "Villager"],
    alphaCenterCard: null,
    shieldedPlayerId: null,
    nightActions: new Map(),
    nightResults: new Map(),
    doppelgangerState: null,
    doppelgangerSubActionNeeded: false,
    witchPeekedCard: null,
    revealedPlayerIds: new Set(),
    revealedCenterIndices: new Set(),
    discussionEndTime: null,
    discussionMinutes: 5,
    assignedArtifacts: new Map(),
    votes: new Map(),
    voteEndTime: null,
    eliminatedPlayerIds: [],
    winners: [],
    movedPlayerIds: [],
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

export function addPlayer(
  code: string,
  playerId: string,
  name: string,
  socketId: string
): { room: GameRoom; player: Player } | { error: string } {
  const room = getRoom(code);
  if (!room) return { error: "Room not found" };
  if (room.phase !== "lobby") return { error: "Game already in progress" };
  if (room.players.size >= 12) return { error: "Room is full (max 12 players)" };

  const player: Player = {
    id: playerId,
    name: name.trim().slice(0, 20),
    socketId,
    isConnected: true,
  };
  room.players.set(playerId, player);
  return { room, player };
}

export function reconnectPlayer(
  code: string,
  playerId: string,
  newSocketId: string
): GameRoom | null {
  const room = getRoom(code);
  if (!room) return null;
  const player = room.players.get(playerId);
  if (!player) return null;
  player.socketId = newSocketId;
  player.isConnected = true;
  return room;
}

export function disconnectPlayer(code: string, playerId: string): void {
  const room = getRoom(code);
  if (!room) return;
  const player = room.players.get(playerId);
  if (player) player.isConnected = false;
}

export function findRoomBySocketId(
  socketId: string
): { room: GameRoom; playerId: string } | null {
  for (const room of rooms.values()) {
    for (const [playerId, player] of room.players) {
      if (player.socketId === socketId) {
        return { room, playerId };
      }
    }
  }
  return null;
}

export function kickPlayer(
  code: string,
  hostId: string,
  targetId: string
): { room: GameRoom } | { error: string } {
  const room = getRoom(code);
  if (!room) return { error: "Room not found" };
  if (room.hostId !== hostId) return { error: "Not the host" };
  if (targetId === hostId) return { error: "Cannot kick yourself" };
  if (room.phase !== "lobby") return { error: "Cannot kick during game" };
  room.players.delete(targetId);
  return { room };
}

export function setSelectedRoles(
  code: string,
  hostId: string,
  roles: RoleType[]
): { room: GameRoom } | { error: string } {
  const room = getRoom(code);
  if (!room) return { error: "Room not found" };
  if (room.hostId !== hostId) return { error: "Not the host" };
  if (room.phase !== "lobby") return { error: "Game already in progress" };

  // Validate all roles exist
  for (const r of roles) {
    try { getRoleDefinition(r); } catch {
      return { error: `Unknown role: ${r}` };
    }
  }

  room.selectedRoles = roles;
  return { room };
}

export function setDiscussionMinutes(
  code: string,
  hostId: string,
  minutes: number
): { room: GameRoom } | { error: string } {
  const room = getRoom(code);
  if (!room) return { error: "Room not found" };
  if (room.hostId !== hostId) return { error: "Not the host" };
  room.discussionMinutes = Math.max(1, Math.min(10, minutes));
  return { room };
}

// ─── Game start / card dealing ────────────────────────────────────────────────

export function startGame(
  code: string,
  hostId: string
): { room: GameRoom } | { error: string } {
  const room = getRoom(code);
  if (!room) return { error: "Room not found" };
  if (room.hostId !== hostId) return { error: "Not the host" };
  if (room.phase !== "lobby") return { error: "Game already started" };

  const playerCount = room.players.size;
  const required = playerCount + 3;
  if (room.selectedRoles.length !== required) {
    return {
      error: `Select exactly ${required} roles (${playerCount} players + 3 center)`,
    };
  }

  const shuffled = shuffle(room.selectedRoles);
  const playerIds = [...room.players.keys()];

  playerIds.forEach((id, i) => {
    const role = shuffled[i]!;
    room.originalCards.set(id, role);
    room.playerCards.set(id, role);
  });

  room.centerCards = [
    shuffled[playerCount]!,
    shuffled[playerCount + 1]!,
    shuffled[playerCount + 2]!,
  ];

  // Alpha Wolf brings an extra Werewolf to center
  if (room.selectedRoles.includes("AlphaWolf")) {
    room.alphaCenterCard = "Werewolf";
  }

  room.phase = "night-action";
  room.nightActions = new Map();
  room.nightResults = new Map();
  room.doppelgangerState = null;
  room.doppelgangerSubActionNeeded = false;
  room.witchPeekedCard = null;
  room.shieldedPlayerId = null;
  room.revealedPlayerIds = new Set();
  room.revealedCenterIndices = new Set();
  room.assignedArtifacts = new Map();
  room.votes = new Map();
  room.voteEndTime = null;
  room.eliminatedPlayerIds = [];
  room.winners = [];
  room.movedPlayerIds = [];

  return { room };
}

// ─── Night action submission ───────────────────────────────────────────────────

export type SubmitResult =
  | { status: "accepted"; room: GameRoom }
  | { status: "doppelganger-step1"; room: GameRoom; viewedRole: RoleType; needsSubAction: boolean }
  | { status: "witch-peek"; room: GameRoom; centerCard: RoleType }
  | { status: "all-submitted"; room: GameRoom }
  | { status: "error"; error: string };

export function submitNightAction(
  code: string,
  playerId: string,
  action: NightAction
): SubmitResult {
  const room = getRoom(code);
  if (!room) return { status: "error", error: "Room not found" };
  if (room.phase !== "night-action")
    return { status: "error", error: "Not in night action phase" };

  const originalRole = room.originalCards.get(playerId);
  if (!originalRole) return { status: "error", error: "Player card not found" };

  // Doppelganger step 1: view-player
  if (originalRole === "Doppelganger" && action.type === "view-player") {
    const viewedRole = room.originalCards.get(action.targetPlayerId);
    if (!viewedRole) return { status: "error", error: "Target player not found" };

    room.doppelgangerState = {
      viewedRole,
      viewedPlayerId: action.targetPlayerId,
    };

    const roleDef = getRoleDefinition(viewedRole);
    const needsSubAction =
      roleDef.hasNightAction &&
      !["Werewolf", "AlphaWolf", "MysticWolf", "DreamWolf", "Mason", "Minion", "Insomniac",
        "Alien", "Groob", "Zerb", "SyntheticAlien", "Leader", "Cow", "Rascal", "Blob",
        "Squire", "Beholder", "TheThing", "Empath"].includes(viewedRole);

    room.doppelgangerSubActionNeeded = needsSubAction;

    if (!needsSubAction) {
      room.nightActions.set(playerId, action);
    }

    return { status: "doppelganger-step1", room, viewedRole, needsSubAction };
  }

  // Witch peek
  if (originalRole === "Witch" && action.type === "view-center") {
    const centerCard = room.centerCards[action.centerIndex];
    room.witchPeekedCard = { playerId, centerIndex: action.centerIndex };
    return { status: "witch-peek", room, centerCard };
  }

  room.nightActions.set(playerId, action);

  if (allSubmitted(room)) {
    return { status: "all-submitted", room };
  }
  return { status: "accepted", room };
}

export function submitDoppelgangerSubAction(
  code: string,
  playerId: string,
  action: NightAction
): SubmitResult {
  const room = getRoom(code);
  if (!room) return { status: "error", error: "Room not found" };
  if (!room.doppelgangerSubActionNeeded)
    return { status: "error", error: "No sub-action needed" };

  // Store the combined action with original view
  room.nightActions.set(playerId, action);
  room.doppelgangerSubActionNeeded = false;

  if (allSubmitted(room)) {
    return { status: "all-submitted", room };
  }
  return { status: "accepted", room };
}

export function allSubmitted(room: GameRoom): boolean {
  const playerIds = [...room.players.keys()];
  return playerIds.every((id) => {
    const originalRole = room.originalCards.get(id);
    if (originalRole === "Doppelganger" && room.doppelgangerSubActionNeeded) {
      return false;
    }
    return room.nightActions.has(id);
  });
}

// ─── Day / vote phase ─────────────────────────────────────────────────────────

export function startDay(
  code: string,
  hostId: string
): { room: GameRoom } | { error: string } {
  const room = getRoom(code);
  if (!room) return { error: "Room not found" };
  if (room.hostId !== hostId) return { error: "Not the host" };
  if (room.phase !== "night-result") return { error: "Not in night result phase" };

  room.phase = "day";
  room.discussionEndTime = Date.now() + room.discussionMinutes * 60 * 1000;
  return { room };
}

export const VOTE_TIMER_SECONDS = 60;

export function endDiscussion(
  code: string
): { room: GameRoom } | { error: string } {
  const room = getRoom(code);
  if (!room) return { error: "Room not found" };
  if (room.phase !== "day") return { error: "Not in day phase" };
  room.phase = "vote";
  room.discussionEndTime = null;
  room.voteEndTime = Date.now() + VOTE_TIMER_SECONDS * 1000;
  return { room };
}

export type VoteSubmitResult =
  | { status: "accepted"; room: GameRoom }
  | { status: "all-voted"; room: GameRoom }
  | { status: "error"; error: string };

export function submitVote(
  code: string,
  voterId: string,
  targetId: string | null
): VoteSubmitResult {
  const room = getRoom(code);
  if (!room) return { status: "error", error: "Room not found" };
  if (room.phase !== "vote") return { status: "error", error: "Not in vote phase" };

  room.votes.set(voterId, targetId);

  if (room.votes.size === room.players.size) {
    return { status: "all-voted", room };
  }
  return { status: "accepted", room };
}

// ─── Reset game (play again) ───────────────────────────────────────────────────

export function resetGame(
  code: string,
  hostId: string
): { room: GameRoom } | { error: string } {
  const room = getRoom(code);
  if (!room) return { error: "Room not found" };
  if (room.hostId !== hostId) return { error: "Not the host" };

  room.phase = "lobby";
  room.originalCards = new Map();
  room.playerCards = new Map();
  room.centerCards = ["Villager", "Villager", "Villager"];
  room.alphaCenterCard = null;
  room.shieldedPlayerId = null;
  room.nightActions = new Map();
  room.nightResults = new Map();
  room.doppelgangerState = null;
  room.doppelgangerSubActionNeeded = false;
  room.witchPeekedCard = null;
  room.revealedPlayerIds = new Set();
  room.revealedCenterIndices = new Set();
  room.discussionEndTime = null;
  room.assignedArtifacts = new Map();
  room.votes = new Map();
  room.voteEndTime = null;
  room.eliminatedPlayerIds = [];
  room.winners = [];
  room.movedPlayerIds = [];

  return { room };
}

// ─── Serialization ────────────────────────────────────────────────────────────

export function serializeRoom(room: GameRoom): SerializableGameRoom {
  const players = [...room.players.values()].map((p) => ({
    id: p.id,
    name: p.name,
    isConnected: p.isConnected,
    isHost: p.id === room.hostId,
  }));

  const base: SerializableGameRoom = {
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    players,
    selectedRoles: room.selectedRoles,
    nightSubmittedCount: room.nightActions.size,
    nightTotalCount: room.players.size,
    discussionEndTime: room.discussionEndTime,
    discussionMinutes: room.discussionMinutes,
    votesSubmittedCount: room.votes.size,
    voteEndTime: room.voteEndTime,
    revealedPlayerIds: [...room.revealedPlayerIds],
    revealedCenterIndices: [...room.revealedCenterIndices],
    shieldedPlayerId: room.shieldedPlayerId,
  };

  if (room.phase === "result") {
    base.eliminatedPlayerIds = room.eliminatedPlayerIds;
    base.winners = room.winners;
    base.finalCards = [...room.players.keys()].map((id) => ({
      playerId: id,
      role: room.playerCards.get(id)!,
      originalRole: room.originalCards.get(id)!,
    }));
    base.centerFinalCards = room.centerCards;
    base.movedPlayerIds = room.movedPlayerIds;
    base.assignedArtifacts = [...room.assignedArtifacts.entries()].map(
      ([playerId, artifact]) => ({ playerId, artifact })
    );
  }

  return base;
}

// ─── Cleanup abandoned rooms ──────────────────────────────────────────────────

setInterval(() => {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  for (const [code, room] of rooms) {
    if (room.createdAt < cutoff) rooms.delete(code);
  }
}, 60 * 60 * 1000);
