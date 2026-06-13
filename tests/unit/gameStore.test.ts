import { describe, it, expect, beforeEach } from "vitest";
import {
  createRoom,
  addPlayer,
  kickPlayer,
  setSelectedRoles,
  startGame,
  serializeRoom,
  submitNightAction,
  allSubmitted,
  resetGame,
} from "../../src/server/store/gameStore";

// Each test should use unique player IDs to avoid cross-test contamination
// since the store is module-level (shared between tests in the same process).
// We use a counter to generate unique IDs.
let counter = 0;
function uid(): string {
  return `player_${++counter}_${Date.now()}`;
}

describe("createRoom", () => {
  it("generates a 5-char room code", () => {
    const hostId = uid();
    const room = createRoom(hostId, "Alice", "socket1");
    expect(room.code).toHaveLength(5);
    expect(room.code).toMatch(/^[A-Z2-9]+$/);
  });

  it("host is added as first player", () => {
    const hostId = uid();
    const room = createRoom(hostId, "Alice", "socket1");
    expect(room.players.has(hostId)).toBe(true);
    expect(room.players.get(hostId)?.name).toBe("Alice");
  });

  it("starts in lobby phase", () => {
    const room = createRoom(uid(), "Alice", "s1");
    expect(room.phase).toBe("lobby");
  });
});

describe("addPlayer", () => {
  it("adds a second player to an existing room", () => {
    const hostId = uid();
    const room = createRoom(hostId, "Alice", "s1");
    const bobId = uid();
    const result = addPlayer(room.code, bobId, "Bob", "s2");
    expect("error" in result).toBe(false);
    if (!("error" in result)) {
      expect(result.room.players.size).toBe(2);
    }
  });

  it("returns error when room not found", () => {
    const result = addPlayer("XXXXX", uid(), "Bob", "s2");
    expect("error" in result).toBe(true);
  });

  it("returns error when game is already in progress", () => {
    const hostId = uid();
    const p2 = uid();
    const room = createRoom(hostId, "Host", "s1");
    addPlayer(room.code, p2, "P2", "s2");
    const roles = ["Werewolf", "Villager", "Seer", "Tanner", "Robber"] as const;
    setSelectedRoles(room.code, hostId, [...roles]);
    startGame(room.code, hostId);
    const result = addPlayer(room.code, uid(), "Late", "s3");
    expect("error" in result).toBe(true);
    if ("error" in result) {
      expect(result.error).toMatch(/in progress/i);
    }
  });
});

describe("kickPlayer", () => {
  it("removes the target player from the room", () => {
    const hostId = uid();
    const targetId = uid();
    const room = createRoom(hostId, "Host", "s1");
    addPlayer(room.code, targetId, "Target", "s2");
    const result = kickPlayer(room.code, hostId, targetId);
    expect("error" in result).toBe(false);
    if (!("error" in result)) {
      expect(result.room.players.has(targetId)).toBe(false);
    }
  });

  it("returns error when caller is not host", () => {
    const hostId = uid();
    const p2 = uid();
    const room = createRoom(hostId, "Host", "s1");
    addPlayer(room.code, p2, "P2", "s2");
    const result = kickPlayer(room.code, p2, hostId);
    expect("error" in result).toBe(true);
    if ("error" in result) {
      expect(result.error).toMatch(/not the host/i);
    }
  });
});

describe("setSelectedRoles", () => {
  it("returns error when caller is not host", () => {
    const hostId = uid();
    const p2 = uid();
    const room = createRoom(hostId, "Host", "s1");
    addPlayer(room.code, p2, "P2", "s2");
    const result = setSelectedRoles(room.code, p2, ["Werewolf", "Villager", "Seer", "Tanner", "Robber"]);
    expect("error" in result).toBe(true);
  });

  it("sets roles successfully for host", () => {
    const hostId = uid();
    const room = createRoom(hostId, "Host", "s1");
    const result = setSelectedRoles(room.code, hostId, ["Werewolf", "Villager", "Villager", "Seer"]);
    expect("error" in result).toBe(false);
    if (!("error" in result)) {
      expect(result.room.selectedRoles).toHaveLength(4);
    }
  });
});

