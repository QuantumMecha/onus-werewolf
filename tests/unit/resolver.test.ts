import { describe, expect, it } from "vitest";
import type { RoleType } from "~/server/store/types";
import { night } from "../helpers/night";

const to = (...players: string[]) => ({ players });
const mid = (...centers: number[]) => ({ centers });

describe("night order", () => {
  it("robber takes a card before the troublemaker moves it on", () => {
    const n = night(["Robber", "Troublemaker", "Werewolf", "Villager"], { a: to("c"), b: to("a", "d") });
    // Robber gets the wolf and sees it, then the troublemaker gives it to d
    expect(n.saw("a")).toEqual(["a:Werewolf"]);
    expect(n.cards).toEqual(["Villager", "Troublemaker", "Robber", "Werewolf"]);
  });

  it("seer sees the card from before the robber stole it", () => {
    const n = night(["Robber", "Seer", "Werewolf"], { a: to("c"), b: to("c") });
    expect(n.saw("b")).toEqual(["c:Werewolf"]);
  });

  it("the full chain: robber, witch, troublemaker, idiot, drunk, insomniac", () => {
    const n = night(
      ["Robber", "Witch", "Troublemaker", "VillageIdiot", "Drunk", "Insomniac"],
      {
        a: to("f"), // Robber<->Insomniac: a=Insomniac f=Robber
        b: { players: ["f"], centers: [0] }, // f=Tanner, c0=Robber
        c: to("a", "e"), // a=Drunk e=Insomniac
        d: { direction: "left" }, // others shift a->b->c->e->f->a
        e: mid(1), // e gives its card (Troublemaker) for the Hunter
      },
      { center: ["Tanner", "Hunter", "Villager"] }
    );
    expect(n.cards).toEqual(["Tanner", "Drunk", "Witch", "VillageIdiot", "Hunter", "Insomniac"]);
    expect(n.center).toEqual(["Robber", "Troublemaker", "Villager"]);
    expect(n.saw("f")).toEqual(["f:Insomniac"]);
    expect(n.told("f")).toEqual(["You looked at your own card / It hasn't changed."]);
  });

  it("doesn't depend on seating", () => {
    const n = night(["Insomniac", "Drunk", "Troublemaker", "Robber"], {
      b: mid(0), c: to("a", "b"), d: to("a"),
    }, { center: ["Werewolf", "Villager", "Villager"] });
    // Robber takes Insomniac; troublemaker swaps a(Robber) and b(Drunk); drunk swaps Robber for the wolf
    expect(n.cards).toEqual(["Drunk", "Werewolf", "Troublemaker", "Insomniac"]);
    expect(n.saw("a")).toEqual(["a:Drunk"]);
  });
});

describe("werewolves", () => {
  it("aren't told their team again in the morning", () => {
    const n = night(["Werewolf", "AlphaWolf", "DreamWolf", "MysticWolf", "Villager"], { b: to("e"), d: to("e") });
    expect(n.told("a")).toEqual([]);
    expect(n.told("b")).toEqual(["You gave E the extra Werewolf card / Their old card is in the center now."]);
    expect(n.told("c")).toEqual([]);
    expect(n.told("d")).toEqual(["You looked at E's card / It was the Werewolf."]);
  });

  it("a lone wolf gets to see the center", () => {
    const lone = night(["Werewolf", "Villager", "Villager"], { a: mid(1) }, { center: ["Seer", "Tanner", "Mason"] });
    expect(lone.saw("a")).toEqual(["1:Tanner"]);
  });

  it("alpha gives out the extra werewolf, and looks at the center if alone", () => {
    const n = night(["AlphaWolf", "Villager", "Seer"], { a: to("c") });
    expect(n.cards).toEqual(["AlphaWolf", "Villager", "Werewolf"]);
    expect(n.center[3]).toBe("Seer");
    const both = night(["AlphaWolf", "Villager", "Seer"], { a: { players: ["c"], centers: [0] } });
    expect(both.cards).toEqual(["AlphaWolf", "Villager", "Werewolf"]);
    expect(both.saw("a")).toEqual(["0:Villager"]);
  });

  it("the squire sees the wolves' current cards", () => {
    const n = night(["Minion", "Werewolf", "Squire", "Robber"], { d: to("b") });
    expect(n.told("a")).toEqual([]);
    expect(n.saw("c")).toEqual(["b:Robber"]);
  });
});

