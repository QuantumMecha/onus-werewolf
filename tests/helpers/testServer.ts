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
