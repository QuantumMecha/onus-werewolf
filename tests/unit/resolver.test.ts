import { describe, it, expect, beforeEach } from "vitest";
import { resolveNightActions } from "../../src/server/game/resolver";
import type { GameRoom, RoleType, NightAction } from "../../src/server/store/types";

// ─── Test room factory ─────────────────────────────────────────────────────────

function makeRoom(
  playerRoles: Record<string, RoleType>,
  centerCards: [RoleType, RoleType, RoleType] = ["Villager", "Villager", "Villager"],
  actions: Record<string, NightAction> = {}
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

  // Fill no-action for players without explicit actions
  for (const id of players.keys()) {
    if (!nightActions.has(id)) {
      nightActions.set(id, { type: "no-action" });
    }
  }

  return {
    code: "TEST1",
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
    eliminatedPlayerIds: [],
    winners: [],
    createdAt: Date.now(),
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("Seer", () => {
  it("views a player's card", () => {
    const room = makeRoom(
      { p1: "Seer", p2: "Werewolf", p3: "Villager" },
      ["Tanner", "Mason", "Robber"],
      { p1: { type: "view-player", targetPlayerId: "p2" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards[0]?.role).toBe("Werewolf");
    }
  });

  it("views two center cards", () => {
    const room = makeRoom(
      { p1: "Seer", p2: "Villager" },
      ["Tanner", "Mason", "Robber"],
      { p1: { type: "view-two-center", indices: [0, 2] } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards.map((c) => c.role)).toEqual(["Tanner", "Robber"]);
    }
  });

  it("returns shielded result when target is shielded", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "Seer", p3: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p3" },
        p2: { type: "view-player", targetPlayerId: "p3" },
      }
    );
    const results = resolveNightActions(room);
    const r = results.get("p2");
    expect(r?.type).toBe("shielded");
  });
});

