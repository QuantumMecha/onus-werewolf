import { useState, useEffect } from "react";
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

function loadSession(): SessionData {
  if (typeof window === "undefined") {
    return { playerId: "", createdAt: "", lastLobbyCode: null, playerName: null };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SessionData;
      if (parsed.createdAt === todayStr()) {
        return parsed;
      }
    }
  } catch {
    // ignore parse errors
  }
  // New session for today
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
  const [session, setSession] = useState<SessionData>(() => {
    if (typeof window === "undefined") {
      return { playerId: "", createdAt: "", lastLobbyCode: null, playerName: null };
    }
    return loadSession();
  });

  // Hydrate on client mount (handles SSR mismatch)
  useEffect(() => {
    setSession(loadSession());
  }, []);

  function persist(updates: Partial<SessionData>) {
    setSession((prev) => {
      const next = { ...prev, ...updates };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }

  return {
    playerId: session.playerId,
    lastLobbyCode: session.lastLobbyCode,
    playerName: session.playerName,
    setLastLobbyCode: (code: string) => persist({ lastLobbyCode: code }),
    setPlayerName: (name: string) => persist({ playerName: name }),
    clearLobby: () => persist({ lastLobbyCode: null }),
  };
}