describe("village lookers", () => {
  it("seer looks at a player or two center cards", () => {
    const center = ["Tanner", "Drunk", "Mason"] as const;
    expect(night(["Seer", "Werewolf", "Villager"], { a: to("b") }).saw("a")).toEqual(["b:Werewolf"]);
    expect(night(["Seer", "Werewolf", "Villager"], { a: mid(0, 2) }, { center: [...center] }).saw("a")).toEqual([
      "0:Tanner", "2:Mason",
    ]);
  });

  it("apprentice seer and psychic look at one center card", () => {
    const n = night(["ApprenticeSeer", "Psychic", "Villager"], { a: mid(0), b: mid(2) }, { center: ["Tanner", "Drunk", "Mason"] });
    expect(n.saw("a")).toEqual(["0:Tanner"]);
    expect(n.saw("b")).toEqual(["2:Mason"]);
  });

  it("P.I. stops at a werewolf and becomes one", () => {
    const n = night(["ParanormalInvestigator", "DreamWolf", "Seer"], { a: to("b", "c") });
    expect(n.saw("a")).toEqual(["b:DreamWolf"]);
    expect(n.counts("a")).toBe("Werewolf");
    expect(n.cards[0]).toBe("ParanormalInvestigator");
  });

  it("P.I. keeps looking after a villager, and can become the Tanner", () => {
    const n = night(["ParanormalInvestigator", "Villager", "Tanner"], { a: to("b", "c") });
    expect(n.saw("a")).toEqual(["b:Villager", "c:Tanner"]);
    expect(n.counts("a")).toBe("Tanner");
  });

  it("a converted P.I. card stays converted when it moves", () => {
    const n = night(["ParanormalInvestigator", "Werewolf", "Robber"], { a: to("b"), c: to("a") });
    expect(n.saw("c")).toEqual(["c:ParanormalInvestigator"]);
    expect(n.counts("c")).toBe("Werewolf");
    expect(n.counts("a")).toBe("Robber");
  });

  it("a P.I. whose card was already swapped still converts their own card, not the new one", () => {
    const n = night(["ParanormalInvestigator", "AlphaWolf", "Tanner"], { a: to("c"), b: to("a") });
    expect(n.cards[0]).toBe("Werewolf");
    expect(n.counts("a")).toBe("Werewolf");
    expect(n.centerCards[3]).toMatchObject({ role: "ParanormalInvestigator", as: "Tanner" });
  });

  it("beholder and apprentice tanner see who they should", () => {
    const n = night(["Mason", "Mason", "Beholder", "Seer", "ApprenticeTanner", "Tanner"]);
    expect(n.told("a")).toEqual([]);
    expect(n.saw("c")).toEqual(["d:Seer"]);
    expect(n.about("e")).toEqual(["f"]);
  });

  it("aura seer senses only what happened before her", () => {
    const n = night(["AuraSeer", "Seer", "Robber", "Drunk", "Insomniac", "Werewolf", "Villager"], {
      b: to("g"), c: to("g"), d: mid(0),
    });
    expect(n.about("a")).toEqual(["b", "c"]);
  });

  it("empath and mortician see their neighbours' cards at the end of the night", () => {
    const n = night(["Empath", "Villager", "Werewolf", "Troublemaker"], { d: to("b", "c") });
    expect(n.saw("a").sort()).toEqual(["b:Werewolf", "d:Troublemaker"]);
    const m = night(["Mortician", "Villager", "Werewolf", "Troublemaker"], { a: to("b"), d: to("b", "c") });
    expect(m.saw("a")).toEqual(["b:Werewolf"]);
  });

  it("the thing leaves a clue for the player it tapped", () => {
    const n = night(["TheThing", "Villager", "Werewolf"], { a: to("b") });
    expect(n.told("b")).toEqual(["Something tapped you in the night"]);
    expect(n.told("c")).toEqual([]);
  });
});