describe("Robber", () => {
  it("swaps own card with target and returns new role", () => {
    const room = makeRoom(
      { p1: "Robber", p2: "Werewolf", p3: "Villager" },
      ["Tanner", "Villager", "Villager"],
      { p1: { type: "rob", targetPlayerId: "p2" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("swap");
    if (r?.type === "swap") {
      expect(r.yourNewRole).toBe("Werewolf");
    }
    expect(room.playerCards.get("p1")).toBe("Werewolf");
    expect(room.playerCards.get("p2")).toBe("Robber");
  });

  it("returns shielded when target is shielded", () => {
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
    // Card should NOT have been robbed
    expect(room.playerCards.get("p2")).toBe("Robber");
  });

  it("no-action when skipped", () => {
    const room = makeRoom({ p1: "Robber" }, ["Villager", "Villager", "Villager"]);
    const results = resolveNightActions(room);
    expect(results.get("p1")?.type).toBe("no-action");
  });
});

describe("Troublemaker", () => {
  it("swaps two other players' cards", () => {
    const room = makeRoom(
      { p1: "Troublemaker", p2: "Werewolf", p3: "Tanner" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "swap-players", playerA: "p2", playerB: "p3" } }
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p2")).toBe("Tanner");
    expect(room.playerCards.get("p3")).toBe("Werewolf");
  });

  it("returns shielded when one target is shielded", () => {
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
});

describe("Drunk", () => {
  it("swaps own card with center (blind — result has no role)", () => {
    const room = makeRoom(
      { p1: "Drunk" },
      ["Werewolf", "Villager", "Villager"],
      { p1: { type: "drunk", centerIndex: 0 } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    // Drunk gets a swap result but doesn't know what it is
    expect(r?.type).toBe("swap");
    if (r?.type === "swap") {
      expect(r.yourNewRole).toBeNull();
    }
    expect(room.playerCards.get("p1")).toBe("Werewolf");
    expect(room.centerCards[0]).toBe("Drunk");
  });
});

describe("Insomniac", () => {
  it("sees own final card (unchanged)", () => {
    const room = makeRoom({ p1: "Insomniac" });
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards[0]?.role).toBe("Insomniac");
    }
  });

  it("sees own final card after being robbed", () => {
    const room = makeRoom(
      { p1: "Robber", p2: "Insomniac" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "rob", targetPlayerId: "p2" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p2");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      // Insomniac was robbed, now holds Robber's card
      expect(r.viewedCards[0]?.role).toBe("Robber");
    }
  });
});

describe("Witch", () => {
  it("swaps a center card to a player", () => {
    const room = makeRoom(
      { p1: "Witch", p2: "Villager" },
      ["Werewolf", "Tanner", "Mason"],
      { p1: { type: "witch", centerIndex: 0, giveToPlayerId: "p2" } }
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p2")).toBe("Werewolf");
    expect(room.centerCards[0]).toBe("Villager");
  });

  it("witch can give card to themselves", () => {
    const room = makeRoom(
      { p1: "Witch" },
      ["Werewolf", "Villager", "Villager"],
      { p1: { type: "witch", centerIndex: 0, giveToPlayerId: "p1" } }
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p1")).toBe("Werewolf");
  });
});

describe("Village Idiot", () => {
  it("rotates left", () => {
    const room = makeRoom(
      { p1: "VillageIdiot", p2: "Werewolf", p3: "Tanner", p4: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "village-idiot", direction: "left" } }
    );
    // Before: p2=Werewolf, p3=Tanner, p4=Villager
    resolveNightActions(room);
    // After left rotation: p2=Tanner, p3=Villager, p4=Werewolf
    expect(room.playerCards.get("p2")).toBe("Tanner");
    expect(room.playerCards.get("p3")).toBe("Villager");
    expect(room.playerCards.get("p4")).toBe("Werewolf");
  });

  it("rotates right", () => {
    const room = makeRoom(
      { p1: "VillageIdiot", p2: "Werewolf", p3: "Tanner", p4: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "village-idiot", direction: "right" } }
    );
    resolveNightActions(room);
    // After right rotation: p2=Villager, p3=Werewolf, p4=Tanner
    expect(room.playerCards.get("p2")).toBe("Villager");
    expect(room.playerCards.get("p3")).toBe("Werewolf");
    expect(room.playerCards.get("p4")).toBe("Tanner");
  });

  it("rotation skips shielded player", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "VillageIdiot", p3: "Werewolf", p4: "Tanner", p5: "Hunter" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p3" },
        p2: { type: "village-idiot", direction: "left" },
      }
    );
    resolveNightActions(room);
    // p3 is shielded, so rotatable = [p1, p4, p5] = [Sentinel, Tanner, Hunter]
    // left rotation: [Tanner, Hunter, Sentinel]
    expect(room.playerCards.get("p3")).toBe("Werewolf"); // unchanged (shielded)
    expect(room.playerCards.get("p1")).toBe("Tanner");
    expect(room.playerCards.get("p4")).toBe("Hunter");
    expect(room.playerCards.get("p5")).toBe("Sentinel");
  });
});

describe("Paranormal Investigator", () => {
  it("stops at first werewolf and becomes werewolf", () => {
    const room = makeRoom(
      { p1: "ParanormalInvestigator", p2: "Werewolf", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "pi", targetPlayerIds: ["p2", "p3"] } }
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p1")).toBe("Werewolf");
  });

  it("becomes tanner if sees tanner", () => {
    const room = makeRoom(
      { p1: "ParanormalInvestigator", p2: "Tanner", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "pi", targetPlayerIds: ["p2"] } }
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p1")).toBe("Tanner");
  });

  it("stays as PI (villager-role) when sees two villagers", () => {
    const room = makeRoom(
      { p1: "ParanormalInvestigator", p2: "Villager", p3: "Mason" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "pi", targetPlayerIds: ["p2", "p3"] } }
    );
    resolveNightActions(room);
    expect(room.playerCards.get("p1")).toBe("ParanormalInvestigator");
  });
});

describe("Revealer", () => {
  it("reveals non-wolf/tanner — card stays face up", () => {
    const room = makeRoom(
      { p1: "Revealer", p2: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "revealer", targetPlayerId: "p2" } }
    );
    resolveNightActions(room);
    expect(room.revealedPlayerIds.has("p2")).toBe(true);
  });

  it("reveals werewolf — flips back (not added to revealed)", () => {
    const room = makeRoom(
      { p1: "Revealer", p2: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "revealer", targetPlayerId: "p2" } }
    );
    const results = resolveNightActions(room);
    expect(room.revealedPlayerIds.has("p2")).toBe(false);
    const r = results.get("p1");
    if (r?.type === "reveal") expect(r.flippedBack).toBe(true);
  });
});

describe("Alpha Wolf", () => {
  it("swaps alpha-center-wolf into a player", () => {
    const room = makeRoom(
      { p1: "AlphaWolf", p2: "Villager" },
      ["Tanner", "Villager", "Villager"],
      { p1: { type: "alpha-wolf", targetPlayerId: "p2" } }
    );
    room.alphaCenterCard = "Werewolf";
    resolveNightActions(room);
    expect(room.playerCards.get("p2")).toBe("Werewolf");
  });
});

describe("Mystic Wolf", () => {
  it("sees fellow wolves and views one player", () => {
    const room = makeRoom(
      { p1: "MysticWolf", p2: "Werewolf", p3: "Villager" },
      ["Villager", "Villager", "Villager"],
      { p1: { type: "view-player", targetPlayerId: "p3" } }
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      const roles = r.viewedCards.map((c) => c.role);
      expect(roles).toContain("Villager"); // p3's card
    }
  });
});

