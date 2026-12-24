import { describe, expect, it } from "vitest";
import * as store from "~/server/store/gameStore";
import type { GameRoom, RoleType } from "~/server/store/types";

/** A room with players a, b, c… The host is a. */
function lobby(count: number): GameRoom {
  const ids = "abcdefghijkl".slice(0, count).split("");
  const room = store.createRoom("a", "A", "sock-a");
  for (const id of ids.slice(1)) store.joinRoom(room.code, id, id.toUpperCase(), `sock-${id}`);
  return room;
}

function dealt(...roles: RoleType[]): GameRoom {
  const room = lobby(roles.length - 3);
  room.selectedRoles = roles;
  store.deal(room, roles);
  return room;
}

const pass = { players: [], centers: [] };
const errorOf = (r: store.Outcome) => (r.ok ? null : r.error);

describe("lobby", () => {
  it("joins, rejoins and renames duplicates", () => {
    const room = lobby(2);
    store.joinRoom(room.code.toLowerCase(), "x", "b", "s");
    expect([...room.players.values()].map((p) => p.name)).toEqual(["A", "B", "b 2"]);
    store.joinRoom(room.code, "b", "whatever", "new-sock");
    expect(room.players.size).toBe(3);
    expect(room.players.get("b")!.socketId).toBe("new-sock");
  });

  it("turns away strangers from a full, running or missing game", () => {
    const full = lobby(12);
    expect(store.joinRoom(full.code, "z", "Z", "s")).toMatchObject({ ok: false });
    const running = dealt("Werewolf", "Seer", "Villager", "Drunk", "Robber", "Tanner");
    expect(store.joinRoom(running.code, "z", "Z", "s")).toMatchObject({ ok: false });
    expect(store.joinRoom("NOPE1", "z", "Z", "s")).toMatchObject({ ok: false });
  });

  it("only the host kicks, picks roles and starts", () => {
    const room = lobby(3);
    expect(store.kickPlayer(room, "b", "c").ok).toBe(false);
    expect(store.setSelectedRoles(room, "b", []).ok).toBe(false);
    expect(store.startGame(room, "b").ok).toBe(false);
    expect(store.kickPlayer(room, "a", "a").ok).toBe(false);
    expect(store.kickPlayer(room, "a", "c").ok).toBe(true);
    expect(store.setSelectedRoles(room, "a", ["Nope"]).ok).toBe(false);
  });

  it("won't start a broken deck, or with somebody offline", () => {
    const room = lobby(3);
    expect(errorOf(store.startGame(room, "a"))).toBe("Add 6 more cards");
    room.selectedRoles = ["Werewolf", "Seer", "Villager", "Drunk", "Robber", "Tanner"];
    room.players.get("b")!.isConnected = false;
    expect(errorOf(store.startGame(room, "a"))).toContain("offline");
    room.players.get("b")!.isConnected = true;
    expect(store.startGame(room, "a").ok).toBe(true);
    expect(room.phase).toBe("night-action");
  });

  it("hands the host's seat over when they leave", () => {
    const room = lobby(3);
    store.leaveRoom(room, "a");
    expect(room.hostId).toBe("b");
    store.leaveRoom(room, "b");
    store.leaveRoom(room, "c");
    expect(store.getRoom(room.code)).toBeUndefined();
  });
});

