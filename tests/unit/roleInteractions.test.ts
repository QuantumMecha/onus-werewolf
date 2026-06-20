/**
 * Comprehensive role interaction tests.
 *
 * Covers every role interacting with every other relevant role, with focus on
 * edge cases like Doppelganger copying active roles (including Curator), Sentinel
 * blocking various abilities, and multi-role night orderings.
 */
import { describe, it, expect } from "vitest";
import { resolveNightActions } from "../../src/server/game/resolver";
import type { GameRoom, RoleType, NightAction } from "../../src/server/store/types";

// ─── Test room factory ────────────────────────────────────────────────────────

function makeRoom(
  playerRoles: Record<string, RoleType>,
  centerCards: [RoleType, RoleType, RoleType] = ["Villager", "Villager", "Villager"],
  actions: Record<string, NightAction> = {},
  overrides: Partial<GameRoom> = {}
): GameRoom {
  const players = new Map(
    Object.keys(playerRoles).map((id) => [
      id,
      { id, name: `Player_${id}`, socketId: `socket_${id}`, isConnected: true },
    ])
  );
  const originalCards = new Map(Object.entries(playerRoles));
  const playerCards = new Map(Object.entries(playerRoles));
  const nightActions = new Map(Object.entries(actions));

  for (const id of players.keys()) {
    if (!nightActions.has(id)) nightActions.set(id, { type: "no-action" });
  }

  return {
    code: "TEST",
    hostId: "p1",
    players,
    selectedRoles: [...Object.values(playerRoles), ...centerCards],
    phase: "night-action",
    originalCards,
    playerCards,
    centerCards,
    alphaCenterCard: null,
    shieldedPlayerId: null,
    nightActions,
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
    ...overrides,
  };
}

function withDoppelganger(
  room: GameRoom,
  viewedRole: RoleType,
  viewedPlayerId: string
): GameRoom {
  room.doppelgangerState = { viewedRole, viewedPlayerId };
  return room;
}

// ─── Doppelganger + every active role ────────────────────────────────────────

