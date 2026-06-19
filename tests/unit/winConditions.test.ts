import { describe, it, expect } from "vitest";
import { resolveEliminations, evaluateWinners } from "../../src/server/game/winConditions";
import type { GameRoom, RoleType } from "../../src/server/store/types";

function makeRoom(
  playerRoles: Record<string, RoleType>,
  centerCards: [RoleType, RoleType, RoleType] = ["Villager", "Villager", "Villager"],
  votes: Record<string, string | null> = {},
  artifacts: Record<string, "ClawOfWerewolf" | "BrandOfVillager" | "ShroudOfShame" | "Shield" | "MarkOfNothing"> = {}
): GameRoom {
  const players = new Map(
    Object.keys(playerRoles).map((id) => [
      id,
      { id, name: `Player_${id}`, socketId: `socket_${id}`, isConnected: true },
    ])
  );
  const playerCards = new Map(Object.entries(playerRoles));
  const originalCards = new Map(Object.entries(playerRoles));
  const votesMap = new Map(Object.entries(votes));
  const assignedArtifacts = new Map(Object.entries(artifacts));

  return {
    code: "TEST1",
    hostId: "p1",
    players,
    selectedRoles: [...Object.values(playerRoles), ...centerCards],
    phase: "vote",
    originalCards,
    playerCards,
    centerCards,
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
    assignedArtifacts,
    votes: votesMap,
    eliminatedPlayerIds: [],
    winners: [],
    createdAt: Date.now(),
  };
}

describe("resolveEliminations", () => {
  it("eliminates the most-voted player", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "Werewolf", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: "p2", p2: "p2", p3: "p3" }
    );
    const eliminated = resolveEliminations(room);
    expect(eliminated).toContain("p2");
    expect(eliminated).not.toContain("p3");
  });

  it("eliminates nobody when all votes tie at 1", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "Werewolf", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: "p2", p2: "p3", p3: "p1" }
    );
    const eliminated = resolveEliminations(room);
    expect(eliminated).toHaveLength(0);
  });

  it("eliminates all tied max-vote players (>1 votes each)", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "Werewolf", p3: "Villager", p4: "Tanner" },
      ["Villager", "Villager", "Villager"],
      { p1: "p2", p2: "p2", p3: "p4", p4: "p4" }
    );
    const eliminated = resolveEliminations(room);
    expect(eliminated).toContain("p2");
    expect(eliminated).toContain("p4");
  });

  it("Shield artifact: redirects to second-highest when sole most-voted is shielded", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "Werewolf", p3: "Villager", p4: "Tanner" },
      ["Villager", "Villager", "Villager"],
      { p1: "p2", p2: "p2", p3: "p2", p4: "p4" }, // p2 has 3, p4 has 1
      { p2: "Shield" }
    );
    // p4 only has 1 vote, doesn't meet the ≥2 threshold
    const eliminated = resolveEliminations(room);
    expect(eliminated).toHaveLength(0);
  });

  it("Shield: second-highest eliminated if they have ≥2 votes", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "Werewolf", p3: "Villager", p4: "Tanner" },
      ["Villager", "Villager", "Villager"],
      { p1: "p2", p2: "p2", p3: "p4", p4: "p4" }, // p2=2, p4=2 — same votes, but p2 has shield
      { p2: "Shield" }
    );
    // p2 has Shield and 2 votes; p4 has 2 votes
    // Same max vote count but p2 has shield, so p2 is excluded → p4 eliminated
    const eliminated = resolveEliminations(room);
    expect(eliminated).toContain("p4");
    expect(eliminated).not.toContain("p2");
  });

  it("Hunter chain: eliminated Hunter kills their vote target", () => {
    const room = makeRoom(
      { p1: "Hunter", p2: "Werewolf", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: "p3", p2: "p1", p3: "p1" } // p1 Hunter gets 2 votes, they voted for p3
    );
    const eliminated = resolveEliminations(room);
    expect(eliminated).toContain("p1");
    expect(eliminated).toContain("p3");
  });
});

describe("evaluateWinners", () => {
  it("Village wins when a werewolf is eliminated", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "Werewolf", p3: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const winners = evaluateWinners(room, ["p2"]);
    expect(winners.some((w) => w.team === "village")).toBe(true);
    expect(winners.some((w) => w.team === "werewolf")).toBe(false);
  });

  it("Werewolf wins when no werewolves eliminated and a player died", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "Werewolf", p3: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const winners = evaluateWinners(room, ["p3"]);
    expect(winners.some((w) => w.team === "werewolf")).toBe(true);
    expect(winners.some((w) => w.team === "village")).toBe(false);
  });

  it("Tanner wins alone when only tanner eliminated", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "Werewolf", p3: "Tanner" },
      ["Villager", "Villager", "Villager"]
    );
    const winners = evaluateWinners(room, ["p3"]);
    expect(winners.some((w) => w.team === "tanner")).toBe(true);
    // Werewolf survives → werewolf team also wins
    expect(winners.some((w) => w.team === "werewolf")).toBe(true);
  });

  it("Tanner + Village both win when tanner AND werewolf eliminated", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "Werewolf", p3: "Tanner" },
      ["Villager", "Villager", "Villager"]
    );
    const winners = evaluateWinners(room, ["p2", "p3"]);
    expect(winners.some((w) => w.team === "tanner")).toBe(true);
    expect(winners.some((w) => w.team === "village")).toBe(true);
  });

  it("Werewolf wins with no elimination (wolves exist)", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "Werewolf" },
      ["Villager", "Villager", "Villager"]
    );
    const winners = evaluateWinners(room, []);
    expect(winners.some((w) => w.team === "werewolf")).toBe(true);
  });

  it("Village wins with no elimination and no wolves", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const winners = evaluateWinners(room, []);
    expect(winners.some((w) => w.team === "village")).toBe(true);
  });

  it("Minion edge case: no wolves dealt, minion alive, non-minion dies → werewolf team wins", () => {
    const room = makeRoom(
      { p1: "Minion", p2: "Villager", p3: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const winners = evaluateWinners(room, ["p3"]);
    expect(winners.some((w) => w.team === "werewolf")).toBe(true);
  });

  it("Claw of Werewolf artifact: holder treated as werewolf for win condition", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "Villager", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      {},
      { p2: "ClawOfWerewolf" }
    );
    // p2 has Claw — treated as Werewolf, no wolf eliminated
    const winners = evaluateWinners(room, ["p3"]);
    expect(winners.some((w) => w.team === "werewolf")).toBe(true);
  });

  it("Claw of Werewolf: holder eliminated → village wins", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "Villager", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      {},
      { p2: "ClawOfWerewolf" }
    );
    const winners = evaluateWinners(room, ["p2"]);
    expect(winners.some((w) => w.team === "village")).toBe(true);
  });
});
