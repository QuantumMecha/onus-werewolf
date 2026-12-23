import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { io, type Socket } from "socket.io-client";
import type { PrivateState, SerializableGameRoom } from "~/server/store/types";
import { useSession } from "./useSession";

interface GameContextValue {
  session: ReturnType<typeof useSession>;
  connected: boolean;
  room: SerializableGameRoom | null;
  mine: PrivateState | null;
  /** Server clock minus this device's clock. */
  clockOffset: number;
  /** Why joining didn't work, until the next try. */
  joinError: string | null;
  toast: { id: number; text: string } | null;
  say: (text: string) => void;
  emit: (event: string, data?: unknown) => void;
  create: (name: string) => void;
  join: (code: string, name: string) => void;
  leave: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

export function useGame(): GameContextValue {
  const value = useContext(GameContext);
  if (!value) throw new Error("useGame needs a GameProvider");
  return value;
}

/** For screens that only show while you're sitting at a table. */
export function useTable() {
  const game = useGame();
  const room = game.room!;
  const me = game.session.playerId;
  return {
    ...game,
    room,
    mine: game.mine!,
    me,
    isHost: room.hostId === me,
    seats: room.players.map((p) => p.id),
    nameOf: (id: string) =>
      id === me ? "You" : (room.players.find((p) => p.id === id)?.name ?? "Somebody"),
  };
}

export function GameProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const { playerId, setName, setLastCode } = session;

  const socket = useRef<Socket | null>(null);
  /** The seat to take again when the connection comes back. */
  const seat = useRef<{ code: string; name: string } | null>(null);

  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<SerializableGameRoom | null>(null);
  const [mine, setMine] = useState<PrivateState | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [toast, setToast] = useState<GameContextValue["toast"]>(null);

  const say = useCallback((text: string) => setToast({ id: Date.now(), text }), []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const standUp = useCallback(() => {
    seat.current = null;
    setRoom(null);
    setMine(null);
    setLastCode(null);
  }, [setLastCode]);

  useEffect(() => {
    if (!playerId) return;
    const s = io({ transports: ["websocket", "polling"] });
    socket.current = s;

    s.on("connect", () => {
      setConnected(true);
      if (seat.current?.code) {
        s.emit("room:join", { playerId, name: seat.current.name, roomCode: seat.current.code });
      }
    });
    s.on("disconnect", () => setConnected(false));

    s.on("room:state", (state: SerializableGameRoom, secrets: PrivateState) => {
      // Still on its way when we got up from the table
      if (!seat.current) return;
      seat.current.code = state.code;
      setClockOffset(state.now - Date.now());
      setRoom(state);
      setMine(secrets);
      setLastCode(state.code);
    });
    s.on("room:error", (e: { message: string }) => say(e.message));
    s.on("room:join-failed", (e: { message: string }) => {
      setJoinError(e.message);
      standUp();
    });
    s.on("room:kicked", () => {
      setJoinError("The host took you off the table");
      standUp();
    });

    return () => {
      s.disconnect();
      socket.current = null;
    };
  }, [playerId, say, standUp, setLastCode]);

  const emit = useCallback((event: string, data?: unknown) => {
    // Never queue while offline: an old tap must not land in a later phase
    if (socket.current?.connected) socket.current.emit(event, data);
    else say("No connection right now. Trying again…");
  }, [say]);

  const create = useCallback(
    (name: string) => {
      setName(name);
      setJoinError(null);
      seat.current = { code: "", name };
      emit("room:create", { playerId, name });
    },
    [emit, playerId, setName]
  );

  const join = useCallback(
    (code: string, name: string) => {
      setName(name);
      setJoinError(null);
      seat.current = { code, name };
      emit("room:join", { playerId, name, roomCode: code });
    },
    [emit, playerId, setName]
  );

  const leave = useCallback(() => {
    emit("room:leave");
    standUp();
  }, [emit, standUp]);

  const value = useMemo(
    () => ({
      session, connected, room, mine, clockOffset, joinError, toast, say, emit, create, join, leave,
    }),
    [session, connected, room, mine, clockOffset, joinError, toast, say, emit, create, join, leave]
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}
