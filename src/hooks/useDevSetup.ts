import { useEffect, useRef } from "react";
import { useGame } from "./useGame";

export const DEV_ROOM_KEY = "dev_room_code";

/**
 * Fills the table by itself on the /dev page: player 1 starts a game and leaves
 * the code in sessionStorage, and the other frames pick it up from there.
 */
export function useDevSetup() {
  const { session, room, connected, create, join } = useGame();
  const { devPlayer, name } = session;
  const started = useRef(false);

  useEffect(() => {
    if (!devPlayer || !connected || started.current) return;
    started.current = true;
    if (devPlayer === "1") return create(name);

    const tryJoin = () => {
      const code = sessionStorage.getItem(DEV_ROOM_KEY);
      if (!code) return;
      clearInterval(t);
      join(code, name);
    };
    // Staggered, so everybody sits down in order
    const t = setInterval(tryJoin, 200 + Number(devPlayer) * 100);
  }, [devPlayer, connected, name, create, join]);

  useEffect(() => {
    if (devPlayer === "1" && room) sessionStorage.setItem(DEV_ROOM_KEY, room.code);
  }, [devPlayer, room]);
}
