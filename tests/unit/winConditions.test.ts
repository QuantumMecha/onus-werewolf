import { describe, expect, it } from "vitest";
import { countVotes, finalRoles, judge, rolesOf } from "~/server/game/winConditions";
import type { ArtifactType, RoleType } from "~/server/store/types";
import { LETTERS } from "../helpers/night";

/** `votes` is one letter per player: "bba" means a→b, b→b… and "-" is no vote. */
function game(roles: (RoleType | [RoleType, RoleType])[], votes: string, artifacts: Record<string, ArtifactType> = {}) {
  const seats = LETTERS.slice(0, roles.length);
  const input = {
    seats,
    playerCards: new Map(
      seats.flatMap((id, i) => [roles[i]!].flat().map((role, j) => [j ? `${id}#${j}` : id, { id: i * 2 + j, role }] as const))
    ),
    artifacts: new Map(Object.entries(artifacts)),
    votes: new Map(seats.map((id, i) => [id, votes[i] === "-" ? null : votes[i]!])),
  };
  const final = finalRoles(input);
  const dead = countVotes(input, final);
  const result = judge(input, dead, final);
  return {
    dead: dead.map((d) => d.playerId).join(""),
    winners: result.outcomes.filter((o) => o.won).map((o) => o.playerId).join(""),
    ...result,
  };
}

describe("counting votes", () => {
  it("most votes dies, ties all die, one vote each and nobody dies", () => {
    expect(game(["Werewolf", "Seer", "Villager"], "baa").dead).toBe("a");
    expect(game(["Werewolf", "Seer", "Villager", "Drunk"], "baab").dead).toBe("ab");
    expect(game(["Werewolf", "Seer", "Villager"], "bca").dead).toBe("");
    expect(game(["Werewolf", "Seer", "Villager"], "---").dead).toBe("");
  });

  it("hunter takes their pick along, and hunters chain", () => {
    expect(game(["Hunter", "Werewolf", "Villager"], "baa").dead).toBe("ab");
    const chain = game(["Hunter", "Villager", "Seer", "Villager"], "bdaa", { b: "BowOfHunter" });
    expect(chain.dead).toBe("abd");
  });

  it("votes on a prince don't count, so the next in line dies", () => {
    expect(game(["Prince", "Werewolf", "Villager"], "baa").dead).toBe("");
    expect(game(["Prince", "Werewolf", "Villager", "Seer", "Drunk"], "baaab").dead).toBe("b");
  });

  it("bodyguard protects their pick, even from a hunter", () => {
    expect(game(["Bodyguard", "Werewolf", "Villager", "Seer"], "baba").dead).toBe("a");
    expect(game(["Hunter", "Villager", "Bodyguard", "Seer"], "baba").dead).toBe("a");
  });

  it("artifacts can save you", () => {
    expect(game(["Werewolf", "Seer", "Villager"], "baa", { a: "Shield" }).dead).toBe("");
    expect(game(["Werewolf", "Seer", "Villager"], "baa", { a: "CloakOfPrince" }).dead).toBe("");
    expect(game(["Werewolf", "Seer", "Villager"], "-aa", { b: "SwordOfBodyguard" }).dead).toBe("");
  });

  it("top two die when wolves, aliens and villagers are all in play", () => {
    expect(game(["Werewolf", "Alien", "Seer", "Villager"], "baaa").dead).toBe("ab");
  });
});

