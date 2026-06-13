import { useState, useEffect, useCallback } from "react";
import { v4 as uuidv4 } from "uuid";

interface SessionData {
  playerId: string;
  createdAt: string;       // ISO date YYYY-MM-DD
  lastLobbyCode: string | null;
  playerName: string | null;
}

const STORAGE_KEY = "onus_session";

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

// Returns "1", "2", ... when ?devPlayer=N is in the URL; null otherwise.
// Only safe to call on the client (returns null during SSR).
function getDevPlayer(): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("devPlayer");
}

function loadSession(): SessionData {
  if (typeof window === "undefined") {
    return { playerId: "", createdAt: "", lastLobbyCode: null, playerName: null };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SessionData;
      if (parsed.createdAt === todayStr()) return parsed;
    }
  } catch {
    // ignore parse errors
  }
  const fresh: SessionData = {
    playerId: uuidv4(),
    createdAt: todayStr(),
    lastLobbyCode: null,
    playerName: null,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  return fresh;
}

export function useSession() {
  // Detect dev mode. getDevPlayer() returns null on SSR (no window), so isDev
  // starts false. We re-evaluate client-side in the hydration effect below.
  const [isDev, setIsDev] = useState<boolean>(false);
  const [devNum, setDevNum] = useState<string | null>(null);

  const [session, setSession] = useState<SessionData>(() => ({
    playerId: "",
    createdAt: "",
    lastLobbyCode: null,
    playerName: null,
  }));

  // Runs once on the client after hydration. Determines whether this is a dev
  // iframe and sets the appropriate session without touching the real session.
  useEffect(() => {
    const dp = getDevPlayer();
    if (dp) {
      // Dev iframe: use a fixed, deterministic ID derived from the URL param.
      // Never read from or write to onus_session — no contamination possible.
      setIsDev(true);
      setDevNum(dp);
      setSession({
        playerId: `dev-p${dp}`,
        createdAt: todayStr(),
        lastLobbyCode: null,
        playerName: `Player ${dp}`,
      });
    } else {
      // Normal session: load from (or create in) localStorage.
      setSession(loadSession());
    }
  }, []);

  // Stable updater. Updates in-memory state always; skips localStorage for dev sessions.
  const persist = useCallback(
    (updates: Partial<SessionData>) => {
      setSession((prev) => {
        const next = { ...prev, ...updates };
        if (!isDev) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        }
        return next;
      });
    },
    [isDev]
  );

  const setLastLobbyCode = useCallback(
    (code: string) => persist({ lastLobbyCode: code }),
    [persist]
  );

  const setPlayerName = useCallback(
    (name: string) => persist({ playerName: name }),
    [persist]
  );

  const clearLobby = useCallback(
    () => persist({ lastLobbyCode: null }),
    [persist]
  );

  return {
    playerId: session.playerId,
    lastLobbyCode: session.lastLobbyCode,
    playerName: session.playerName,
    devNum,          // exposed so pages can detect dev mode without re-reading the URL
    setLastLobbyCode,
    setPlayerName,
    clearLobby,
  };
}
