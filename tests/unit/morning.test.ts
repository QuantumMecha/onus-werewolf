import { describe, expect, it } from "vitest";
import { ROLE_DEFINITIONS } from "~/server/game/roles";
import type { RoleType } from "~/server/store/types";
import { night, type Picks } from "../helpers/night";

/**
 * What every role is told in the morning, word for word. A plays the role, and
 * B (Werewolf), C (Seer) and D (Tanner) sit around the table, with D and B next
 * to A. The center is Drunk, Hunter, Mason.
 */
const CENTER: RoleType[] = ["Drunk", "Hunter", "Mason"];
const to = (...players: string[]): Picks => ({ players });
const mid = (...centers: number[]): Picks => ({ centers });

const MORNINGS: Record<RoleType, { pick?: Picks; told: string[] }> = {
  // Asleep all night
  DreamWolf: { told: [] },
  Villager: { told: [] },
  Tanner: { told: [] },
  Hunter: { told: [] },
  Bodyguard: { told: [] },
  Cursed: { told: [] },
  Prince: { told: [] },
  // Told everything they get to know before the morning
  Minion: { told: [] },
  Mason: { told: [] },
  SyntheticAlien: { told: [] },
  Blob: { told: [] },
  Werewolf: { told: [] },
  Alien: { pick: mid(0), told: ["You looked at center card 1 / It was the Drunk."] },
  // Find somebody
  Groob: { told: ["You looked for Zerb / Nobody was dealt it."] },
  Zerb: { told: ["You looked for Groob / Nobody was dealt it."] },
  Leader: { told: ["You looked for the aliens / Nobody was dealt one."] },
  ApprenticeTanner: { told: ["You looked for the Tanner / D was dealt it."] },
  Cow: { told: ["You checked for aliens next to you / No neighbour was dealt an alien."] },
  Oracle: { pick: to("c"), told: ["You asked if C was dealt an alien / The answer is no."] },
  AuraSeer: { told: ["You sensed who looked at or moved a card / C did, before your turn."] },
  Beholder: { told: ["You looked for the Seers / C was dealt one.", "You looked at C's card / It was the Seer."] },
  Squire: { told: ["You looked at B's card / It was the Werewolf."] },
  // Look at cards
  MysticWolf: { pick: to("c"), told: ["You looked at C's card / It was the Seer."] },
  Seer: { pick: mid(0, 2), told: ["You looked at center card 1 and center card 3 / They were the Drunk and the Mason."] },
  ApprenticeSeer: { pick: mid(1), told: ["You looked at center card 2 / It was the Hunter."] },
  Psychic: { pick: mid(1), told: ["You looked at center card 2 / It was the Hunter."] },
  ParanormalInvestigator: {
    pick: to("c", "b"),
    told: [
      "You looked at C's card / It was the Seer.",
      "You looked at B's card / It was the Werewolf.",
      "You became a Werewolf / So you stopped investigating.",
    ],
  },
  Insomniac: { told: ["You looked at your own card / It hasn't changed."] },
  Empath: { told: ["You looked at B's card / It was the Werewolf.", "You looked at D's card / It was the Tanner."] },
  Mortician: { pick: to("d"), told: ["You looked at D's card / It was the Tanner."] },
  Revealer: {
    pick: to("c"),
    told: ["You turned over C's card / It was the Seer. It stays face up for everybody."],
  },
  Exposer: { pick: mid(0), told: ["You turned over center card 1 / It was the Drunk. Everybody can see it."] },
  // Move cards
  AlphaWolf: {
    pick: to("c"),
    told: ["You gave C the extra Werewolf card / Their old card is in the center now."],
  },
  Robber: { pick: to("c"), told: ["You robbed C / Your card is now the Seer."] },
  Witch: { pick: { players: ["c"], centers: [0] }, told: ["You gave C center card 1 / It was the Drunk."] },
  BodySnatcher: {
    pick: to("c"),
    told: [
      "You snatched C's card / Your card is now the Seer, but it counts as an alien. So does the one you left behind.",
    ],
  },
  Troublemaker: { pick: to("b", "c"), told: ["You swapped B and C"] },
  VillageIdiot: {
    pick: { direction: "left" },
    told: ["You moved everyone's card one seat to the left / Except yours."],
  },
  Rascal: { told: ["You shuffled nobody's cards"] },
  Drunk: {
    pick: mid(0),
    told: ["You swapped your card with center card 1 / You have no idea what you are now."],
  },
  // Do something else
  Sentinel: { pick: to("d"), told: ["You shielded D / Their card can't be looked at or moved."] },
  TheThing: { pick: to("b"), told: ["You tapped B"] },
  Curator: { pick: to("c"), told: ["You gave C an artifact / Only they will know what it does."] },
  Doppelganger: { told: ["You copied C / You became the Seer.", "You looked at B's card / It was the Werewolf."] },
};

