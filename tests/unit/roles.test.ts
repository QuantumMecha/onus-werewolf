import { describe, expect, it } from "vitest";
import { ROLE_DEFINITIONS, deckProblems, suggestedDeck, wakeOrder } from "~/server/game/roles";
import { allowedTargets, checkAction, turnFor, neighborsOf } from "~/server/game/actions";
import type { RoleType } from "~/server/store/types";

describe("night order", () => {
  it("matches the official one", () => {
    const awake = ROLE_DEFINITIONS.filter((r) => r.wake !== null)
      .sort((a, b) => wakeOrder(a.type) - wakeOrder(b.type))
      .map((r) => r.type);
    expect(awake).toEqual([
      "Oracle", "Doppelganger", "Sentinel", "Alien", "SyntheticAlien", "Cow", "Groob", "Zerb",
      "BodySnatcher", "Werewolf", "AlphaWolf", "MysticWolf", "Minion", "ApprenticeTanner", "Leader",
      "Mason", "TheThing", "Seer", "ApprenticeSeer", "ParanormalInvestigator", "Psychic", "Robber",
      "Witch", "Troublemaker", "VillageIdiot", "AuraSeer", "Rascal", "Drunk", "Insomniac", "Squire",
      "Beholder", "Revealer", "Exposer", "Empath", "Curator", "Blob", "Mortician",
    ]);
  });
});

describe("decks", () => {
  it("suggests a valid deck for every group size", () => {
    for (let n = 3; n <= 12; n++) {
      expect(deckProblems(suggestedDeck(n), n)).toEqual([]);
      expect(deckProblems(suggestedDeck(n, 2), n, 2)).toEqual([]);
    }
  });

  it("needs two cards each and a fourth in the center", () => {
    expect(suggestedDeck(5, 1)).toHaveLength(8);
    expect(suggestedDeck(5, 2)).toHaveLength(14);
    expect(deckProblems(suggestedDeck(5, 1), 5, 2)).toEqual(["Add 6 more cards"]);
  });

  it("explains what's wrong", () => {
    const deck = (r: RoleType[]) => deckProblems(r, 3);
    expect(deckProblems(suggestedDeck(3), 2)[0]).toBe("Wait for 1 more player");
    expect(deck(["Werewolf", "Seer"])).toEqual(["Add 4 more cards"]);
    expect(deck(["Villager", "Seer", "Robber", "Drunk", "Hunter", "Tanner"])).toEqual(["Add at least one werewolf or alien"]);
    expect(deck(["Werewolf", "Mason", "Robber", "Drunk", "Hunter", "Tanner"])).toEqual(["Masons come as a pair"]);
    expect(deck(["Werewolf", "Seer", "Seer", "Drunk", "Hunter", "Tanner"])).toEqual(["Too many cards: Seer"]);
  });
});