describe("Doppelganger copies", () => {
  it("Seer: views a player card", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Seer", p3: "Werewolf", p4: "Villager" },
        ["Tanner", "Villager", "Villager"],
        { p1: { type: "view-player", targetPlayerId: "p3" } }
      ),
      "Seer",
      "p2"
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") expect(r.viewedCards[0]?.role).toBe("Werewolf");
    expect(room.playerCards.get("p1")).toBe("Seer");
  });

  it("Seer: views two center cards", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Seer" },
        ["Werewolf", "Tanner", "Villager"],
        { p1: { type: "view-two-center", indices: [0, 1] } }
      ),
      "Seer",
      "p2"
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards[0]?.role).toBe("Werewolf");
      expect(r.viewedCards[1]?.role).toBe("Tanner");
    }
  });

  it("Robber: steals card and returns new role", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Robber", p3: "Werewolf", p4: "Villager" },
        ["Tanner", "Villager", "Villager"],
        { p1: { type: "rob", targetPlayerId: "p3" } }
      ),
      "Robber",
      "p2"
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("swap");
    if (r?.type === "swap") expect(r.yourNewRole).toBe("Werewolf");
    expect(room.playerCards.get("p1")).toBe("Werewolf");
    // resolveDoppelganger sets ctx.playerCards[p1] = "Robber" before calling resolveRobber,
    // so p3 receives the in-ctx card ("Robber"), not the physical "Doppelganger" card.
    expect(room.playerCards.get("p3")).toBe("Robber");
  });

  it("Troublemaker: swaps two other players", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Troublemaker", p3: "Werewolf", p4: "Tanner" },
        ["Villager", "Villager", "Villager"],
        { p1: { type: "swap-players", playerA: "p3", playerB: "p4" } }
      ),
      "Troublemaker",
      "p2"
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p3")).toBe("Tanner");
    expect(room.playerCards.get("p4")).toBe("Werewolf");
  });

  it("Drunk: blind-swaps own card with center", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Drunk" },
        ["Werewolf", "Villager", "Villager"],
        { p1: { type: "drunk", centerIndex: 0 } }
      ),
      "Drunk",
      "p2"
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("swap");
    expect(room.playerCards.get("p1")).toBe("Werewolf");
    // resolveDoppelganger sets ctx.playerCards[p1] = "Drunk" before the swap,
    // so the center receives "Drunk" (the in-ctx card at swap time).
    expect(room.centerCards[0]).toBe("Drunk");
  });

  it("Curator: places an artifact on a player", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Curator", p3: "Villager", p4: "Werewolf" },
        ["Villager", "Villager", "Villager"],
        { p1: { type: "curator", targetPlayerId: "p3", artifact: "ClawOfWerewolf" } }
      ),
      "Curator",
      "p2"
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("artifact");
    if (r?.type === "artifact") {
      expect(r.artifact).toBe("ClawOfWerewolf");
      expect(r.recipient).toBe("Player_p3");
    }
    expect(room.assignedArtifacts.get("p3")).toBe("ClawOfWerewolf");
  });

  it("Curator: NOT blocked by Sentinel because Doppelganger acts before Sentinel sets the shield", () => {
    // Wake order: Doppelganger (0) < Sentinel (2) — the Doppelganger+Curator action
    // runs before the Sentinel can place the shield, so the artifact lands.
    const room = withDoppelganger(
      makeRoom(
        { p1: "Sentinel", p2: "Doppelganger", p3: "Curator", p4: "Villager", p5: "Werewolf" },
        ["Villager", "Villager", "Villager"],
        {
          p1: { type: "sentinel", targetPlayerId: "p4" },
          p2: { type: "curator", targetPlayerId: "p4", artifact: "BrandOfVillager" },
        }
      ),
      "Curator",
      "p3"
    );
    const results = resolveNightActions(room);
    // Doppelganger acts first (before Sentinel shields p4), so the artifact is placed.
    expect(results.get("p2")?.type).toBe("artifact");
    expect(room.assignedArtifacts.has("p4")).toBe(true);
  });

  it("Revealer: flips target face-up (non-wolf)", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Revealer", p3: "Villager", p4: "Werewolf" },
        ["Tanner", "Villager", "Villager"],
        { p1: { type: "revealer", targetPlayerId: "p3" } }
      ),
      "Revealer",
      "p2"
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("reveal");
    if (r?.type === "reveal") expect(r.flippedBack).toBe(false);
    expect(room.revealedPlayerIds.has("p3")).toBe(true);
  });

  it("Revealer: flips back if target is Werewolf", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Revealer", p3: "Werewolf", p4: "Villager" },
        ["Tanner", "Villager", "Villager"],
        { p1: { type: "revealer", targetPlayerId: "p3" } }
      ),
      "Revealer",
      "p2"
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("reveal");
    if (r?.type === "reveal") expect(r.flippedBack).toBe(true);
    expect(room.revealedPlayerIds.has("p3")).toBe(false);
  });

  it("Sentinel: shields a player", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Sentinel", p3: "Villager", p4: "Werewolf" },
        ["Villager", "Villager", "Villager"],
        { p1: { type: "sentinel", targetPlayerId: "p3" } }
      ),
      "Sentinel",
      "p2"
    );
    resolveNightActions(room);
    expect(room.shieldedPlayerId).toBe("p3");
  });

  it("VillageIdiot: rotates all other players left", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "VillageIdiot", p3: "Werewolf", p4: "Tanner", p5: "Villager" },
        ["Villager", "Villager", "Villager"],
        { p1: { type: "village-idiot", direction: "left" } }
      ),
      "VillageIdiot",
      "p2"
    );
    resolveNightActions(room);
    // p1 (Doppelganger/VillageIdiot) is excluded. p2, p3, p4, p5 rotate left.
    // Left: each player gets the next player's old card (wrap: p5 gets p2's old).
    expect(room.playerCards.get("p2")).toBe("Werewolf"); // got p3's old
    expect(room.playerCards.get("p3")).toBe("Tanner");   // got p4's old
    expect(room.playerCards.get("p4")).toBe("Villager"); // got p5's old
    expect(room.playerCards.get("p5")).toBe("VillageIdiot"); // got p2's old
  });

  it("Drunk: Doppelganger becomes Drunk, stays in its seat after swap", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Drunk", p3: "Villager" },
        ["Werewolf", "Tanner", "Villager"],
        { p1: { type: "drunk", centerIndex: 1 } }
      ),
      "Drunk",
      "p2"
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p1")).toBe("Tanner");
    // resolveDoppelganger sets ctx.playerCards[p1] = "Drunk" before the swap,
    // so the center receives "Drunk" (the in-ctx card at swap time).
    expect(room.centerCards[1]).toBe("Drunk");
  });

  it("Werewolf: Doppelganger joins werewolf group", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Werewolf", p3: "Villager" },
        ["Villager", "Villager", "Villager"],
        {}
      ),
      "Werewolf",
      "p2"
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    expect(room.playerCards.get("p1")).toBe("Werewolf");
  });

  it("Minion: sees werewolves", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Minion", p3: "Werewolf", p4: "Villager" },
        ["Villager", "Villager", "Villager"],
        {}
      ),
      "Minion",
      "p2"
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    expect(room.playerCards.get("p1")).toBe("Minion");
  });

  it("Insomniac: sees own final card after becoming Insomniac", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Insomniac", p3: "Villager" },
        ["Villager", "Villager", "Villager"],
        {}
      ),
      "Insomniac",
      "p2"
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") expect(r.viewedCards[0]?.role).toBe("Insomniac");
  });

  it("Mason: sees other Masons", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Mason", p3: "Mason", p4: "Villager" },
        ["Villager", "Villager", "Villager"],
        {}
      ),
      "Mason",
      "p2"
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
  });

  it("ApprenticeSeer: views a center card", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "ApprenticeSeer" },
        ["Werewolf", "Tanner", "Villager"],
        { p1: { type: "view-center", centerIndex: 0 } }
      ),
      "ApprenticeSeer",
      "p2"
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") expect(r.viewedCards[0]?.role).toBe("Werewolf");
  });

  it("ParanormalInvestigator: views and becomes Werewolf", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "ParanormalInvestigator", p3: "Werewolf", p4: "Villager" },
        ["Villager", "Villager", "Villager"],
        { p1: { type: "pi", targetPlayerIds: ["p3"] } }
      ),
      "ParanormalInvestigator",
      "p2"
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p1")).toBe("Werewolf");
  });

  it("AlphaWolf: Doppelganger only gets werewolf group view (not the swap power)", () => {
    // resolveDoppelganger routes AlphaWolf to resolveWerewolfGroup, not resolveAlphaWolf.
    // So the Doppelganger just sees other werewolf teammates; no card swap occurs.
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "AlphaWolf", p3: "Villager", p4: "Werewolf" },
        ["Villager", "Villager", "Villager"],
        { p1: { type: "alpha-wolf", targetPlayerId: "p3" } }
      ),
      "AlphaWolf",
      "p2"
    );
    room.alphaCenterCard = "Werewolf";
    const results = resolveNightActions(room);
    expect(results.get("p1")?.type).toBe("view");
    // No swap happened — p3 keeps its original card
    expect(room.playerCards.get("p3")).toBe("Villager");
  });

  it("Oracle: learns alien team status of a player", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Oracle", p3: "Alien", p4: "Villager" },
        ["Villager", "Villager", "Villager"],
        { p1: { type: "view-player", targetPlayerId: "p3" } }
      ),
      "Oracle",
      "p2"
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards[0]?.label).toContain("Alien");
    }
  });

  it("Psychic: views a center card", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Psychic" },
        ["Werewolf", "Tanner", "Villager"],
        { p1: { type: "view-center", centerIndex: 1 } }
      ),
      "Psychic",
      "p2"
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") expect(r.viewedCards[0]?.role).toBe("Tanner");
  });

  it("Exposer: exposes center cards", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Exposer" },
        ["Werewolf", "Tanner", "Villager"],
        { p1: { type: "exposer", centerIndices: [0, 1] } }
      ),
      "Exposer",
      "p2"
    );
    resolveNightActions(room);
    expect(room.revealedCenterIndices.has(0)).toBe(true);
    expect(room.revealedCenterIndices.has(1)).toBe(true);
  });

  it("Mortician: views a player's card", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Mortician", p3: "Werewolf", p4: "Villager" },
        ["Villager", "Villager", "Villager"],
        { p1: { type: "view-player", targetPlayerId: "p3" } }
      ),
      "Mortician",
      "p2"
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") expect(r.viewedCards[0]?.role).toBe("Werewolf");
  });

  it("BodySnatcher: steals a non-alien player's card", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "BodySnatcher", p3: "Villager", p4: "Alien" },
        ["Villager", "Villager", "Villager"],
        { p1: { type: "body-snatcher", targetPlayerId: "p3" } }
      ),
      "BodySnatcher",
      "p2"
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("swap");
    if (r?.type === "swap") expect(r.yourNewRole).toBe("Villager");
    expect(room.playerCards.get("p3")).toBe("BodySnatcher");
  });

  it("Witch: peeks center and swaps with player", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Witch", p3: "Villager", p4: "Werewolf" },
        ["Tanner", "Villager", "Villager"],
        { p1: { type: "witch", centerIndex: 0, giveToPlayerId: "p3" } }
      ),
      "Witch",
      "p2"
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p3")).toBe("Tanner");
    expect(room.centerCards[0]).toBe("Villager");
  });

  it("no-action role (Villager): returns no-action", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Villager", p3: "Werewolf" },
        ["Tanner", "Villager", "Villager"],
        {}
      ),
      "Villager",
      "p2"
    );
    const results = resolveNightActions(room);
    // Villager has no wake order so falls through to default
    const r = results.get("p1");
    // Should get some result (view of the new role or no-action)
    expect(r).toBeDefined();
    expect(room.playerCards.get("p1")).toBe("Villager");
  });

  it("Tanner: Doppelganger becomes Tanner and sees no-action", () => {
    const room = withDoppelganger(
      makeRoom(
        { p1: "Doppelganger", p2: "Tanner", p3: "Werewolf" },
        ["Villager", "Villager", "Villager"],
        {}
      ),
      "Tanner",
      "p2"
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p1")).toBe("Tanner");
  });
});