describe("the night", () => {
  it("waits for everybody, then resolves at once", () => {
    const room = dealt("Robber", "Werewolf", "Villager", "Drunk", "Seer", "Tanner");
    expect(store.submitNightAction(room, "a", { players: ["b"], centers: [] }).ok).toBe(true);
    expect(room.playerCards.get("a")!.role).toBe("Robber");
    expect(store.privateState(room, "a").report).toBeNull();
    store.submitNightAction(room, "b", pass);
    expect(room.phase).toBe("night-action");
    store.submitNightAction(room, "c", pass);
    expect(room.phase).toBe("night-result");
    expect(room.playerCards.get("a")!.role).toBe("Werewolf");
    expect(store.privateState(room, "a").report![1]!.title).toBe("You robbed B");
  });

  it("refuses changes of mind and cheating", () => {
    const room = dealt("Robber", "Werewolf", "Villager", "Drunk", "Seer", "Tanner");
    expect(store.submitNightAction(room, "a", { players: ["a"], centers: [] }).ok).toBe(false);
    store.submitNightAction(room, "a", { players: ["b"], centers: [] });
    expect(errorOf(store.submitNightAction(room, "a", { players: ["c"], centers: [] }))).toContain("already");
  });

  it("doppelganger finds out who they are once, then acts", () => {
    const room = dealt("Doppelganger", "Seer", "Werewolf", "Villager", "Tanner", "Drunk");
    expect(store.submitNightAction(room, "a", pass).ok).toBe(false);
    expect(store.submitNightAction(room, "a", { players: ["b"], centers: [] }).ok).toBe(true);
    expect(store.privateState(room, "a")).toMatchObject({ hand: [{ copied: { place: "b", role: "Seer" } }], hasSubmitted: false });
    // The second pick is a Seer's, not another copy
    expect(store.submitNightAction(room, "a", { players: [], centers: [0, 1] }).ok).toBe(true);
    expect(room.copied!.from).toBe("b");
    expect(store.privateState(room, "a").hasSubmitted).toBe(true);
    expect(store.privateState(room, "b").hand[0]!.copied).toBeNull();
  });

  it("werewolves and aliens know their team before anybody picks", () => {
    const team = (room: GameRoom) => [...room.players.keys()].map((id) => store.privateState(room, id).hand[0]!.teammates);
    expect(team(dealt("Werewolf", "AlphaWolf", "DreamWolf", "MysticWolf", "Seer", "Tanner", "Drunk", "Hunter"))).toEqual([
      ["b", "c", "d"], ["a", "c", "d"], null, ["a", "b", "c"], null,
    ]);
    expect(team(dealt("Alien", "SyntheticAlien", "BodySnatcher", "Groob", "Minion", "Seer", "Tanner", "Drunk"))).toEqual([
      ["b", "c", "d"], ["a", "c", "d"], ["a", "b", "d"], ["a", "b", "c"], [],
    ]);
    expect(team(dealt("Mason", "Mason", "Minion", "Squire", "Werewolf", "Seer", "Tanner", "Drunk"))).toEqual([
      ["b"], ["a"], ["e"], ["e"], [],
    ]);
    // A werewolf in the center is nobody's teammate
    expect(team(dealt("Werewolf", "Seer", "Villager", "Werewolf", "Drunk", "Hunter"))[0]).toEqual([]);
  });

  it("the team is the one that was dealt, whatever moves in the night", () => {
    const room = dealt("Werewolf", "Werewolf", "Robber", "Troublemaker", "Seer", "Tanner", "Drunk");
    store.submitNightAction(room, "c", { players: ["a"], centers: [] });
    store.submitNightAction(room, "d", { players: ["b", "c"], centers: [] });
    store.submitNightAction(room, "a", pass);
    store.submitNightAction(room, "b", pass);
    expect(room.phase).toBe("night-result");
    expect(store.privateState(room, "a").hand[0]!.teammates).toEqual(["b"]);
    expect(store.privateState(room, "a").report!.map((e) => e.title)).toEqual(["You started as the Werewolf"]);
  });

  it("a doppelganger who copies a werewolf learns the team, and the wolf doesn't until morning", () => {
    const room = dealt("Doppelganger", "Werewolf", "Seer", "Villager", "Tanner", "Drunk");
    expect(store.privateState(room, "a").hand[0]!.teammates).toBeNull();
    store.submitNightAction(room, "a", { players: ["b"], centers: [] });
    expect(store.privateState(room, "a").hand[0]!.teammates).toEqual(["b"]);
    expect(store.privateState(room, "b").hand[0]!.teammates).toEqual([]);
  });

  it("the host can go on without players who dropped out", () => {
    const room = dealt("Werewolf", "Drunk", "Doppelganger", "AlphaWolf", "Seer", "Tanner");
    store.submitNightAction(room, "a", pass);
    expect(store.continueNight(room, "a").ok).toBe(false);
    room.players.get("b")!.isConnected = false;
    room.players.get("c")!.isConnected = false;
    expect(store.serializeRoom(room).nightStalled).toBe(true);
    expect(store.continueNight(room, "b").ok).toBe(false);
    expect(store.continueNight(room, "a").ok).toBe(true);
    expect(room.phase).toBe("night-result");
  });
});

