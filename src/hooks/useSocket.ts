import { useState, useEffect, useRef, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import type {
  SerializableGameRoom,
  ActionResult,
  RoleType,
  ArtifactType,
} from "~/server/store/types";

interface SocketState {
  roomState: SerializableGameRoom | null;
  nightResult: ActionResult | null;
  myRole: RoleType | null;
  doppelgangerViewedRole: RoleType | null;
  witchCenterCard: RoleType | null;
  submissionsCount: { submitted: number; total: number } | null;
  isConnected: boolean;
  error: string | null;
  wasKicked: boolean;
}

export function useSocket(playerId: string | null) {
  const socketRef = useRef<Socket | null>(null);
  const [state, setState] = useState<SocketState>({
    roomState: null,
    nightResult: null,
    myRole: null,
    doppelgangerViewedRole: null,
    witchCenterCard: null,
    submissionsCount: null,
    isConnected: false,
    error: null,
    wasKicked: false,
  });

  useEffect(() => {
    if (!playerId) return;

    const socket = io({
      autoConnect: false,
      transports: ["websocket", "polling"],
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      setState((s) => ({ ...s, isConnected: true, error: null }));
    });

    socket.on("disconnect", () => {
      setState((s) => ({ ...s, isConnected: false }));
    });

    socket.on("room:state", (data: SerializableGameRoom) => {
      setState((s) => ({ ...s, roomState: data, error: null }));
    });

    socket.on("room:error", (data: { message: string }) => {
      setState((s) => ({ ...s, error: data.message }));
    });

    socket.on("room:kicked", () => {
      setState((s) => ({ ...s, wasKicked: true }));
      socket.disconnect();
    });

    socket.on("game:your-role", (data: { role: RoleType }) => {
      setState((s) => ({ ...s, myRole: data.role, nightResult: null }));
    });

    socket.on("game:night-result", (data: { result: ActionResult }) => {
      setState((s) => ({ ...s, nightResult: data.result }));
    });

    socket.on("game:doppelganger-viewed", (data: { role: RoleType }) => {
      setState((s) => ({ ...s, doppelgangerViewedRole: data.role }));
    });

    socket.on("game:witch-center", (data: { card: RoleType }) => {
      setState((s) => ({ ...s, witchCenterCard: data.card }));
    });

    socket.on(
      "game:submissions-count",
      (data: { submitted: number; total: number }) => {
        setState((s) => ({ ...s, submissionsCount: data }));
      }
    );

    socket.connect();

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [playerId]);

  // Reset per-game private state when phase changes to night-action
  useEffect(() => {
    if (state.roomState?.phase === "night-action") {
      setState((s) => ({
        ...s,
        nightResult: null,
        doppelgangerViewedRole: null,
        witchCenterCard: null,
        submissionsCount: null,
      }));
    }
    if (state.roomState?.phase === "lobby") {
      setState((s) => ({ ...s, myRole: null }));
    }
  }, [state.roomState?.phase]);

  const emit = useCallback(
    (event: string, data?: unknown) => {
      socketRef.current?.emit(event, data);
    },
    []
  );

  return { ...state, emit, socket: socketRef.current };
}