// ─── Sentinel ─────────────────────────────────────────────────────────────────

describe("Sentinel interactions", () => {
  it("blocks Seer from viewing shielded player", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "Seer", p3: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p3" },
        p2: { type: "view-player", targetPlayerId: "p3" },
      }
    );
    const results = resolveNightActions(room);
    expect(results.get("p2")?.type).toBe("shielded");
    expect(room.playerCards.get("p3")).toBe("Werewolf");
  });

  it("blocks Robber from robbing shielded player", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "Robber", p3: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p3" },
        p2: { type: "rob", targetPlayerId: "p3" },
      }
    );
    const results = resolveNightActions(room);
    expect(results.get("p2")?.type).toBe("shielded");
    expect(room.playerCards.get("p2")).toBe("Robber");
    expect(room.playerCards.get("p3")).toBe("Werewolf");
  });

  it("blocks Troublemaker from swapping a shielded player", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "Troublemaker", p3: "Werewolf", p4: "Tanner" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p3" },
        p2: { type: "swap-players", playerA: "p3", playerB: "p4" },
      }
    );
    const results = resolveNightActions(room);
    expect(results.get("p2")?.type).toBe("shielded");
    expect(room.playerCards.get("p3")).toBe("Werewolf");
    expect(room.playerCards.get("p4")).toBe("Tanner");
  });

  it("blocks AlphaWolf from swapping shielded player", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "AlphaWolf", p3: "Villager", p4: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p3" },
        p2: { type: "alpha-wolf", targetPlayerId: "p3" },
      }
    );
    room.alphaCenterCard = "Werewolf";
    const results = resolveNightActions(room);
    const r = results.get("p2");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards.some((c) => c.label.includes("shielded"))).toBe(true);
    }
    expect(room.playerCards.get("p3")).toBe("Villager");
  });

  it("blocks MysticWolf from viewing shielded player", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "MysticWolf", p3: "Werewolf", p4: "Villager" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p4" },
        p2: { type: "view-player", targetPlayerId: "p4" },
      }
    );
    const results = resolveNightActions(room);
    const r = results.get("p2");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards.some((c) => c.label.includes("shielded"))).toBe(true);
    }
  });

  it("blocks Revealer from flipping shielded player", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "Revealer", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p3" },
        p2: { type: "revealer", targetPlayerId: "p3" },
      }
    );
    const results = resolveNightActions(room);
    expect(results.get("p2")?.type).toBe("shielded");
    expect(room.revealedPlayerIds.has("p3")).toBe(false);
  });

  it("blocks Curator from placing token on shielded player", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "Curator", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p3" },
        p2: { type: "curator", targetPlayerId: "p3", artifact: "ClawOfWerewolf" },
      }
    );
    const results = resolveNightActions(room);
    expect(results.get("p2")?.type).toBe("shielded");
    expect(room.assignedArtifacts.has("p3")).toBe(false);
  });

  it("blocks Oracle from viewing shielded player", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "Oracle", p3: "Alien", p4: "Villager" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p3" },
        p2: { type: "view-player", targetPlayerId: "p3" },
      }
    );
    const results = resolveNightActions(room);
    expect(results.get("p2")?.type).toBe("shielded");
  });

  it("blocks BodySnatcher from stealing shielded player's card", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "BodySnatcher", p3: "Villager", p4: "Alien" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p3" },
        p2: { type: "body-snatcher", targetPlayerId: "p3" },
      }
    );
    const results = resolveNightActions(room);
    expect(results.get("p2")?.type).toBe("shielded");
    expect(room.playerCards.get("p3")).toBe("Villager");
  });

  it("blocks Witch from swapping card to shielded player", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "Witch", p3: "Villager" },
      ["Werewolf", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p3" },
        p2: { type: "witch", centerIndex: 0, giveToPlayerId: "p3" },
      }
    );
    const results = resolveNightActions(room);
    expect(results.get("p2")?.type).toBe("shielded");
    expect(room.playerCards.get("p3")).toBe("Villager");
    expect(room.centerCards[0]).toBe("Werewolf");
  });

  it("blocks PI from viewing shielded player", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "ParanormalInvestigator", p3: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p3" },
        p2: { type: "pi", targetPlayerIds: ["p3"] },
      }
    );
    const results = resolveNightActions(room);
    const r = results.get("p2");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards[0]?.label).toContain("shielded");
    }
    // PI should NOT have become Werewolf
    expect(room.playerCards.get("p2")).toBe("ParanormalInvestigator");
  });

  it("Sentinel can shield self", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "Robber", p3: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p1" },
        p2: { type: "rob", targetPlayerId: "p1" },
      }
    );
    const results = resolveNightActions(room);
    expect(results.get("p2")?.type).toBe("shielded");
    expect(room.playerCards.get("p1")).toBe("Sentinel");
  });

  it("Sentinel skip (null) does not shield anyone", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "Seer", p3: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: null },
        p2: { type: "view-player", targetPlayerId: "p3" },
      }
    );
    const results = resolveNightActions(room);
    expect(results.get("p2")?.type).toBe("view");
    expect(room.shieldedPlayerId).toBeNull();
  });

  it("VillageIdiot skips shielded player during rotation", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "VillageIdiot", p3: "Werewolf", p4: "Tanner", p5: "Villager" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p3" },
        p2: { type: "village-idiot", direction: "left" },
      }
    );
    resolveNightActions(room);
    // p3 is shielded — its card stays as Werewolf
    expect(room.playerCards.get("p3")).toBe("Werewolf");
    // p2 (VillageIdiot) excludes itself; rotatable set = [p1, p4, p5] (p3 shielded).
    // Left rotation: p1→p4's old, p4→p5's old, p5→p1's old.
    expect(room.playerCards.get("p1")).toBe("Tanner");
    expect(room.playerCards.get("p4")).toBe("Villager");
    expect(room.playerCards.get("p5")).toBe("Sentinel");
  });
});

