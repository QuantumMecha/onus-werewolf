import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Socket } from "socket.io-client";
import { connectAndWait, createTestClient, createTestServer, type TestServer } from "../helpers/testServer";
import type { PrivateState, SerializableGameRoom } from "~/server/store/types";
import { turnFor } from "~/server/game/actions";

let server: TestServer;
let people: Person[] = [];

/** One browser: remembers the latest of everything the server sent it. */
class Person {
  room: SerializableGameRoom | null = null;
  mine: PrivateState | null = null;
  errors: string[] = [];
  kicked = false;
  constructor(readonly id: string, readonly socket: Socket) {
    socket.on("room:state", (room: SerializableGameRoom, mine: PrivateState) => {
      this.room = room;
      this.mine = mine;
    });
    socket.on("room:error", (e: { message: string }) => this.errors.push(e.message));
    socket.on("room:join-failed", (e: { message: string }) => this.errors.push(e.message));
    socket.on("room:kicked", () => (this.kicked = true));
  }
}

async function person(id: string): Promise<Person> {
  const p = new Person(id, createTestClient(server.port));
  people.push(p);
  await connectAndWait(p.socket);
  return p;
}

const until = (check: () => unknown) => vi.waitFor(() => expect(check()).toBeTruthy(), { timeout: 3000, interval: 5 });

async function table(count = 3) {
  const all: Person[] = [];
  for (let i = 0; i < count; i++) all.push(await person(`p${i + 1}`));
  const host = all[0]!;
  host.socket.emit("room:create", { playerId: host.id, name: "P1" });
  await until(() => host.room);
  const code = host.room!.code;
  // One at a time, so everybody sits in the order of their number
  for (const p of all.slice(1)) {
    p.socket.emit("room:join", { playerId: p.id, name: p.id.toUpperCase(), roomCode: code });
    await until(() => p.room);
  }
  await until(() => all.every((p) => p.room?.players.length === count));
  return { all, host, code };
}

const DECK = ["Werewolf", "Seer", "Villager", "Villager", "Hunter", "Tanner"];

async function startNight(count = 3) {
  const t = await table(count);
  t.host.socket.emit("room:set-roles", { roles: DECK });
  t.host.socket.emit("room:start-game");
  await until(() => t.all.every((p) => p.mine?.hand.length));
  return t;
}

async function toVote() {
  const t = await startNight();
  t.all.forEach((p) => p.socket.emit("game:night-action", { action: { players: [], centers: [] } }));
  await until(() => t.all.every((p) => p.mine?.report));
  t.host.socket.emit("game:start-day");
  await until(() => t.host.room!.phase === "day");
  t.host.socket.emit("game:end-discussion");
  await until(() => t.all.every((p) => p.room!.phase === "vote"));
  return t;
}

beforeEach(async () => {
  server = await createTestServer();
});
afterEach(() => {
  people.forEach((p) => p.socket.disconnect());
  people = [];
  server.close();
});