describe("the morning report", () => {
  for (const { type, name, wake } of ROLE_DEFINITIONS) {
    it(`tells the ${name} what they started as, did and learned, and no more`, () => {
      const { pick, told } = MORNINGS[type];
      const n = night(
        [type, "Werewolf", "Seer", "Tanner"],
        { a: type === "Doppelganger" ? to("b") : (pick ?? {}), c: to("b") },
        { center: CENTER, copy: "c" }
      );
      const [first, ...rest] = n.lines("a");
      const start = type === "TheThing" ? "You started as The Thing" : `You started as the ${name}`;
      const idle = wake ? "You had nothing to pick last night." : "You slept all night.";
      expect(first).toBe(told.length ? start : `${start} / ${idle}`);
      expect(rest).toEqual(told);
    });
  }

  it("says nothing about being robbed, swapped, shielded, looked at or given an artifact", () => {
    const n = night(
      ["Villager", "Robber", "Troublemaker", "Seer", "Curator", "Revealer", "AlphaWolf", "Sentinel", "Witch", "VillageIdiot"],
      {
        b: to("a"), c: to("a", "d"), d: to("a"), e: to("a"), f: to("a"), g: to("a"), h: to("b"),
        i: { players: ["a"], centers: [0] }, j: { direction: "left" },
      }
    );
    expect(n.lines("a")).toEqual(["You started as the Villager / You slept all night."]);
    const shielded = night(["Villager", "Sentinel", "Seer"], { b: to("a"), c: to("a") });
    expect(shielded.lines("a")).toEqual(["You started as the Villager / You slept all night."]);
  });

  it("goes by the deal, so nobody hears about a Doppelganger", () => {
    const watcher = (role: RoleType, copied: RoleType) =>
      night([role, "Doppelganger", copied, "Villager"], {}, { copy: "c" }).told("a").join();
    expect(watcher("ApprenticeTanner", "Tanner")).toBe("You looked for the Tanner / C was dealt it.");
    expect(watcher("Leader", "Alien")).toBe("You looked for the aliens / C was dealt one.");
    expect(watcher("Groob", "Zerb")).toBe("You looked for Zerb / C was dealt it.");
    expect(watcher("Cow", "Alien")).toBe("You checked for aliens next to you / No neighbour was dealt an alien.");
    expect(watcher("Beholder", "Seer")).not.toContain("B");
  });

  it("doesn't tell the Leader which aliens they are", () => {
    const n = night(["Leader", "Groob", "Zerb", "Villager"]);
    expect(n.told("a")).toEqual(["You looked for the aliens / B and C were dealt one."]);
  });

  it("doesn't tell a robber that their new card secretly counts as something else", () => {
    const n = night(["Robber", "ParanormalInvestigator", "Werewolf"], { a: to("b"), b: to("c") });
    expect(n.counts("a")).toBe("Werewolf");
    expect(n.told("a")).toEqual(["You robbed B / Your card is now the Paranormal Investigator."]);
  });

  it("tells the village idiot about a shield only if it got in the way", () => {
    const deal: RoleType[] = ["VillageIdiot", "Sentinel", "Villager", "Seer"];
    const shield = (id: string) => night(deal, { a: { direction: "left" }, b: to(id) }).told("a").join();
    expect(shield("c")).toContain("Shielded cards stayed put");
    expect(shield("a")).not.toContain("hield");
  });
});