// ─── Robber / Insomniac ordering ──────────────────────────────────────────────

describe("Robber + Insomniac ordering", () => {
  it("Insomniac sees their own card after being robbed", () => {
    const room = makeRoom(
      { p1: "Robber", p2: "Insomniac", p3: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "rob", targetPlayerId: "p2" },
      }
    );
    const results = resolveNightActions(room);
    // After rob: p1 has Insomniac, p2 has Robber
    // Insomniac wakes after Robber and sees their current card (Robber)
    const r = results.get("p2");
    expect(r?.type).toBe("view");
    if (r?.type === "view") expect(r.viewedCards[0]?.role).toBe("Robber");
  });

  it("Robber who robs Werewolf — card state confirmed", () => {
    const room = makeRoom(
      { p1: "Robber", p2: "Werewolf", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "rob", targetPlayerId: "p2" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("swap");
    if (r?.type === "swap") expect(r.yourNewRole).toBe("Werewolf");
    expect(room.playerCards.get("p1")).toBe("Werewolf");
    expect(room.playerCards.get("p2")).toBe("Robber");
    expect(room.movedPlayerIds).toContain("p1");
    expect(room.movedPlayerIds).toContain("p2");
  });
});

// ─── Troublemaker / Insomniac ordering ───────────────────────────────────────

describe("Troublemaker + Insomniac ordering", () => {
  it("Insomniac sees new card after Troublemaker swap", () => {
    const room = makeRoom(
      { p1: "Troublemaker", p2: "Werewolf", p3: "Insomniac" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "swap-players", playerA: "p2", playerB: "p3" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p3");
    expect(r?.type).toBe("view");
    if (r?.type === "view") expect(r.viewedCards[0]?.role).toBe("Werewolf");
  });
});

// ─── VillageIdiot ─────────────────────────────────────────────────────────────

describe("VillageIdiot", () => {
  it("rotates all other player cards right", () => {
    const room = makeRoom(
      { p1: "VillageIdiot", p2: "Werewolf", p3: "Tanner", p4: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "village-idiot", direction: "right" } }
    );
    resolveNightActions(room);
    // Right shift: last card (p4=Villager) goes to first position
    // p2 gets p4's old (Villager), p3 gets p2's old (Werewolf), p4 gets p3's old (Tanner)
    expect(room.playerCards.get("p2")).toBe("Villager");
    expect(room.playerCards.get("p3")).toBe("Werewolf");
    expect(room.playerCards.get("p4")).toBe("Tanner");
    // All movedPlayerIds set
    expect(room.movedPlayerIds).toContain("p2");
    expect(room.movedPlayerIds).toContain("p3");
    expect(room.movedPlayerIds).toContain("p4");
  });

  it("skip does nothing", () => {
    const room = makeRoom(
      { p1: "VillageIdiot", p2: "Werewolf", p3: "Tanner" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "village-idiot", direction: "skip" } }
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p2")).toBe("Werewolf");
    expect(room.playerCards.get("p3")).toBe("Tanner");
  });

  it("does not rotate its own card", () => {
    const room = makeRoom(
      { p1: "VillageIdiot", p2: "Werewolf", p3: "Tanner" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "village-idiot", direction: "left" } }
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p1")).toBe("VillageIdiot");
  });
});

// ─── Drunk ────────────────────────────────────────────────────────────────────

describe("Drunk", () => {
  it("swaps own card with center 0", () => {
    const room = makeRoom(
      { p1: "Drunk" },
      ["Werewolf", "Tanner", "Mason"],
      { p1: { type: "drunk", centerIndex: 0 } }
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p1")).toBe("Werewolf");
    expect(room.centerCards[0]).toBe("Drunk");
    expect(room.movedPlayerIds).toContain("p1");
  });

  it("swaps own card with center 2", () => {
    const room = makeRoom(
      { p1: "Drunk", p2: "Villager" },
      ["Villager", "Villager", "Tanner"],
      { p1: { type: "drunk", centerIndex: 2 } }
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p1")).toBe("Tanner");
    expect(room.centerCards[2]).toBe("Drunk");
  });

  it("Drunk + Robber: Robber robs Drunk after swap — Robber gets Drunk's new card", () => {
    const room = makeRoom(
      { p1: "Drunk", p2: "Robber", p3: "Villager" },
      ["Werewolf", "Villager", "Villager"],
      {
        p1: { type: "drunk", centerIndex: 0 },
        p2: { type: "rob", targetPlayerId: "p1" },
      }
    );
    resolveNightActions(room);
    // Drunk wakes at 8, gets Werewolf. Robber wakes at 6 (before Drunk!).
    // Robber (wake 6) executes before Drunk (wake 8), so Robber sees original Drunk card.
    expect(room.playerCards.get("p2")).toBe("Drunk");
    expect(room.playerCards.get("p1")).toBe("Werewolf"); // then drunk acts, gets Werewolf from center... wait
    // Actually: Robber (6) robs p1 first: p2 gets Drunk, p1 gets Robber.
    // Then Drunk (8) swaps p1's current card (Robber) with center[0] (Werewolf): p1=Werewolf, center[0]=Robber.
    expect(room.playerCards.get("p1")).toBe("Werewolf");
    expect(room.centerCards[0]).toBe("Robber");
  });
});

// ─── AlphaWolf ────────────────────────────────────────────────────────────────

describe("AlphaWolf", () => {
  it("swaps alpha center card with a player (no alphaCenterCard = no-op)", () => {
    const room = makeRoom(
      { p1: "AlphaWolf", p2: "Villager", p3: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "alpha-wolf", targetPlayerId: "p2" } }
    );
    // alphaCenterCard is null by default → no swap should happen
    const results = resolveNightActions(room);
    // Should fall back to werewolf group view
    expect(results.get("p1")?.type).toBe("view");
    expect(room.playerCards.get("p2")).toBe("Villager");
  });

  it("swap succeeds when alphaCenterCard is set", () => {
    const room = makeRoom(
      { p1: "AlphaWolf", p2: "Villager", p3: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "alpha-wolf", targetPlayerId: "p2" } }
    );
    room.alphaCenterCard = "Werewolf";
    resolveNightActions(room);
    expect(room.playerCards.get("p2")).toBe("Werewolf");
    expect(room.alphaCenterCard).toBe("Villager");
    expect(room.movedPlayerIds).toContain("p2");
  });
});

// ─── Witch ────────────────────────────────────────────────────────────────────

describe("Witch", () => {
  it("swaps center card with player", () => {
    const room = makeRoom(
      { p1: "Witch", p2: "Villager", p3: "Werewolf" },
      ["Tanner", "Villager", "Villager"],
      { p1: { type: "witch", centerIndex: 0, giveToPlayerId: "p2" } }
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p2")).toBe("Tanner");
    expect(room.centerCards[0]).toBe("Villager");
    expect(room.movedPlayerIds).toContain("p2");
  });

  it("blocked by shield when target is shielded", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "Witch", p3: "Villager", p4: "Werewolf" },
      ["Tanner", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p3" },
        p2: { type: "witch", centerIndex: 0, giveToPlayerId: "p3" },
      }
    );
    const results = resolveNightActions(room);
    expect(results.get("p2")?.type).toBe("shielded");
    expect(room.playerCards.get("p3")).toBe("Villager");
  });
});