describe("two cards each", () => {
  /** Three players with two cards each, and four in the center. */
  function dealtTwo(...roles: RoleType[]): GameRoom {
    const room = lobby(3);
    store.setCardsEach(room, "a", 2);
    room.selectedRoles = roles;
    store.deal(room, roles);
    return room;
  }
  const CENTER: RoleType[] = ["Hunter", "Mason", "Mason", "Tanner"];

  it("only the host sets it, before the game, to one or two", () => {
    const room = lobby(3);
    expect(store.setCardsEach(room, "b", 2).ok).toBe(false);
    expect(store.setCardsEach(room, "a", 3).ok).toBe(false);
    expect(store.setCardsEach(room, "a", "2").ok).toBe(false);
    expect(store.serializeRoom(room)).toMatchObject({ cardsEach: 1, centerCount: 3 });
    expect(store.setCardsEach(room, "a", 2).ok).toBe(true);
    expect(store.serializeRoom(room)).toMatchObject({ cardsEach: 2, centerCount: 4 });
    expect(errorOf(store.startGame(room, "a"))).toBe("Add 10 more cards");
    room.selectedRoles = ["Werewolf", "Seer", "Villager", "Drunk", "Robber", "Troublemaker", ...CENTER];
    expect(store.startGame(room, "a").ok).toBe(true);
    expect(store.setCardsEach(room, "a", 1).ok).toBe(false);
    expect(room.dealtCards.size).toBe(6);
    expect(room.dealtCenter).toHaveLength(4);
    // It stays on for the next game
    store.resetGame(room, "a");
    expect(room.cardsEach).toBe(2);
  });

  it("brings the Alpha Wolf's extra card on top of the four", () => {
    const room = dealtTwo("AlphaWolf", "Seer", "Villager", "Drunk", "Robber", "Troublemaker", ...CENTER);
    expect(room.dealtCenter.map((c) => c.role)).toEqual([...CENTER, "Werewolf"]);
  });

  it("plays the left card first, then the right", () => {
    const room = dealtTwo("Seer", "Robber", "Werewolf", "Villager", "Villager", "Prince", ...CENTER);
    expect(store.privateState(room, "a")).toMatchObject({
      turn: 0,
      hand: [{ place: "a", role: "Seer", done: false }, { place: "a#1", role: "Robber", done: false }],
    });
    expect(store.submitNightAction(room, "a", { players: ["b"], centers: [] }, 0).ok).toBe(true);
    expect(store.privateState(room, "a")).toMatchObject({ turn: 1, hasSubmitted: false, hand: [{ done: true }, { done: false }] });
    // A late copy of the first tap changes nothing
    expect(store.submitNightAction(room, "a", { players: ["c"], centers: [] }, 0).ok).toBe(true);
    expect(room.nightActions.has("a#1")).toBe(false);
    expect(store.submitNightAction(room, "a", { players: ["b"], centers: [] }, 1).ok).toBe(true);
    expect(store.privateState(room, "a").hasSubmitted).toBe(true);
    for (const id of "bbcc") {
      expect(room.phase).toBe("night-action");
      store.submitNightAction(room, id, pass);
    }
    expect(room.phase).toBe("night-result");
    expect(room.playerCards.get("a#1")!.role).toBe("Werewolf");
  });

  it("a doppelganger on the right copies, acts and is done", () => {
    const room = dealtTwo("Villager", "Doppelganger", "Seer", "Werewolf", "Villager", "Prince", ...CENTER);
    store.submitNightAction(room, "a", pass, 0);
    expect(store.submitNightAction(room, "a", { players: ["b"], centers: [] }, 1).ok).toBe(true);
    const { hand, turn } = store.privateState(room, "a");
    expect(turn).toBe(2);
    expect(hand[1]).toMatchObject({ copied: { place: "b", role: "Seer" }, done: false });
    expect(store.submitNightAction(room, "a", { players: [], centers: [0, 3] }, 2).ok).toBe(true);
    expect(store.privateState(room, "a").hasSubmitted).toBe(true);
  });

  it("counts teammates by player, and never yourself", () => {
    const room = dealtTwo("Werewolf", "MysticWolf", "DreamWolf", "Werewolf", "Minion", "Prince", ...CENTER);
    const teams = (id: string) => store.privateState(room, id).hand.map((c) => c.teammates);
    expect(teams("a")).toEqual([["b"], ["b"]]);
    expect(teams("b")).toEqual([null, ["a"]]);
    expect(teams("c")).toEqual([["a", "b"], null]);
  });

  it("the host can go on without somebody who played only one of theirs", () => {
    const room = dealtTwo("Drunk", "Doppelganger", "Werewolf", "Villager", "Villager", "Prince", ...CENTER);
    room.players.get("a")!.isConnected = false;
    store.submitNightAction(room, "a", { players: [], centers: [0] });
    for (const id of "bbc") store.submitNightAction(room, id, pass);
    expect(store.isNightStalled(room)).toBe(false);
    store.submitNightAction(room, "c", pass);
    expect(store.isNightStalled(room)).toBe(true);
    room.players.get("b")!.isConnected = true;
    expect(store.continueNight(room, "a").ok).toBe(true);
    expect(room.phase).toBe("night-result");
  });
});