describe("village movers", () => {
  it("robber sees the new card, and skipping changes nothing", () => {
    expect(night(["Robber", "Seer", "Werewolf"], { a: to("b") }).cards).toEqual(["Seer", "Robber", "Werewolf"]);
    expect(night(["Robber", "Seer", "Werewolf"]).cards).toEqual(["Robber", "Seer", "Werewolf"]);
  });

  it("troublemaker and drunk aren't told what moved", () => {
    const n = night(["Troublemaker", "Drunk", "Werewolf"], { a: to("b", "c"), b: mid(0) }, { center: ["Tanner", "Villager", "Villager"] });
    expect(n.cards).toEqual(["Troublemaker", "Tanner", "Drunk"]);
    expect(n.center[0]).toBe("Werewolf");
    expect(n.saw("a")).toEqual([]);
    expect(n.saw("b")).toEqual([]);
    expect(JSON.stringify(n.reports.get("b"))).not.toContain("Tanner");
  });

  it("witch sees a center card and gives it away, or keeps it", () => {
    const center = ["Tanner", "Villager", "Villager"] as const;
    const n = night(["Witch", "Seer", "Werewolf"], { a: { players: ["b"], centers: [0] } }, { center: [...center] });
    expect(n.cards[1]).toBe("Tanner");
    expect(n.center[0]).toBe("Seer");
    expect(n.saw("a")).toEqual(["b:Tanner"]);
    const self = night(["Witch", "Seer", "Werewolf"], { a: { players: ["a"], centers: [0] } }, { center: [...center] });
    expect(self.cards[0]).toBe("Tanner");
  });

  it("village idiot shifts everybody else, either way", () => {
    const deal = ["VillageIdiot", "Seer", "Werewolf", "Tanner"] as const;
    expect(night([...deal], { a: { direction: "left" } }).cards).toEqual(["VillageIdiot", "Tanner", "Seer", "Werewolf"]);
    expect(night([...deal], { a: { direction: "right" } }).cards).toEqual(["VillageIdiot", "Werewolf", "Tanner", "Seer"]);
  });

  it("rascal does nothing, swaps two or rotates three", () => {
    const deal = ["Rascal", "Seer", "Werewolf", "Tanner"] as const;
    const seq = (...v: number[]) => () => v.shift() ?? 0;
    expect(night([...deal], {}, { rng: seq(0) }).cards).toEqual([...deal]);
    expect(night([...deal], {}, { rng: seq(0.3) }).cards).toEqual(["Rascal", "Werewolf", "Seer", "Tanner"]);
    expect(night([...deal], {}, { rng: seq(0.9) }).cards).toEqual(["Rascal", "Tanner", "Seer", "Werewolf"]);
  });
});