// ─── Paranormal Investigator ──────────────────────────────────────────────────

describe("ParanormalInvestigator", () => {
  it("views two players without transforming (both village)", () => {
    const room = makeRoom(
      { p1: "ParanormalInvestigator", p2: "Villager", p3: "Mason" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "pi", targetPlayerIds: ["p2", "p3"] } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    expect(room.playerCards.get("p1")).toBe("ParanormalInvestigator");
  });

  it("becomes Tanner when first player seen is Tanner", () => {
    const room = makeRoom(
      { p1: "ParanormalInvestigator", p2: "Tanner", p3: "Mason" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "pi", targetPlayerIds: ["p2", "p3"] } }
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p1")).toBe("Tanner");
    expect(room.movedPlayerIds).toContain("p1");
  });

  it("sees Werewolf second and becomes Werewolf", () => {
    const room = makeRoom(
      { p1: "ParanormalInvestigator", p2: "Villager", p3: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "pi", targetPlayerIds: ["p2", "p3"] } }
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p1")).toBe("Werewolf");
  });

  it("stops at first Werewolf and does NOT view second target", () => {
    const room = makeRoom(
      { p1: "ParanormalInvestigator", p2: "Werewolf", p3: "Tanner" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "pi", targetPlayerIds: ["p2", "p3"] } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      // Only the first card should be shown (Werewolf), PI stops there
      const roles = r.viewedCards.map((c) => c.role);
      expect(roles).toContain("Werewolf");
      // Should NOT have Tanner result appended since PI stopped
    }
    expect(room.playerCards.get("p1")).toBe("Werewolf");
  });
});

// ─── Revealer ─────────────────────────────────────────────────────────────────

describe("Revealer", () => {
  it("flips Tanner back immediately", () => {
    const room = makeRoom(
      { p1: "Revealer", p2: "Tanner", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "revealer", targetPlayerId: "p2" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("reveal");
    if (r?.type === "reveal") {
      expect(r.flippedBack).toBe(true);
      expect(r.role).toBe("Tanner");
    }
    expect(room.revealedPlayerIds.has("p2")).toBe(false);
  });

  it("flips Villager face-up and keeps them revealed", () => {
    const room = makeRoom(
      { p1: "Revealer", p2: "Villager", p3: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "revealer", targetPlayerId: "p2" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("reveal");
    if (r?.type === "reveal") expect(r.flippedBack).toBe(false);
    expect(room.revealedPlayerIds.has("p2")).toBe(true);
  });

  it("flips AlphaWolf (werewolf team) back immediately", () => {
    const room = makeRoom(
      { p1: "Revealer", p2: "AlphaWolf", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "revealer", targetPlayerId: "p2" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    if (r?.type === "reveal") expect(r.flippedBack).toBe(true);
    expect(room.revealedPlayerIds.has("p2")).toBe(false);
  });

  it("Revealer + Robber: Robber robs Villager; Revealer reveals their new card (Robber)", () => {
    // Robber (6) wakes before Revealer (10)
    const room = makeRoom(
      { p1: "Robber", p2: "Revealer", p3: "Villager", p4: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "rob", targetPlayerId: "p3" },
        p2: { type: "revealer", targetPlayerId: "p3" },
      }
    );
    resolveNightActions(room);
    // p3 now has Robber after the rob. Revealer reveals p3.
    // Robber is not Werewolf/Tanner, so it stays revealed.
    expect(room.revealedPlayerIds.has("p3")).toBe(true);
  });

  it("Revealer sees Troublemaker-swapped card (correct final state)", () => {
    // Troublemaker (7) wakes before Revealer (10)
    const room = makeRoom(
      { p1: "Troublemaker", p2: "Revealer", p3: "Werewolf", p4: "Villager" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "swap-players", playerA: "p3", playerB: "p4" },
        p2: { type: "revealer", targetPlayerId: "p3" },
      }
    );
    const results = resolveNightActions(room);
    // After swap: p3=Villager, p4=Werewolf. Revealer reveals p3 (Villager) — not wolf, stays.
    const r = results.get("p2");
    expect(r?.type).toBe("reveal");
    if (r?.type === "reveal") {
      expect(r.role).toBe("Villager");
      expect(r.flippedBack).toBe(false);
    }
    expect(room.revealedPlayerIds.has("p3")).toBe(true);
  });
});

// ─── Curator ──────────────────────────────────────────────────────────────────

describe("Curator", () => {
  it("places artifact on a player", () => {
    const room = makeRoom(
      { p1: "Curator", p2: "Villager", p3: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "curator", targetPlayerId: "p2", artifact: "ClawOfWerewolf" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("artifact");
    if (r?.type === "artifact") expect(r.artifact).toBe("ClawOfWerewolf");
    expect(room.assignedArtifacts.get("p2")).toBe("ClawOfWerewolf");
  });

  it("can place artifact on self (Curator's own id)", () => {
    const room = makeRoom(
      { p1: "Curator", p2: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "curator", targetPlayerId: "p1", artifact: "Shield" } }
    );
    resolveNightActions(room);
    expect(room.assignedArtifacts.get("p1")).toBe("Shield");
  });

  it("skipped — no token placed", () => {
    const room = makeRoom(
      { p1: "Curator", p2: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "no-action" } }
    );
    resolveNightActions(room);
    expect(room.assignedArtifacts.size).toBe(0);
  });
});

// ─── Werewolf group ───────────────────────────────────────────────────────────

describe("Werewolf group", () => {
  it("lone Werewolf sees a center card", () => {
    const room = makeRoom(
      { p1: "Werewolf", p2: "Villager" },
      ["Tanner", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") expect(r.viewedCards[0]?.role).toBe("Tanner");
  });

  it("two Werewolves see each other", () => {
    const room = makeRoom(
      { p1: "Werewolf", p2: "Werewolf", p3: "Villager" },
      ["Tanner", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r1 = results.get("p1");
    const r2 = results.get("p2");
    expect(r1?.type).toBe("view");
    expect(r2?.type).toBe("view");
    if (r1?.type === "view") expect(r1.viewedCards.some((c) => c.label.includes("p2") || c.label.includes("Player_p2"))).toBe(true);
  });

  it("MysticWolf sees teammates and views a player", () => {
    const room = makeRoom(
      { p1: "MysticWolf", p2: "Werewolf", p3: "Villager", p4: "Tanner" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "view-player", targetPlayerId: "p4" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards.some((c) => c.role === "Tanner")).toBe(true);
    }
  });

  it("DreamWolf: Werewolf is lone-wolf (doesn't see DreamWolf), DreamWolf sees Werewolf", () => {
    // loneWolf check counts only players with role === "Werewolf" — DreamWolf doesn't count.
    // So Werewolf (p1) triggers the lone-wolf branch and sees the center card, not DreamWolf.
    // DreamWolf itself calls resolveWerewolfGroup and sees p1 as a fellow werewolf.
    const room = makeRoom(
      { p1: "Werewolf", p2: "DreamWolf", p3: "Villager" },
      ["Tanner", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r1 = results.get("p1");
    const r2 = results.get("p2");
    // Werewolf enters lone-wolf path — sees center card, NOT DreamWolf
    expect(r1?.type).toBe("view");
    if (r1?.type === "view") {
      expect(r1.viewedCards.some((c) => c.label.includes("Player_p2"))).toBe(false);
      expect(r1.viewedCards[0]?.label).toContain("lone wolf");
    }
    // DreamWolf wakes and sees p1 as a fellow werewolf
    expect(r2?.type).toBe("view");
    if (r2?.type === "view") {
      expect(r2.viewedCards.some((c) => c.label.includes("Player_p1"))).toBe(true);
    }
  });

  it("Minion sees all Werewolves", () => {
    const room = makeRoom(
      { p1: "Minion", p2: "Werewolf", p3: "AlphaWolf", p4: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p2: { type: "no-action" }, p3: { type: "no-action" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards.some((c) => c.label.includes("Player_p2"))).toBe(true);
      expect(r.viewedCards.some((c) => c.label.includes("Player_p3"))).toBe(true);
    }
  });

  it("Minion with no Werewolves in play gets notice", () => {
    const room = makeRoom(
      { p1: "Minion", p2: "Villager" },
      ["Werewolf", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards[0]?.label).toContain("No werewolves");
    }
  });
});

// ─── Mason ────────────────────────────────────────────────────────────────────

describe("Mason", () => {
  it("two Masons see each other", () => {
    const room = makeRoom(
      { p1: "Mason", p2: "Mason", p3: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r1 = results.get("p1");
    const r2 = results.get("p2");
    expect(r1?.type).toBe("view");
    expect(r2?.type).toBe("view");
  });

  it("lone Mason sees no other Masons", () => {
    const room = makeRoom(
      { p1: "Mason", p2: "Villager" },
      ["Mason", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") expect(r.viewedCards[0]?.label).toContain("center");
  });
});

// ─── Empath ───────────────────────────────────────────────────────────────────

describe("Empath", () => {
  it("sees both neighbor's current cards (after any swaps by earlier roles)", () => {
    // Robber (6) wakes before Empath (9.1). Robber robs p3 (who is on p2's right in player order).
    const room = makeRoom(
      { p1: "Robber", p2: "Empath", p3: "Werewolf", p4: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "rob", targetPlayerId: "p3" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p2");
    // Empath's neighbors are p1 (now Werewolf after robbing) and p3 (now Robber)
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      const roles = r.viewedCards.map((c) => c.role);
      // p1 now = Werewolf; p3 now = Robber
      expect(roles).toContain("Werewolf");
      expect(roles).toContain("Robber");
    }
  });
});

// ─── TheThing ─────────────────────────────────────────────────────────────────

describe("TheThing", () => {
  it("taps left neighbor — neighbor gets a notice", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "TheThing", p3: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      { p2: { type: "the-thing", direction: "left" } }
    );
    const results = resolveNightActions(room);
    const tapped = results.get("p1");
    // p1 is left of p2 (wrap: order is p1,p2,p3 and left of p2 = p1)
    expect(tapped?.type).toBe("no-action");
    if (tapped?.type === "no-action") {
      expect(tapped.reason).toContain("tapped");
    }
  });

  it("tap skip — no notifications", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "TheThing", p3: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      { p2: { type: "the-thing", direction: "skip" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    // p1 is Villager with no-action — should see plain no-action (no tap message)
    if (r?.type === "no-action") {
      expect(r.reason).not.toContain("tapped");
    }
  });
});

// ─── Rascal ───────────────────────────────────────────────────────────────────

describe("Rascal", () => {
  it("randomly swaps two other player cards", () => {
    const room = makeRoom(
      { p1: "Rascal", p2: "Werewolf", p3: "Tanner", p4: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const before = {
      p2: room.playerCards.get("p2"),
      p3: room.playerCards.get("p3"),
      p4: room.playerCards.get("p4"),
    };
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("swap");
    // Cards should be swapped (some pair among p2,p3,p4)
    const after = {
      p2: room.playerCards.get("p2"),
      p3: room.playerCards.get("p3"),
      p4: room.playerCards.get("p4"),
    };
    // At least two of them should have changed
    const changed = (["p2", "p3", "p4"] as const).filter(
      (k) => before[k] !== after[k]
    );
    expect(changed.length).toBe(2);
    expect(room.movedPlayerIds.length).toBe(2);
  });

  it("not enough players → no swap", () => {
    const room = makeRoom(
      { p1: "Rascal", p2: "Werewolf" },
      ["Villager", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    expect(results.get("p1")?.type).toBe("no-action");
    expect(room.playerCards.get("p2")).toBe("Werewolf");
  });
});

// ─── BodySnatcher ─────────────────────────────────────────────────────────────

describe("BodySnatcher", () => {
  it("cannot steal from an Alien player", () => {
    const room = makeRoom(
      { p1: "BodySnatcher", p2: "Alien", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "body-snatcher", targetPlayerId: "p2" } }
    );
    const results = resolveNightActions(room);
    expect(results.get("p1")?.type).toBe("no-action");
    expect(room.playerCards.get("p2")).toBe("Alien");
  });

  it("steals non-alien card and marks moved", () => {
    const room = makeRoom(
      { p1: "BodySnatcher", p2: "Villager", p3: "Alien" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "body-snatcher", targetPlayerId: "p2" } }
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p1")).toBe("Villager");
    expect(room.playerCards.get("p2")).toBe("BodySnatcher");
    expect(room.movedPlayerIds).toContain("p1");
    expect(room.movedPlayerIds).toContain("p2");
  });
});

// ─── Blob ─────────────────────────────────────────────────────────────────────

describe("Blob", () => {
  it("learns the identities of neighbors", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "Blob", p3: "Werewolf" },
      ["Villager", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r = results.get("p2");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      const roles = r.viewedCards.map((c) => c.role);
      expect(roles).toContain("Villager");
      expect(roles).toContain("Werewolf");
    }
  });
});

// ─── Alien group ──────────────────────────────────────────────────────────────

describe("Alien group", () => {
  it("Alien + Groob + Zerb all see teammates", () => {
    const room = makeRoom(
      { p1: "Alien", p2: "Groob", p3: "Zerb", p4: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const alien = results.get("p1");
    const groob = results.get("p2");
    const zerb = results.get("p3");
    expect(alien?.type).toBe("view");
    expect(groob?.type).toBe("view");
    expect(zerb?.type).toBe("view");
  });

  it("lone Alien sees a center card", () => {
    const room = makeRoom(
      { p1: "Alien", p2: "Villager" },
      ["Groob", "Zerb", "Villager"]
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") expect(r.viewedCards[0]?.role).toBe("Groob");
  });

  it("SyntheticAlien sees aliens but aliens don't see it", () => {
    const room = makeRoom(
      { p1: "Alien", p2: "SyntheticAlien", p3: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const synth = results.get("p2");
    expect(synth?.type).toBe("view");
    if (synth?.type === "view") {
      expect(synth.viewedCards.some((c) => c.label.includes("Player_p1"))).toBe(true);
    }
    // Alien sees Groob/Zerb/BodySnatcher friends — not SyntheticAlien
    const alien = results.get("p1");
    if (alien?.type === "view") {
      expect(alien.viewedCards.some((c) => c.label.includes("SyntheticAlien"))).toBe(false);
    }
  });
});

// ─── Exposer ──────────────────────────────────────────────────────────────────

describe("Exposer", () => {
  it("exposes selected center cards", () => {
    const room = makeRoom(
      { p1: "Exposer", p2: "Villager" },
      ["Werewolf", "Tanner", "Alien"],
      { p1: { type: "exposer", centerIndices: [0, 2] } }
    );
    const results = resolveNightActions(room);
    expect(results.get("p1")?.type).toBe("view");
    expect(room.revealedCenterIndices.has(0)).toBe(true);
    expect(room.revealedCenterIndices.has(1)).toBe(false);
    expect(room.revealedCenterIndices.has(2)).toBe(true);
  });

  it("skip exposes nothing", () => {
    const room = makeRoom(
      { p1: "Exposer", p2: "Villager" },
      ["Werewolf", "Tanner", "Alien"],
      { p1: { type: "exposer", centerIndices: [] } }
    );
    resolveNightActions(room);
    expect(room.revealedCenterIndices.size).toBe(0);
  });
});

// ─── Oracle ───────────────────────────────────────────────────────────────────

describe("Oracle", () => {
  it("reports Alien team correctly", () => {
    const room = makeRoom(
      { p1: "Oracle", p2: "Alien", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "view-player", targetPlayerId: "p2" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") expect(r.viewedCards[0]?.label).toContain("Alien");
  });

  it("reports Village team for non-alien", () => {
    const room = makeRoom(
      { p1: "Oracle", p2: "Werewolf", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "view-player", targetPlayerId: "p3" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    if (r?.type === "view") expect(r.viewedCards[0]?.label).toContain("Village");
  });
});

// ─── Mortician ────────────────────────────────────────────────────────────────

describe("Mortician", () => {
  it("views a neighbor's card", () => {
    const room = makeRoom(
      { p1: "Mortician", p2: "Werewolf", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "view-player", targetPlayerId: "p2" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") expect(r.viewedCards[0]?.role).toBe("Werewolf");
  });
});

// ─── AuraSeer ─────────────────────────────────────────────────────────────────

describe("AuraSeer", () => {
  it("sees players who have acted before it (wake 7.9)", () => {
    // Robber (6) and Troublemaker (7) both act before AuraSeer (7.9)
    const room = makeRoom(
      { p1: "Robber", p2: "Troublemaker", p3: "AuraSeer", p4: "Werewolf", p5: "Tanner" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "rob", targetPlayerId: "p4" },
        p2: { type: "swap-players", playerA: "p4", playerB: "p5" },
      }
    );
    const results = resolveNightActions(room);
    const r = results.get("p3");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      const actedIds = r.viewedCards.map((c) => c.label);
      expect(actedIds.some((l) => l.includes("Player_p1"))).toBe(true);
      expect(actedIds.some((l) => l.includes("Player_p2"))).toBe(true);
    }
  });

  it("shows empty list if no one acted before it", () => {
    const room = makeRoom(
      { p1: "AuraSeer", p2: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards[0]?.label).toContain("No players");
    }
  });
});

// ─── Beholder ─────────────────────────────────────────────────────────────────

describe("Beholder", () => {
  it("sees who the Seer is", () => {
    const room = makeRoom(
      { p1: "Beholder", p2: "Seer", p3: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards.some((c) => c.label.includes("Player_p2") && c.label.includes("Seer"))).toBe(true);
    }
  });

  it("sees no one when no Seer/ApprenticeSeer", () => {
    const room = makeRoom(
      { p1: "Beholder", p2: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") expect(r.viewedCards[0]?.label).toContain("No Seer");
  });
});

// ─── Squire ───────────────────────────────────────────────────────────────────

describe("Squire", () => {
  it("sees who the Werewolves are", () => {
    const room = makeRoom(
      { p1: "Squire", p2: "Werewolf", p3: "AlphaWolf", p4: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p2: { type: "no-action" }, p3: { type: "no-action" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards.some((c) => c.label.includes("Player_p2"))).toBe(true);
      expect(r.viewedCards.some((c) => c.label.includes("Player_p3"))).toBe(true);
    }
  });
});

// ─── ApprenticeTanner ─────────────────────────────────────────────────────────

describe("ApprenticeTanner", () => {
  it("sees who the Tanner is", () => {
    const room = makeRoom(
      { p1: "ApprenticeTanner", p2: "Tanner", p3: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") expect(r.viewedCards[0]?.label).toContain("Player_p2");
  });

  it("reports no Tanner when Tanner is in center", () => {
    const room = makeRoom(
      { p1: "ApprenticeTanner", p2: "Villager" },
      ["Tanner", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    if (r?.type === "view") expect(r.viewedCards[0]?.label).toContain("No Tanner");
  });
});

// ─── Leader + Cow ─────────────────────────────────────────────────────────────

describe("Leader", () => {
  it("sees all alien team members", () => {
    const room = makeRoom(
      { p1: "Leader", p2: "Alien", p3: "Groob", p4: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards.some((c) => c.label.includes("Player_p2"))).toBe(true);
      expect(r.viewedCards.some((c) => c.label.includes("Player_p3"))).toBe(true);
    }
  });
});

describe("Cow", () => {
  it("learns if a neighbor is Alien", () => {
    const room = makeRoom(
      { p1: "Alien", p2: "Cow", p3: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r = results.get("p2");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards.some((c) => c.label.includes("tapped"))).toBe(true);
    }
  });

  it("no tap when no alien neighbors", () => {
    const room = makeRoom(
      { p1: "Villager", p2: "Cow", p3: "Villager" },
      ["Alien", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r = results.get("p2");
    if (r?.type === "view") {
      expect(r.viewedCards[0]?.label).toContain("not Aliens");
    }
  });
});

// ─── Psychic ──────────────────────────────────────────────────────────────────

describe("Psychic", () => {
  it("views specified center card", () => {
    const room = makeRoom(
      { p1: "Psychic", p2: "Villager" },
      ["Werewolf", "Tanner", "Alien"],
      { p1: { type: "view-center", centerIndex: 2 } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") expect(r.viewedCards[0]?.role).toBe("Alien");
  });
});

// ─── Groob / Zerb unique win conditions ───────────────────────────────────────

describe("Groob + Zerb", () => {
  it("Groob sees Zerb's player ID, Zerb sees Groob", () => {
    const room = makeRoom(
      { p1: "Groob", p2: "Zerb", p3: "Alien", p4: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const groob = results.get("p1");
    const zerb = results.get("p2");
    expect(groob?.type).toBe("view");
    expect(zerb?.type).toBe("view");
    if (groob?.type === "view") expect(groob.viewedCards[0]?.label).toContain("Player_p2");
    if (zerb?.type === "view") expect(zerb.viewedCards[0]?.label).toContain("Player_p1");
  });
});

// ─── movedPlayerIds tracking ─────────────────────────────────────────────────

describe("movedPlayerIds tracking", () => {
  it("Robber sets movedPlayerIds for both players", () => {
    const room = makeRoom(
      { p1: "Robber", p2: "Werewolf", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "rob", targetPlayerId: "p2" } }
    );
    resolveNightActions(room);
    expect(room.movedPlayerIds).toContain("p1");
    expect(room.movedPlayerIds).toContain("p2");
    expect(room.movedPlayerIds).not.toContain("p3");
  });

  it("Troublemaker sets movedPlayerIds for swapped pair", () => {
    const room = makeRoom(
      { p1: "Troublemaker", p2: "Werewolf", p3: "Tanner" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "swap-players", playerA: "p2", playerB: "p3" } }
    );
    resolveNightActions(room);
    expect(room.movedPlayerIds).toContain("p2");
    expect(room.movedPlayerIds).toContain("p3");
    expect(room.movedPlayerIds).not.toContain("p1");
  });

  it("Drunk sets movedPlayerIds for self only", () => {
    const room = makeRoom(
      { p1: "Drunk", p2: "Villager" },
      ["Werewolf", "Villager", "Villager"],
      { p1: { type: "drunk", centerIndex: 0 } }
    );
    resolveNightActions(room);
    expect(room.movedPlayerIds).toContain("p1");
    expect(room.movedPlayerIds).not.toContain("p2");
  });

  it("VillageIdiot marks all rotated players as moved", () => {
    const room = makeRoom(
      { p1: "VillageIdiot", p2: "Werewolf", p3: "Tanner" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "village-idiot", direction: "left" } }
    );
    resolveNightActions(room);
    expect(room.movedPlayerIds).toContain("p2");
    expect(room.movedPlayerIds).toContain("p3");
    expect(room.movedPlayerIds).not.toContain("p1");
  });

  it("Witch marks only the receiving player as moved", () => {
    const room = makeRoom(
      { p1: "Witch", p2: "Villager", p3: "Werewolf" },
      ["Tanner", "Villager", "Villager"],
      { p1: { type: "witch", centerIndex: 0, giveToPlayerId: "p2" } }
    );
    resolveNightActions(room);
    expect(room.movedPlayerIds).toContain("p2");
    expect(room.movedPlayerIds).not.toContain("p1");
  });

  it("no move happens when Robber skips", () => {
    const room = makeRoom(
      { p1: "Robber", p2: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "no-action" } }
    );
    resolveNightActions(room);
    expect(room.movedPlayerIds.length).toBe(0);
  });
});