describe("Minion", () => {
  it("sees all werewolves", () => {
    const room = makeRoom(
      { p1: "Minion", p2: "Werewolf", p3: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards.some((c) => c.role === "Werewolf")).toBe(true);
    }
  });
});

describe("Mason", () => {
  it("sees the other mason", () => {
    const room = makeRoom(
      { p1: "Mason", p2: "Mason", p3: "Villager" },
      ["Villager", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r1 = results.get("p1");
    expect(r1?.type).toBe("view");
    if (r1?.type === "view") {
      expect(r1.viewedCards[0]?.role).toBe("Mason");
    }
  });

  it("sees no other mason when other is in center", () => {
    const room = makeRoom(
      { p1: "Mason", p2: "Villager" },
      ["Mason", "Villager", "Villager"]
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards[0]?.label).toContain("center");
    }
  });
});

describe("Lone Werewolf", () => {
  it("views center card 1 when alone", () => {
    const room = makeRoom(
      { p1: "Werewolf", p2: "Villager" },
      ["Tanner", "Mason", "Seer"]
    );
    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards[0]?.role).toBe("Tanner");
    }
  });
});

describe("Doppelganger", () => {
  it("copies Seer and views a player", () => {
    const room = makeRoom(
      { p1: "Doppelganger", p2: "Villager", p3: "Werewolf" },
      ["Tanner", "Mason", "Robber"],
      { p1: { type: "view-player", targetPlayerId: "p3" } }
    );
    room.doppelgangerState = { viewedRole: "Seer", viewedPlayerId: "p3" };
    // Sub-action: view a player as Seer
    room.nightActions.set("p1", { type: "view-player", targetPlayerId: "p2" });

    const results = resolveNightActions(room);
    const r = results.get("p1");
    expect(r?.type).toBe("view");
    if (r?.type === "view") {
      expect(r.viewedCards[0]?.role).toBe("Villager");
    }
    expect(room.playerCards.get("p1")).toBe("Seer");
  });

  it("copies Robber and robs a player", () => {
    const room = makeRoom(
      { p1: "Doppelganger", p2: "Werewolf", p3: "Villager" },
      ["Tanner", "Mason", "Seer"],
      { p1: { type: "rob", targetPlayerId: "p2" } }
    );
    room.doppelgangerState = { viewedRole: "Robber", viewedPlayerId: "p3" };

    resolveNightActions(room);
    expect(room.playerCards.get("p1")).toBe("Werewolf");
    expect(room.playerCards.get("p2")).toBe("Robber");
  });

  it("copies Villager — no sub-action, resolves as Villager", () => {
    const room = makeRoom(
      { p1: "Doppelganger", p2: "Villager" },
      ["Tanner", "Mason", "Seer"]
    );
    room.doppelgangerState = { viewedRole: "Villager", viewedPlayerId: "p2" };

    const results = resolveNightActions(room);
    expect(room.playerCards.get("p1")).toBe("Villager");
    const r = results.get("p1");
    // Should result in a "view" with the Villager role label
    expect(r?.type).toBe("view");
  });
});

describe("Wake order sorting", () => {
  it("Sentinel shielding happens before Seer views", () => {
    const room = makeRoom(
      { p1: "Sentinel", p2: "Seer", p3: "Werewolf" },
      ["Villager", "Villager", "Villager"],
      {
        p1: { type: "sentinel", targetPlayerId: "p3" },
        p2: { type: "view-player", targetPlayerId: "p3" },
      }
    );
    const results = resolveNightActions(room);
    // Sentinel (0) < Seer (5), so shield is applied first, Seer sees shielded
    expect(results.get("p2")?.type).toBe("shielded");
  });

  it("Robber (6) swaps before Troublemaker (7) swaps", () => {
    const room = makeRoom(
      { p1: "Robber", p2: "Troublemaker", p3: "Werewolf", p4: "Tanner" },
      ["Villager", "Villager", "Villager"],
      {
        // Robber takes p3's Werewolf card
        p1: { type: "rob", targetPlayerId: "p3" },
        // Troublemaker swaps p1 and p3 (p1 now has Werewolf from rob, p3 has Robber)
        p2: { type: "swap-players", playerA: "p1", playerB: "p3" },
      }
    );
    resolveNightActions(room);
    // After robber: p1=Werewolf, p3=Robber
    // After troublemaker: p1=Robber, p3=Werewolf
    expect(room.playerCards.get("p1")).toBe("Robber");
    expect(room.playerCards.get("p3")).toBe("Werewolf");
  });
});