describe("shields", () => {
  it("stop looking, moving and artifacts", () => {
    const n = night(
      ["Sentinel", "Villager", "Seer", "Robber", "Troublemaker", "Revealer", "Curator", "AlphaWolf"],
      { a: to("b"), c: to("b"), d: to("b"), e: to("b", "c"), f: to("b"), g: to("b"), h: to("b") }
    );
    expect(n.cards[1]).toBe("Villager");
    expect(n.cards).toEqual(["Sentinel", "Villager", "Seer", "Robber", "Troublemaker", "Revealer", "Curator", "AlphaWolf"]);
    expect(n.saw("c")).toEqual([]);
    expect(n.revealedPlaces.size).toBe(0);
    expect(n.artifacts.size).toBe(0);
    for (const id of "cdefgh") {
      expect(n.told(id)).toHaveLength(1);
      expect(n.told(id)[0]).toMatch(/^You tried to .* \/ B's card is shielded, so nothing happened\.$/);
    }
  });

  it("stop the owner too", () => {
    expect(night(["Sentinel", "Robber", "Seer"], { a: to("b"), b: to("c") }).cards).toEqual(["Sentinel", "Robber", "Seer"]);
    expect(night(["Sentinel", "Drunk", "Seer"], { a: to("b"), b: mid(0) }).cards).toEqual(["Sentinel", "Drunk", "Seer"]);
    expect(night(["Sentinel", "Insomniac", "Seer"], { a: to("b") }).saw("b")).toEqual([]);
  });

  it("make the village idiot skip over that seat", () => {
    const n = night(["VillageIdiot", "Seer", "Sentinel", "Tanner"], { a: { direction: "left" }, c: to("b") });
    expect(n.cards).toEqual(["VillageIdiot", "Seer", "Tanner", "Sentinel"]);
  });

  it("don't stop the witch from looking at the center", () => {
    const n = night(["Sentinel", "Witch", "Seer"], { a: to("c"), b: { players: ["c"], centers: [0] } }, { center: ["Tanner", "Villager", "Villager"] });
    expect(n.saw("b")).toEqual(["0:Tanner"]);
    expect(n.cards[2]).toBe("Seer");
  });

  it("two shields can be out at once", () => {
    const n = night(["Doppelganger", "Sentinel", "Villager", "Seer"], { a: to("c"), b: to("d") }, { copy: "b" });
    expect([...n.shieldedPlaces].sort()).toEqual(["c", "d"]);
  });
});

describe("face-up cards and artifacts", () => {
  it("revealer hides werewolves and tanners again", () => {
    expect([...night(["Revealer", "Seer", "Werewolf"], { a: to("b") }).revealedPlaces]).toEqual(["b"]);
    const wolf = night(["Revealer", "Seer", "Werewolf"], { a: to("c") });
    expect(wolf.revealedPlaces.size).toBe(0);
    expect(wolf.saw("a")).toEqual(["c:Werewolf"]);
  });

  it("exposer turns over up to three center cards", () => {
    expect([...night(["Exposer", "Seer", "Werewolf"], { a: mid(0, 1, 2) }).revealedCenterIndices]).toEqual([0, 1, 2]);
  });

  it("curator gives something, and never says what", () => {
    const n = night(["Curator", "Seer", "Werewolf"], { a: to("b") }, { artifactPool: ["ClawOfWerewolf"] });
    expect(n.artifacts.get("b")).toBe("ClawOfWerewolf");
    expect(JSON.stringify(n.reports.get("a"))).not.toContain("Claw");
    expect(n.lines("b").join()).not.toContain("artifact");
  });
});

describe("aliens", () => {
  it("groob and zerb learn who their rival is", () => {
    const n = night(["Alien", "Alien", "SyntheticAlien", "Groob", "Zerb", "Villager"]);
    expect(n.told("d")).toEqual(["You looked for Zerb / E was dealt it."]);
    expect(n.told("e")).toEqual(["You looked for Groob / D was dealt it."]);
  });

  it("a lone alien sees a center card", () => {
    expect(night(["Alien", "Villager", "Villager"], { a: mid(0) }).saw("a")).toEqual(["0:Villager"]);
  });

  it("oracle, cow and leader learn about aliens but not which kind", () => {
    const n = night(["Oracle", "Cow", "SyntheticAlien", "Leader", "Alien"], { a: to("c") });
    expect(n.told("a")).toEqual(["You asked if C was dealt an alien / The answer is yes."]);
    expect(n.told("b")).toEqual(["You checked for aliens next to you / At least one neighbour was dealt an alien."]);
    expect(n.about("d")).toEqual(["c", "e"]);
    for (const id of "abd") expect(JSON.stringify(n.reports.get(id))).not.toContain("Synthetic");
    expect(night(["Cow", "Villager", "Alien", "Villager"]).told("a")).toEqual(["You checked for aliens next to you / No neighbour was dealt an alien."]);
  });

  it("body snatcher makes both cards aliens, wherever they end up", () => {
    const n = night(["BodySnatcher", "Seer", "Robber", "Werewolf"], { a: to("b"), c: to("a") });
    expect(n.saw("a")).toEqual(["a:Seer"]);
    expect(n.counts("c")).toBe("Alien");
    expect(n.counts("b")).toBe("BodySnatcher");
    expect(n.counts("a")).toBe("Robber");
  });

  it("the other aliens don't hear about the body snatcher's pick", () => {
    const n = night(["BodySnatcher", "Alien", "Seer", "Robber"], { a: to("c"), d: to("b") });
    expect(n.told("a")[0]).toMatch(/^You snatched C.s card/);
    expect(n.told("b")).toEqual([]);
  });
});

describe("doppelganger", () => {
  it("acts straight away as the copied robber, before the real one", () => {
    const n = night(["Doppelganger", "Robber", "Werewolf", "Seer"], { a: to("c"), b: to("c") }, { copy: "b" });
    // Copy robs the wolf, then the robber robs c, who now holds the Doppelganger card
    expect(n.cards).toEqual(["Werewolf", "Doppelganger", "Robber", "Seer"]);
    expect(n.counts("b")).toBe("Robber");
    expect(n.saw("a")).toEqual(["b:Robber", "a:Werewolf"]);
  });

  it("joins the werewolves, who never hear about it", () => {
    const n = night(["Doppelganger", "Werewolf", "Villager"], { b: mid(0) }, { copy: "b" });
    expect(n.about("b")).toEqual([]);
    expect(n.about("a")).toEqual(["b"]);
    expect(n.saw("b")).toEqual(["0:Villager"]);
    expect(n.counts("a")).toBe("Werewolf");
  });

  it("joins masons, and neither they nor the minion hear about it", () => {
    expect(night(["Doppelganger", "Mason", "Villager"], {}, { copy: "b" }).about("b")).toEqual([]);
    expect(night(["Doppelganger", "DreamWolf", "Minion"], {}, { copy: "b" }).about("c")).toEqual([]);
  });

  it("copied insomniac checks after everything has moved", () => {
    const n = night(["Doppelganger", "Insomniac", "Troublemaker", "Werewolf"], { c: to("a", "d") }, { copy: "b" });
    expect(n.saw("a")).toEqual(["b:Insomniac", "a:Werewolf"]);
  });

  it("copied alpha and real alpha both use the extra card", () => {
    const n = night(["Doppelganger", "AlphaWolf", "Seer", "Tanner"], { a: to("c"), b: to("d") }, { copy: "b" });
    expect(n.cards).toEqual(["Doppelganger", "AlphaWolf", "Werewolf", "Seer"]);
    expect(n.center[3]).toBe("Tanner");
  });

  it("copied P.I. can turn too", () => {
    const n = night(["Doppelganger", "ParanormalInvestigator", "Werewolf"], { a: to("c") }, { copy: "b" });
    expect(n.counts("a")).toBe("Werewolf");
  });

  it("whoever ends up with the card is what the doppelganger copied", () => {
    const n = night(["Doppelganger", "Tanner", "Robber"], { c: to("a") }, { copy: "b" });
    expect(n.counts("c")).toBe("Tanner");
    expect(n.lines("c").join()).not.toContain("Tanner");
  });
});

describe("the public log", () => {
  it("covers every actor in order, with moves", () => {
    const n = night(["Robber", "Seer", "Werewolf"], { a: to("c"), b: to("c") });
    expect(n.nightLog.map((e) => e.actorId)).toEqual(["c", "b", "a"]);
    expect(n.nightLog[2]!.moves).toHaveLength(2);
    expect(n.nightLog[2]!.text).toBe("A robbed C and got the Werewolf");
  });

  it("gives sleepers something to read", () => {
    expect(night(["Villager", "Seer", "DreamWolf"]).lines("a")).toEqual(["You started as the Villager / You slept all night."]);
  });
});

describe("two cards each", () => {
  const four = { center: ["Tanner", "Drunk", "Mason", "Hunter"] as RoleType[] };

  it("both of your cards act, in the usual night order", () => {
    const n = night([["Seer", "Robber"], ["Werewolf", "Villager"], ["Prince", "Troublemaker"]], {
      a: to("b"), "a#1": to("b"), "c#1": to("a#1", "b#1"),
    });
    expect(n.cards).toEqual(["Seer", "Villager", "Robber", "Werewolf", "Prince", "Troublemaker"]);
    expect(n.lines("a")).toEqual([
      "You started as the Seer and the Robber",
      "You looked at B's left card / It was the Werewolf.",
      "You robbed B's left card / Your right card is now the Werewolf.",
    ]);
    expect(n.told("c")).toEqual(["You swapped A's right card and B's right card"]);
    expect(n.lines("b")).toEqual(["You started as the Werewolf and the Villager / You had nothing to pick last night."]);
  });

  it("the robber, drunk, insomniac and snatcher use the spot they were dealt to", () => {
    const n = night([["Insomniac", "Drunk"], ["Villager", "BodySnatcher"], ["Seer", "Prince"]], {
      "a#1": mid(3), "b#1": to("c#1"),
    }, four);
    expect(n.cards).toEqual(["Insomniac", "Hunter", "Villager", "Prince", "Seer", "BodySnatcher"]);
    expect(n.told("a")).toEqual([
      "You swapped your right card with center card 4 / You have no idea what it is now.",
      "You looked at your left card / It hasn't changed.",
    ]);
    expect(n.counts("b#1")).toBe("Alien");
    expect(n.counts("c#1")).toBe("BodySnatcher");
    expect(n.counts("b")).toBe("Villager");
  });

  it("the witch can put a center card on either of her own", () => {
    const n = night([["Seer", "Witch"], ["Werewolf", "Villager"], ["Prince", "Mason"]], { "a#1": { players: ["a"], centers: [0] } }, four);
    expect(n.cards.slice(0, 2)).toEqual(["Tanner", "Witch"]);
    expect(n.told("a")).toContain("You swapped center card 1 with your left card / Your left card is now the Tanner.");
  });

  it("a shield covers one card, and an artifact only needs one free card", () => {
    const n = night([["Sentinel", "Curator"], ["Werewolf", "Villager"], ["Seer", "Robber"]], {
      a: to("b"), "a#1": to("b"), c: to("b"), "c#1": to("b#1"),
    });
    expect([...n.shieldedPlaces]).toEqual(["b"]);
    expect(n.artifacts.has("b")).toBe(true);
    expect(n.told("a")[0]).toBe("You shielded B's left card / It can't be looked at or moved.");
    expect(n.told("c")).toEqual([
      "You tried to look at B's left card / B's left card is shielded, so nothing happened.",
      "You robbed B's right card / Your right card is now the Villager.",
    ]);
  });

  it("the village idiot moves left cards and right cards on their own", () => {
    const n = night([["VillageIdiot", "Prince"], ["Seer", "Hunter"], ["Robber", "Mason"], ["Drunk", "Tanner"]], {
      a: { direction: "left" }, d: mid(0),
    });
    expect(n.moves("a").filter((m) => m.includes("#")).sort()).toEqual(["b#1>c#1", "c#1>d#1", "d#1>b#1"]);
    expect(n.cards).toEqual(["VillageIdiot", "Prince", "Drunk", "Tanner", "Seer", "Hunter", "Villager", "Mason"]);
  });

  it("finds players by either card, and leaves out your own", () => {
    const n = night([["Beholder", "Seer"], ["Villager", "ApprenticeSeer"], ["Squire", "Werewolf"], ["DreamWolf", "MysticWolf"]]);
    expect(n.told("a")[1]).toBe("You looked for the Seers / B was dealt one.");
    expect(n.told("a")[2]).toBe("You looked at B's right card / It was the Apprentice Seer.");
    expect(n.told("c")).toEqual([
      "You looked at D's left card / It was the Dream Wolf.",
      "You looked at D's right card / It was the Mystic Wolf.",
    ]);
    expect(night([["ApprenticeTanner", "Tanner"], ["Seer", "Villager"], ["Prince", "Werewolf"]]).told("a")).toEqual([
      "You looked for the Tanner / Nobody else was dealt it.",
    ]);
  });

  it("the alpha wolf's extra card is the fifth in the center", () => {
    const n = night([["AlphaWolf", "Villager"], ["Seer", "Villager"], ["Prince", "Mason"]], { a: to("b") }, four);
    expect(n.cards[2]).toBe("Werewolf");
    expect(n.center).toEqual(["Tanner", "Drunk", "Mason", "Hunter", "Seer"]);
    expect(n.told("a")).toEqual(["You swapped B's left card for the extra Werewolf card / The old card is in the center now."]);
  });

  it("a doppelganger's copy and P.I. change only their own card", () => {
    const n = night([["Villager", "Doppelganger"], ["ParanormalInvestigator", "Seer"], ["Werewolf", "Prince"]], {
      "a#1": to("c"), b: to("c#1"),
    }, { copy: "b" });
    expect(n.told("a")).toEqual([
      "You copied B's left card / You became the Paranormal Investigator.",
      "You looked at C's left card / It was the Werewolf.",
      "You became a Werewolf / So you stopped investigating.",
    ]);
    expect(n.counts("a")).toBe("Villager");
    expect(n.counts("a#1")).toBe("Werewolf");
    expect(n.counts("b")).toBe("ParanormalInvestigator");
  });

  it("says it nicely when both cards are the same, or both slept", () => {
    const n = night([["Villager", "Villager"], ["Hunter", "Prince"], ["Seer", "Werewolf"]]);
    expect(n.lines("a")).toEqual(["You started as the Villager, twice / You slept all night."]);
    expect(n.lines("b")).toEqual(["You started as the Hunter and the Prince / You slept all night."]);
  });
});