describe("a game over the wire", () => {
  it("plays from lobby to result and back", async () => {
    const { all, host } = await toVote();
    all.forEach((p, i) => p.socket.emit("game:vote", { targetId: all[(i + 1) % 3]!.id }));
    await until(() => all.every((p) => p.room!.result));
    expect(host.room!.result!.eliminated).toEqual([]);
    host.socket.emit("game:reset");
    await until(() => all.every((p) => p.room!.phase === "lobby" && p.mine!.hand.length === 0));
  });

  it("keeps everybody's role to themselves", async () => {
    const { all } = await startNight();
    for (const p of all) {
      const { selectedRoles: _, ...rest } = p.room!;
      for (const role of DECK) expect(JSON.stringify(rest)).not.toContain(role);
    }
  });

  it("tells you when a move isn't allowed, and carries on", async () => {
    const { all } = await startNight();
    const me = all[0]!;
    me.socket.emit("game:night-action", { action: { players: [me.id, me.id, "x"] } });
    const passive = turnFor(me.mine!.hand[0]!.role, me.mine!.hand[0]!.teammates, {
      playerId: me.id, seats: all.map((p) => p.id), centerCount: 3, cardsEach: 1,
    }).spec === null;
    await until(() => (passive ? me.mine!.hasSubmitted : me.errors.length));
    expect(me.room!.phase).toBe("night-action");
  });

  it("deals two cards each, and a double tap doesn't use up the second", async () => {
    const { all, host } = await table();
    host.socket.emit("game:set-cards", { cards: 2 });
    host.socket.emit("room:set-roles", {
      roles: ["Werewolf", "Villager", "Villager", "Villager", "Hunter", "Tanner", "Prince", "Cursed", "Bodyguard", "DreamWolf"],
    });
    host.socket.emit("room:start-game");
    await until(() => all.every((p) => p.mine?.hand.length === 2));
    expect(host.room!.centerCount).toBe(4);
    const pass = { players: [], centers: [] };
    host.socket.emit("game:night-action", { action: pass, turn: 0 });
    host.socket.emit("game:night-action", { action: pass, turn: 0 });
    await until(() => host.mine!.turn === 1);
    await new Promise((r) => setTimeout(r, 50));
    expect(host.mine).toMatchObject({ turn: 1, hasSubmitted: false });
    host.socket.emit("game:night-action", { action: pass, turn: 1 });
    await until(() => host.mine!.hasSubmitted);
    expect(host.errors).toEqual([]);
  });

  it("refuses a player id that could be mistaken for a card", async () => {
    const p = await person("x");
    p.socket.emit("room:create", { playerId: "x#1", name: "X" });
    await until(() => p.errors.length);
    expect(p.room).toBeNull();
  });

  it("ignores people who aren't the host", async () => {
    const { all } = await table();
    all[1]!.socket.emit("room:start-game");
    await until(() => all[1]!.errors.length);
    expect(all[1]!.room!.phase).toBe("lobby");
  });
});

describe("dropping out", () => {
  it("gives you your role and report back when you return", async () => {
    const { all, code } = await startNight();
    const role = all[1]!.mine!.hand[0]!.role;
    all[1]!.socket.disconnect();
    await until(() => all[0]!.room!.players[1]!.isConnected === false);
    const back = await person("p2");
    back.socket.emit("room:join", { playerId: "p2", name: "P2", roomCode: code });
    await until(() => back.mine);
    expect(back.mine!.hand[0]!.role).toBe(role);
    await until(() => all[0]!.room!.players[1]!.isConnected);
  });

  it("an old tab closing doesn't knock out the new one", async () => {
    const { all, code } = await table();
    const tab = await person("p2");
    tab.socket.emit("room:join", { playerId: "p2", name: "P2", roomCode: code });
    await until(() => tab.room);
    all[1]!.socket.disconnect();
    await new Promise((r) => setTimeout(r, 50));
    expect(all[0]!.room!.players[1]!.isConnected).toBe(true);
  });

  it("the night can go on without them", async () => {
    const { all, host } = await startNight();
    host.socket.emit("game:night-action", { action: { players: [], centers: [] } });
    all[1]!.socket.emit("game:night-action", { action: { players: [], centers: [] } });
    all[2]!.socket.disconnect();
    await until(() => host.room!.nightStalled);
    host.socket.emit("game:continue-night");
    await until(() => host.room!.phase === "night-result");
  });

  it("leaving or being kicked takes you off the table", async () => {
    const { all, host } = await table();
    all[2]!.socket.emit("room:leave");
    await until(() => host.room!.players.length === 2);
    host.socket.emit("room:kick", { targetPlayerId: "p2" });
    await until(() => all[1]!.kicked && host.room!.players.length === 1);
    all[1]!.socket.emit("room:start-game");
    await until(() => all[1]!.errors.length);
  });

  it("the host leaving passes the job on", async () => {
    const { all, host } = await table();
    host.socket.emit("room:leave");
    await until(() => all[1]!.room!.hostId === "p2");
  });

  it("a wrong code gets an answer", async () => {
    const p = await person("x");
    p.socket.emit("room:join", { playerId: "x", name: "X", roomCode: "ZZZZZ" });
    await until(() => p.errors.length);
  });
});
