import { createServer } from "http";
import type { AddressInfo } from "net";
import { Server as SocketIOServer } from "socket.io";
import { io as ioClient, type Socket } from "socket.io-client";
import { registerSocketHandlers } from "../../src/server/socket";

export interface TestServer {
  io: SocketIOServer;
  port: number;
  close: () => void;
}

export async function createTestServer(): Promise<TestServer> {
  const httpServer = createServer();
  const io = new SocketIOServer(httpServer, { cors: { origin: "*" } });

  // Provide global.__io so socket.ts timers can broadcast
  (global as Record<string, unknown>).__io = io;

  registerSocketHandlers(io);

  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  const port = (httpServer.address() as AddressInfo).port;

  return {
    io,
    port,
    close: () => {
      httpServer.close();
      io.close();
    },
  };
}

export function createTestClient(port: number): Socket {
  return ioClient(`http://localhost:${port}`, {
    autoConnect: false,
    reconnection: false,
  });
}

export function connectAndWait(socket: Socket): Promise<void> {
  return new Promise((resolve, reject) => {
    socket.once("connect", resolve);
    socket.once("connect_error", reject);
    socket.connect();
  });
}

export function waitForEvent<T>(socket: Socket, event: string, timeoutMs = 3000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout waiting for "${event}"`));
    }, timeoutMs);

    socket.once(event, (data: T) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

export function waitForPhase(
  socket: Socket,
  phase: string,
  timeoutMs = 5000
): Promise<{ phase: string; [key: string]: unknown }> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Timeout waiting for phase "${phase}"`)),
      timeoutMs
    );

    function check(state: { phase: string; [key: string]: unknown }) {
      if (state.phase === phase) {
        clearTimeout(timer);
        resolve(state);
      } else {
        socket.once("room:state", check);
      }
    }

    socket.once("room:state", check);
  });
}