describe("startGame", () => {
  it("rejects when wrong number of roles selected", () => {
    const hostId = uid();
    const room = createRoom(hostId, "Host", "s1");
    setSelectedRoles(room.code, hostId, ["Werewolf", "Villager"]);
    const result = startGame(room.code, hostId);
    expect("error" in result).toBe(true);
    if ("error" in result) {
      expect(result.error).toMatch(/select exactly/i);
    }
  });

  it("deals correct number of cards (players + 3 center)", () => {
    const hostId = uid();
    const p2 = uid();
    const room = createRoom(hostId, "Host", "s1");
    addPlayer(room.code, p2, "P2", "s2");
    setSelectedRoles(room.code, hostId, ["Werewolf", "Villager", "Seer", "Tanner", "Robber"]);
    const result = startGame(room.code, hostId);
    expect("error" in result).toBe(false);
    if (!("error" in result)) {
      expect(result.room.playerCards.size).toBe(2);
      expect(result.room.centerCards).toHaveLength(3);
      expect(result.room.phase).toBe("night-action");
    }
  });

  it("rejects when caller is not host", () => {
    const hostId = uid();
    const p2 = uid();
    const room = createRoom(hostId, "Host", "s1");
    addPlayer(room.code, p2, "P2", "s2");
    setSelectedRoles(room.code, hostId, ["Werewolf", "Villager", "Seer", "Tanner", "Robber"]);
    const result = startGame(room.code, p2);
    expect("error" in result).toBe(true);
  });
});

describe("serializeRoom", () => {
  it("does not expose playerCards (private info)", () => {
    const hostId = uid();
    const room = createRoom(hostId, "Host", "s1");
    const serialized = serializeRoom(room);
    expect((serialized as unknown as Record<string, unknown>).playerCards).toBeUndefined();
  });

  it("serializes players array correctly", () => {
    const hostId = uid();
    const room = createRoom(hostId, "Host", "s1");
    const serialized = serializeRoom(room);
    expect(Array.isArray(serialized.players)).toBe(true);
    expect(serialized.players[0]?.isHost).toBe(true);
  });

  it("includes finalCards only in result phase", () => {
    const hostId = uid();
    const p2 = uid();
    const room = createRoom(hostId, "Host", "s1");
    addPlayer(room.code, p2, "P2", "s2");
    setSelectedRoles(room.code, hostId, ["Werewolf", "Villager", "Seer", "Tanner", "Robber"]);
    startGame(room.code, hostId);

    const duringGame = serializeRoom(room);
    expect(duringGame.finalCards).toBeUndefined();

    room.phase = "result";
    const afterGame = serializeRoom(room);
    expect(afterGame.finalCards).toBeDefined();
  });
});

describe("submitNightAction", () => {
  function setupStartedGame() {
    const hostId = uid();
    const p2 = uid();
    const room = createRoom(hostId, "Host", "s1");
    addPlayer(room.code, p2, "P2", "s2");
    setSelectedRoles(room.code, hostId, ["Seer", "Villager", "Werewolf", "Tanner", "Robber"]);
    startGame(room.code, hostId);
    return { room, hostId, p2 };
  }

  it("returns accepted after one of two players submits", () => {
    const { room, hostId } = setupStartedGame();
    // Figure out which player got which role — submit no-action for host
    const result = submitNightAction(room.code, hostId, { type: "no-action" });
    // With 2 players, after 1 submits it's not all-submitted yet
    expect(result.status).toBe("accepted");
  });

  it("returns all-submitted when every player has submitted", () => {
    const { room, hostId, p2 } = setupStartedGame();
    submitNightAction(room.code, hostId, { type: "no-action" });
    const result = submitNightAction(room.code, p2, { type: "no-action" });
    expect(result.status).toBe("all-submitted");
  });
});

describe("resetGame", () => {
  it("returns room to lobby phase", () => {
    const hostId = uid();
    const room = createRoom(hostId, "Host", "s1");
    room.phase = "result";
    const result = resetGame(room.code, hostId);
    expect("error" in result).toBe(false);
    if (!("error" in result)) {
      expect(result.room.phase).toBe("lobby");
    }
  });

  it("clears night actions and votes", () => {
    const hostId = uid();
    const room = createRoom(hostId, "Host", "s1");
    room.nightActions.set("x", { type: "no-action" });
    room.votes.set("x", null);
    resetGame(room.code, hostId);
    expect(room.nightActions.size).toBe(0);
    expect(room.votes.size).toBe(0);
  });
});