describe("checking picks", () => {
  const ctx = { playerId: "a", seats: ["a", "b", "c", "d"], centerCount: 3, cardsEach: 1 };
  const ok = (role: RoleType, raw: unknown, teammates: string[] | null = null) => {
    const turn = turnFor(role, teammates, ctx);
    return "action" in checkAction(turn.spec, raw, turn.ctx);
  };

  it("accepts finished picks only", () => {
    expect(ok("Seer", { players: ["b"], centers: [] })).toBe(true);
    expect(ok("Seer", { centers: [0, 2] })).toBe(true);
    expect(ok("Seer", { centers: [0] })).toBe(false);
    expect(ok("Seer", { players: ["b"], centers: [0, 1] })).toBe(false);
    expect(ok("Seer", { centers: [1, 1] })).toBe(false);
    expect(ok("Seer", { centers: [0, 7] })).toBe(false);
    expect(ok("Troublemaker", { players: ["b", "b"] })).toBe(false);
    expect(ok("Troublemaker", { players: ["b", "a"] })).toBe(false);
    expect(ok("VillageIdiot", { direction: "left" })).toBe(true);
    expect(ok("VillageIdiot", { direction: "up", players: ["b"] })).toBe(false);
  });

  it("lets most roles skip, but not the drunk, alpha, doppelganger or body snatcher", () => {
    expect(ok("Robber", {})).toBe(true);
    for (const r of ["Drunk", "AlphaWolf", "Doppelganger", "BodySnatcher"] as const) expect(ok(r, {})).toBe(false);
  });

  it("only the witch and curator can pick themselves", () => {
    expect(ok("Witch", { players: ["a"], centers: [0] })).toBe(true);
    expect(ok("Curator", { players: ["a"] })).toBe(true);
    expect(ok("Robber", { players: ["a"] })).toBe(false);
  });

  it("only a lone werewolf or alien picks a center card", () => {
    for (const r of ["Werewolf", "Alien"] as const) {
      expect(turnFor(r, [], ctx).spec!.choices).toEqual([{ centers: 1 }]);
      expect(turnFor(r, ["b"], ctx).spec).toBeNull();
    }
    expect(ok("AlphaWolf", { players: ["b"], centers: [1] }, [])).toBe(true);
    expect(ok("AlphaWolf", { players: ["b"] }, [])).toBe(true);
    expect(ok("AlphaWolf", { centers: [1] }, [])).toBe(false);
    expect(ok("AlphaWolf", { players: ["b"], centers: [1] }, ["c"])).toBe(false);
  });

  it("alpha wolf and body snatcher can't pick their own team", () => {
    for (const r of ["AlphaWolf", "BodySnatcher"] as const) {
      expect(ok(r, { players: ["b"] }, ["b"])).toBe(false);
      expect(ok(r, { players: ["c"] }, ["b"])).toBe(true);
      expect(turnFor(r, ["b", "c", "d"], ctx).spec).toBeNull();
    }
  });

  it("mortician and the thing only reach their neighbours", () => {
    expect(neighborsOf("a", ctx.seats)).toEqual(["b", "d"]);
    expect(allowedTargets(turnFor("TheThing", null, ctx).spec!, ctx)).toEqual(["b", "d"]);
    expect(ok("Mortician", { players: ["b", "d"] })).toBe(true);
    expect(ok("Mortician", { players: ["c"] })).toBe(false);
  });

  it("goes card by card when everybody has two", () => {
    const two = { ...ctx, cardsEach: 2, centerCount: 4 };
    const can = (role: RoleType, raw: unknown, teammates: string[] | null = null) => {
      const turn = turnFor(role, teammates, two);
      return "action" in checkAction(turn.spec, raw, turn.ctx);
    };
    expect(allowedTargets(turnFor("Seer", null, two).spec!, two)).toEqual(["b", "b#1", "c", "c#1", "d", "d#1"]);
    expect(can("Seer", { centers: [2, 3] })).toBe(true);
    expect(can("Robber", { players: ["a#1"] })).toBe(false);
    expect(can("Witch", { players: ["a#1"], centers: [3] })).toBe(true);
    // Whole players, not cards
    expect(can("Oracle", { players: ["b"] })).toBe(true);
    expect(can("Oracle", { players: ["b#1"] })).toBe(false);
    // Two players, not two cards of the same one
    expect(can("Troublemaker", { players: ["b", "b#1"] })).toBe(false);
    expect(can("Troublemaker", { players: ["b", "c#1"] })).toBe(true);
    expect(can("ParanormalInvestigator", { players: ["b", "b#1"] })).toBe(true);
    // Neither card of somebody who's already a werewolf
    expect(can("AlphaWolf", { players: ["b#1"] }, ["b"])).toBe(false);
  });

  it("survives rubbish", () => {
    for (const junk of [null, 5, "x", { players: "b" }, { centers: ["0"] }, { players: [{}] }]) {
      expect(() => checkAction(turnFor("Drunk", null, ctx).spec, junk, ctx)).not.toThrow();
      expect(ok("Drunk", junk)).toBe(false);
    }
  });
});
