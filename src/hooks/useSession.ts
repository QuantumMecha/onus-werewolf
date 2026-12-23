import { useCallback, useEffect, useState } from "react";
import { v4 as uuidv4 } from "uuid";

interface Session {
  playerId: string;
  name: string;
  /** The last game this browser was in, and when, for the "back to game" button. */
  lastCode: string | null;
  lastSeen: number;
}

const STORAGE_KEY = "onus_player";
/** Set by the /dev page, so its players differ from those of anyone else testing. */
export const DEV_RUN_KEY = "dev_run";
const FORGET_GAME_MS = 6 * 60 * 60 * 1000;

const EMPTY: Session = { playerId: "", name: "", lastCode: null, lastSeen: 0 };

/** Which /dev frame this is, if it is one. The address alone isn't enough. */
function loadDev(): { player: string; run: string } | null {
  const player = new URLSearchParams(window.location.search).get("devPlayer");
  if (!player) return null;
  try {
    const run = sessionStorage.getItem(DEV_RUN_KEY);
    return run ? { player, run } : null;
  } catch {
    return null;
  }
}

function load(): Session {
  let saved: Partial<Session> = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<Session>;
  } catch {
    // Unreadable or blocked storage: start fresh
  }
  const stale = Date.now() - (saved.lastSeen ?? 0) > FORGET_GAME_MS;
  return {
    playerId: saved.playerId || uuidv4(),
    name: saved.name ?? "",
    lastCode: stale ? null : (saved.lastCode ?? null),
    lastSeen: saved.lastSeen ?? 0,
  };
}

/**
 * Who this browser is. The id stays the same between visits, so reloading the
 * page or coming back later puts you in your own seat again.
 *
 * On the /dev page every frame gets its own fixed player instead (?devPlayer=N).
 */
export function useSession() {
  const [session, setSession] = useState<Session>(EMPTY);
  const [devPlayer, setDevPlayer] = useState<string | null>(null);

  useEffect(() => {
    const dev = loadDev();
    if (dev) {
      setDevPlayer(dev.player);
      setSession({ ...EMPTY, playerId: `dev-${dev.run}-${dev.player}`, name: `Player ${dev.player}` });
    } else {
      setSession(load());
    }
  }, []);

  useEffect(() => {
    if (!session.playerId || session.playerId.startsWith("dev-")) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Private window: the game still works, it just won't be remembered
    }
  }, [session]);

  const setName = useCallback((name: string) => setSession((s) => ({ ...s, name })), []);
  const setLastCode = useCallback(
    (lastCode: string | null) => setSession((s) => ({ ...s, lastCode, lastSeen: Date.now() })),
    []
  );

  return { ...session, devPlayer, setName, setLastCode };
}
