import { describe, it, expect, beforeEach, afterEach } from "vitest";
import type { Socket } from "socket.io-client";
import {
  createTestServer,
  createTestClient,
  connectAndWait,
  waitForEvent,
  waitForPhase,
  type TestServer,
} from "../helpers/testServer";

let server: TestServer;
const clients: Socket[] = [];

beforeEach(async () => {
  server = await createTestServer();
});

afterEach(() => {
  for (const c of clients.splice(0)) {
    c.disconnect();
  }
  server.close();
});

function newClient() {
  const c = createTestClient(server.port);
  clients.push(c);
  return c;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

interface RoomState {
  code: string;
  phase: string;
  players: { id: string; name: string; isHost: boolean }[];
  selectedRoles: string[];
  winners?: { team: string }[];
  finalCards?: unknown[];
}

async function createRoom(hostSocket: Socket, playerId: string): Promise<{ code: string }> {
  const createdP = waitForEvent<{ code: string }>(hostSocket, "room:created");
  hostSocket.emit("room:create", { playerId, name: "Host" });
  return createdP;
}

async function joinRoom(socket: Socket, playerId: string, name: string, code: string): Promise<RoomState> {
  const stateP = waitForEvent<RoomState>(socket, "room:state");
  socket.emit("room:join", { playerId, name, roomCode: code });
  return stateP;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("room lifecycle", () => {
  it("host creates a room and receives room code", async () => {
    const host = newClient();
    await connectAndWait(host);
    const { code } = await createRoom(host, "host1");
    expect(code).toHaveLength(5);
  });

  it("second player joins and host sees updated player list", async () => {
    const host = newClient();
    const bob = newClient();
    await Promise.all([connectAndWait(host), connectAndWait(bob)]);

    const { code } = await createRoom(host, "host1");
    await waitForEvent<RoomState>(host, "room:state"); // drain state emitted by room:create

    const hostStateP = waitForEvent<RoomState>(host, "room:state");
    await joinRoom(bob, "bob1", "Bob", code);
    const hostState = await hostStateP;

    expect(hostState.players).toHaveLength(2);
    expect(hostState.players.some((p) => p.name === "Bob")).toBe(true);
  });

  it("stale room code returns error event", async () => {
    const c = newClient();
    await connectAndWait(c);
    const errP = waitForEvent<{ message: string }>(c, "room:error");
    c.emit("room:join", { playerId: "x", name: "X", roomCode: "XXXXX" });
    const err = await errP;
    expect(err.message).toMatch(/not found/i);
  });
});

describe("kick", () => {
  it("kicked player receives room:kicked event", async () => {
    const host = newClient();
    const target = newClient();
    await Promise.all([connectAndWait(host), connectAndWait(target)]);

    const { code } = await createRoom(host, "hostX");
    await joinRoom(target, "targetX", "Target", code);

    const kickedP = waitForEvent<unknown>(target, "room:kicked");
    host.emit("room:kick", { targetPlayerId: "targetX" });
    await kickedP;
  });
});

describe("full 3-player game", () => {
  it("runs from lobby to result", async () => {
    const [aSocket, bSocket, cSocket] = [newClient(), newClient(), newClient()];
    await Promise.all([
      connectAndWait(aSocket),
      connectAndWait(bSocket),
      connectAndWait(cSocket),
    ]);

    // 1. Host creates room
    const { code } = await createRoom(aSocket, "pA");

    // 2. All join
    await joinRoom(bSocket, "pB", "Bob", code);
    await joinRoom(cSocket, "pC", "Carol", code);

    // 3. Host sets roles: 3 players + 3 center = 6 roles
    const roles = ["Seer", "Werewolf", "Villager", "Tanner", "Robber", "Drunk"];
    // Drain room:state from set-roles before setting up any start-game listener
    const setRolesStateP = waitForEvent<RoomState>(aSocket, "room:state");
    aSocket.emit("room:set-roles", { roles });
    await setRolesStateP;

    const setTimerStateP = waitForEvent<RoomState>(aSocket, "room:state");
    aSocket.emit("game:set-timer", { minutes: 1 });
    await setTimerStateP;

    // 4. Start game — set up listeners AFTER draining previous states
    const roleAP = waitForEvent<{ role: string }>(aSocket, "game:your-role");
    const roleBP = waitForEvent<{ role: string }>(bSocket, "game:your-role");
    const roleCP = waitForEvent<{ role: string }>(cSocket, "game:your-role");
    const startStateP = waitForEvent<RoomState>(aSocket, "room:state");

    aSocket.emit("room:start-game", {});
    const [roleA, roleB, roleC, startState] = await Promise.all([roleAP, roleBP, roleCP, startStateP]);

    expect(startState.phase).toBe("night-action");
    expect(roleA.role).toBeDefined();
    expect(roleB.role).toBeDefined();
    expect(roleC.role).toBeDefined();

    // 5. All submit no-action
    const nightResultPs = [
      waitForEvent<unknown>(aSocket, "game:night-result"),
      waitForEvent<unknown>(bSocket, "game:night-result"),
      waitForEvent<unknown>(cSocket, "game:night-result"),
    ];

    aSocket.emit("game:night-action", { action: { type: "no-action" } });
    bSocket.emit("game:night-action", { action: { type: "no-action" } });
    cSocket.emit("game:night-action", { action: { type: "no-action" } });

    await Promise.all(nightResultPs);

    // 6. Host starts day
    const dayStateP = waitForEvent<RoomState>(aSocket, "room:state");
    aSocket.emit("game:start-day", {});
    const dayState = await dayStateP;
    expect(dayState.phase).toBe("day");

    // 7. Host ends discussion
    const voteStateP = waitForEvent<RoomState>(aSocket, "room:state");
    aSocket.emit("game:end-discussion", {});
    const voteState = await voteStateP;
    expect(voteState.phase).toBe("vote");

    // 8. All vote — use waitForPhase to skip intermediate "vote" state updates
    const resultStateP = waitForPhase(aSocket, "result", 8000);
    aSocket.emit("game:vote", { targetId: "pB" });
    bSocket.emit("game:vote", { targetId: "pC" });
    cSocket.emit("game:vote", { targetId: "pB" });
    const resultState = await resultStateP as unknown as RoomState;

    expect(resultState.phase).toBe("result");
    expect(resultState.winners).toBeDefined();
    expect(resultState.winners!.length).toBeGreaterThan(0);
  }, 15000);
});

describe("Doppelganger two-step flow", () => {
  it("receives private game:doppelganger-viewed after step 1", async () => {
    const [hostSocket, p2Socket] = [newClient(), newClient()];
    await Promise.all([connectAndWait(hostSocket), connectAndWait(p2Socket)]);

    const { code } = await createRoom(hostSocket, "pHost");
    await joinRoom(p2Socket, "p2", "P2", code);

    // Set Doppelganger + Villager + 3 center, drain the resulting state update
    const setRolesP = waitForEvent<unknown>(hostSocket, "room:state");
    hostSocket.emit("room:set-roles", {
      roles: ["Doppelganger", "Villager", "Werewolf", "Seer", "Robber"],
    });
    await setRolesP;

    // Start game, track who got Doppelganger
    const roleHostP = waitForEvent<{ role: string }>(hostSocket, "game:your-role");
    const roleP2P = waitForEvent<{ role: string }>(p2Socket, "game:your-role");
    hostSocket.emit("room:start-game", {});
    const [roleHost, roleP2] = await Promise.all([roleHostP, roleP2P]);

    // Doppelganger might be in center (random deal with 2 players + 3 center)
    const doppelgangerPlayerId =
      roleHost.role === "Doppelganger"
        ? "pHost"
        : roleP2.role === "Doppelganger"
        ? "p2"
        : null;

    if (!doppelgangerPlayerId) {
      // Doppelganger went to center — nothing to test for this run
      return;
    }

    const doppelgangerSocket = doppelgangerPlayerId === "pHost" ? hostSocket : p2Socket;
    const otherId = doppelgangerPlayerId === "pHost" ? "p2" : "pHost";

    // Step 1: view a player
    const viewedP = waitForEvent<{ role: string }>(doppelgangerSocket, "game:doppelganger-viewed");
    doppelgangerSocket.emit("game:night-action", {
      action: { type: "view-player", targetPlayerId: otherId },
    });
    const viewed = await viewedP;
    expect(viewed.role).toBeDefined();
  }, 10000);
});

describe("game:reset returns to lobby", () => {
  it("phase is lobby after reset", async () => {
    const [aSocket, bSocket] = [newClient(), newClient()];
    await Promise.all([connectAndWait(aSocket), connectAndWait(bSocket)]);

    const { code } = await createRoom(aSocket, "hostR");
    await joinRoom(bSocket, "pR2", "R2", code);

    const setRolesP = waitForEvent<unknown>(aSocket, "room:state");
    aSocket.emit("room:set-roles", {
      roles: ["Werewolf", "Villager", "Seer", "Tanner", "Robber"],
    });
    await setRolesP;

    const startP = waitForEvent<{ role: string }>(aSocket, "game:your-role");
    aSocket.emit("room:start-game", {});
    await startP;

    // Fast-forward to result: submit all no-actions
    const nightRPs = [
      waitForEvent<unknown>(aSocket, "game:night-result"),
      waitForEvent<unknown>(bSocket, "game:night-result"),
    ];
    aSocket.emit("game:night-action", { action: { type: "no-action" } });
    bSocket.emit("game:night-action", { action: { type: "no-action" } });
    await Promise.all(nightRPs);

    aSocket.emit("game:start-day", {});
    await waitForEvent<RoomState>(aSocket, "room:state");
    aSocket.emit("game:end-discussion", {});
    await waitForEvent<RoomState>(aSocket, "room:state");

    const resultP = waitForEvent<RoomState>(aSocket, "room:state");
    aSocket.emit("game:vote", { targetId: "pR2" });
    bSocket.emit("game:vote", { targetId: "pR2" });
    await resultP;

    // Reset
    const lobbyStateP = waitForEvent<RoomState>(aSocket, "room:state");
    aSocket.emit("game:reset", {});
    const lobbyState = await lobbyStateP;
    expect(lobbyState.phase).toBe("lobby");
  }, 15000);
});

describe("vote does not resolve until all players vote", () => {
  it("stays in vote phase after N-1 votes", async () => {
    const [aSocket, bSocket, cSocket] = [newClient(), newClient(), newClient()];
    await Promise.all([
      connectAndWait(aSocket),
      connectAndWait(bSocket),
      connectAndWait(cSocket),
    ]);

    const { code } = await createRoom(aSocket, "hostV");
    await joinRoom(bSocket, "pV2", "V2", code);
    await joinRoom(cSocket, "pV3", "V3", code);

    aSocket.emit("room:set-roles", {
      roles: ["Seer", "Werewolf", "Villager", "Tanner", "Robber", "Drunk"],
    });
    aSocket.emit("room:start-game", {});

    await Promise.all([
      waitForEvent<unknown>(aSocket, "game:your-role"),
      waitForEvent<unknown>(bSocket, "game:your-role"),
      waitForEvent<unknown>(cSocket, "game:your-role"),
    ]);

    const nightRPs = [
      waitForEvent<unknown>(aSocket, "game:night-result"),
      waitForEvent<unknown>(bSocket, "game:night-result"),
      waitForEvent<unknown>(cSocket, "game:night-result"),
    ];
    aSocket.emit("game:night-action", { action: { type: "no-action" } });
    bSocket.emit("game:night-action", { action: { type: "no-action" } });
    cSocket.emit("game:night-action", { action: { type: "no-action" } });
    await Promise.all(nightRPs);

    aSocket.emit("game:start-day", {});
    await waitForEvent<RoomState>(aSocket, "room:state");
    aSocket.emit("game:end-discussion", {});
    const voteState = await waitForEvent<RoomState>(aSocket, "room:state");
    expect(voteState.phase).toBe("vote");

    // Only 2 of 3 vote — must not transition to result yet
    aSocket.emit("game:vote", { targetId: "pV2" });
    bSocket.emit("game:vote", { targetId: "pV2" });

    // Poll state a few times; should still be "vote"
    await new Promise((r) => setTimeout(r, 200));
    let latestPhase = "vote";
    aSocket.once("room:state", (s: RoomState) => { latestPhase = s.phase; });
    await new Promise((r) => setTimeout(r, 200));
    expect(latestPhase).toBe("vote");

    // Now final vote
    const resultP = waitForEvent<RoomState>(aSocket, "room:state");
    cSocket.emit("game:vote", { targetId: "pV2" });
    const resultState = await resultP;
    expect(resultState.phase).toBe("result");
  }, 20000);
});