describe("secrets", () => {
  it("nobody can tell who is still choosing", () => {
    const room = dealt("Doppelganger", "Seer", "Werewolf", "Villager", "Tanner", "Drunk");
    const seen = () => ({ ...store.serializeRoom(room), now: 0 });
    const before = seen();
    store.submitNightAction(room, "b", pass);
    expect(seen()).toEqual(before);
    store.submitNightAction(room, "a", { players: ["b"], centers: [] });
    expect(seen()).toEqual(before);
  });

  it("nothing private is in the public state before the end", () => {
    const room = dealt("Robber", "Werewolf", "Revealer", "Tanner", "Drunk", "Hunter");
    const check = () => {
      const { selectedRoles: _, ...rest } = store.serializeRoom(room);
      return JSON.stringify(rest);
    };
    const noRoles = (s: string) =>
      ["Robber", "Werewolf", "Tanner", "Drunk", "Hunter"].forEach((r) => expect(s).not.toContain(r));
    noRoles(check());
    store.submitNightAction(room, "a", { players: ["b"], centers: [] });
    store.submitNightAction(room, "b", pass);
    store.submitNightAction(room, "c", { players: ["b"], centers: [] });
    noRoles(check());
    store.startDay(room, "a");
    // The revealed card is public now, and it's all that is
    expect(store.serializeRoom(room).revealedPlaces).toEqual([{ place: "b", role: "Robber" }]);
    store.startVote(room);
    store.submitVote(room, "a", "b");
    expect(check()).not.toContain("Werewolf");
    expect(store.serializeRoom(room).votesSubmittedCount).toBe(1);
    expect(store.serializeRoom(room).result).toBeNull();
  });
});

describe("vote and after", () => {
  function voting() {
    const room = dealt("Werewolf", "Seer", "Villager", "Tanner", "Drunk", "Hunter");
    for (const id of "abc") store.submitNightAction(room, id, pass);
    store.startDay(room, "a");
    store.startVote(room);
    return room;
  }

  it("one real vote each, never for yourself", () => {
    const room = voting();
    expect(store.submitVote(room, "a", "a").ok).toBe(false);
    expect(store.submitVote(room, "a", "nobody").ok).toBe(false);
    expect(store.submitVote(room, "a", null).ok).toBe(false);
    expect(store.submitVote(room, "a", "b").ok).toBe(true);
    expect(store.submitVote(room, "a", "c").ok).toBe(false);
  });

  it("finishes when everybody voted, and shows everything", () => {
    const room = voting();
    store.submitVote(room, "a", "b");
    store.submitVote(room, "b", "a");
    store.submitVote(room, "c", "a");
    const { phase, result } = store.serializeRoom(room);
    expect(phase).toBe("result");
    expect(result).toMatchObject({ headline: "Village wins", eliminated: [{ playerId: "a", cause: "vote" }] });
    expect(result!.votes).toHaveLength(3);
    expect(result!.finalPlayers).toHaveLength(3);
  });

  it("finishes without the players who ran out of time", () => {
    const room = voting();
    store.submitVote(room, "a", "b");
    store.finishVote(room);
    expect(room.phase).toBe("result");
    expect(room.votes.get("b")).toBeNull();
  });

  it("starts clean the next time", () => {
    const room = voting();
    store.finishVote(room);
    expect(store.resetGame(room, "b").ok).toBe(false);
    store.resetGame(room, "a");
    expect(store.privateState(room, "a")).toEqual({
      hand: [], turn: 0, hasSubmitted: false, report: null, artifact: null, hasVoted: false,
    });
    expect(room.selectedRoles).toHaveLength(6);
    expect(store.startGame(room, "a").ok).toBe(true);
  });
});