describe("village and werewolves", () => {
  it("village wins with a dead wolf, even if others die too", () => {
    expect(game(["Werewolf", "Seer", "Villager"], "baa").winners).toBe("bc");
    expect(game(["Werewolf", "Seer", "Villager", "Drunk"], "baab").winners).toBe("bcd");
  });

  it("wolves and minion win when no wolf dies, even if the minion does", () => {
    const g = game(["Werewolf", "Minion", "Seer"], "bcb");
    expect(g.dead).toBe("b");
    expect(g.winners).toBe("ab");
    expect(g.headline).toBe("Werewolves win");
  });

  it("without wolves the village must kill nobody", () => {
    expect(game(["Seer", "Villager", "Drunk"], "bca").winners).toBe("abc");
    const g = game(["Seer", "Villager", "Drunk"], "baa");
    expect(g.winners).toBe("");
    expect(g.headline).toBe("Nobody wins");
  });

  it("without wolves the minion and squire need somebody else dead", () => {
    expect(game(["Minion", "Villager", "Drunk"], "bab").winners).toBe("a");
    expect(game(["Squire", "Villager", "Drunk"], "baa").winners).toBe("");
    expect(game(["Minion", "Villager", "Drunk"], "bca").winners).toBe("bc");
  });

  it("a wolf's vote turns the cursed, anybody else's doesn't", () => {
    const g = game(["Werewolf", "Cursed", "Seer"], "bab");
    expect(g.dead).toBe("b");
    expect(g.winners).toBe("c");
    expect(g.outcomes[1]!.role).toBe("Werewolf");
    expect(game(["Werewolf", "Cursed", "Seer"], "cab").outcomes[1]!.role).toBe("Cursed");
  });
});

describe("tanners", () => {
  it("a dead tanner wins and stops the wolves", () => {
    const g = game(["Werewolf", "Tanner", "Seer"], "bab");
    expect(g.winners).toBe("b");
    expect(g.headline).toBe("Tanner wins");
  });

  it("tanner and village both win if a wolf dies too", () => {
    const g = game(["Werewolf", "Tanner", "Seer", "Drunk"], "baba");
    expect(g.dead).toBe("ab");
    expect(g.winners).toBe("bcd");
  });

  it("apprentice wins with the tanner, or takes over", () => {
    expect(game(["Werewolf", "Tanner", "ApprenticeTanner"], "bab").winners).toBe("bc");
    expect(game(["Werewolf", "Villager", "ApprenticeTanner"], "ccb").winners).toContain("c");
  });
});

describe("aliens", () => {
  it("win by surviving, lose if one dies", () => {
    expect(game(["Alien", "Seer", "Villager"], "bcb").winners).toBe("a");
    expect(game(["Alien", "Seer", "Villager"], "baa").winners).toBe("bc");
  });

  it("a dead synthetic wins alone", () => {
    const g = game(["SyntheticAlien", "Alien", "Villager"], "baa");
    expect(g.winners).toBe("a");
    expect(game(["SyntheticAlien", "Alien", "Villager", "Seer"], "baba").winners).toBe("a");
  });

  it("groob and zerb hunt each other when both are here", () => {
    const g = game(["Groob", "Zerb", "Alien", "Villager"], "babb");
    expect(g.dead).toBe("b");
    expect(g.winners).toBe("ad");
    expect(game(["Groob", "Alien", "Villager"], "ccb").winners).toBe("ab");
  });

  it("leader needs both groob and zerb alive", () => {
    expect(game(["Groob", "Zerb", "Leader"], "cab").winners).toContain("c");
    expect(game(["Groob", "Zerb", "Leader", "Seer"], "bcbb").winners).not.toContain("c");
  });

  it("every alien voting for the leader wins it", () => {
    const g = game(["Alien", "Leader", "Villager", "Seer"], "baaa");
    expect(g.dead).toBe("a");
    expect(g.winners).toBe("a");
  });

  it("three-way: each side needs a rival dead and its own alive", () => {
    expect(game(["Werewolf", "Alien", "Seer", "Villager"], "baaa").winners).toBe("cd");
    expect(game(["Werewolf", "Alien", "Seer", "Villager"], "caaa").winners).toBe("b");
  });
});

describe("loners", () => {
  it("mortician wins with a dead neighbour, alongside the others", () => {
    expect(game(["Mortician", "Werewolf", "Seer", "Villager"], "babb").winners).toBe("acd");
    expect(game(["Mortician", "Villager", "Werewolf", "Villager"], "cacb").winners).toBe("bd");
  });

  it("blob wins if it and both neighbours live, as an extra winner", () => {
    expect(game(["Blob", "Villager", "Werewolf", "Villager"], "cacb").winners).toBe("abd");
    expect(game(["Blob", "Villager", "Werewolf", "Villager"], "bcbb").winners).toBe("c");
  });
});

describe("two cards each", () => {
  it("the most dangerous card decides who you are", () => {
    const main = (a: RoleType, b: RoleType) => {
      expect(rolesOf([b, a])[0]).toBe(rolesOf([a, b])[0]);
      return rolesOf([a, b])[0];
    };
    expect(main("Werewolf", "Alien")).toBe("Werewolf");
    expect(main("Alien", "Tanner")).toBe("Alien");
    expect(main("DreamWolf", "Prince")).toBe("DreamWolf");
    expect(main("SyntheticAlien", "Tanner")).toBe("SyntheticAlien");
    expect(main("Tanner", "Minion")).toBe("Tanner");
    expect(main("Minion", "Seer")).toBe("Minion");
    expect(main("Blob", "Villager")).toBe("Blob");
    expect(main("Leader", "Hunter")).toBe("Leader");
  });

  it("the other card stops counting next to a dangerous one", () => {
    // A Prince can't be voted out, but this one is a werewolf
    expect(game([["Prince", "Werewolf"], ["Seer", "Drunk"], ["Villager", "Robber"]], "baa").winners).toBe("bc");
    expect(game([["Werewolf", "Hunter"], "Seer", "Villager"], "baa").dead).toBe("a");
    expect(rolesOf(["Minion", "Tanner"])).toEqual(["Tanner"]);
  });

  it("both village cards count", () => {
    expect(game([["Seer", "Prince"], ["Werewolf", "Drunk"], "Villager"], "baa").dead).toBe("");
    expect(game([["Seer", "Hunter"], ["Drunk", "Werewolf"], "Villager"], "baa").dead).toBe("ab");
    expect(game([["Hunter", "Bodyguard"], "Werewolf", "Villager", "Seer"], "baba").dead).toBe("a");
  });

  it("a werewolf is found on either side", () => {
    expect(game([["Seer", "Robber"], ["Drunk", "Werewolf"], ["Villager", "Minion"]], "bab").winners).toBe("a");
    expect(game([["Seer", "Robber"], ["Drunk", "Werewolf"], ["Villager", "Minion"]], "caa").winners).toBe("bc");
  });

  it("a cursed on either side turns, unless something worse is next to it", () => {
    const g = game([["Werewolf", "Seer"], ["Villager", "Cursed"], ["Tanner", "Cursed"]], "bab");
    expect(g.outcomes.map((o) => o.role)).toEqual(["Werewolf", "Werewolf", "Tanner"]);
    expect(game([["Werewolf", "Seer"], "Villager", ["Tanner", "Cursed"]], "cab").outcomes[2]!.role).toBe("Tanner");
  });

  it("an artifact that makes you somebody replaces both cards", () => {
    const g = game([["Werewolf", "Tanner"], ["Seer", "Prince"], "Villager"], "baa", { a: "BrandOfVillager" });
    expect(g.outcomes[0]).toMatchObject({ role: "Villager", team: "village" });
  });
});

describe("artifacts change sides", () => {
  it("claw, brand and alien artifact", () => {
    expect(game(["Villager", "Seer", "Drunk"], "baa", { a: "ClawOfWerewolf" }).winners).toBe("bc");
    expect(game(["Werewolf", "Seer", "Drunk"], "baa", { a: "BrandOfVillager" }).winners).toBe("");
    expect(game(["Villager", "Seer", "Drunk"], "bcb", { a: "AlienArtifact" }).winners).toBe("a");
  });

  it("the traitor wins only if a teammate dies", () => {
    expect(game(["Werewolf", "Seer", "Villager"], "ccb", { b: "DaggerOfTraitor" }).winners).toBe("ab");
    expect(game(["Werewolf", "Seer", "Villager"], "baa", { b: "DaggerOfTraitor" }).winners).toBe("c");
  });
});
