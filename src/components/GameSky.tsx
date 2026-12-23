import { useEffect, useState } from "react";
import type { GamePhase } from "~/server/store/types";
import { useGame } from "~/hooks/useGame";
import { REVEAL_WINNERS_AT } from "./game/Result";
import { Sky, type SkyMood } from "./Sky";

const MOODS: Record<Exclude<GamePhase, "result">, SkyMood> = {
  lobby: "dusk",
  "night-action": "night",
  "night-result": "dawn",
  day: "day",
  vote: "sunset",
};

/** The sky behind the whole site. It follows the game, and shows who won. */
export function GameSky() {
  const { room } = useGame();
  const [ended, setEnded] = useState(false);
  const phase = room?.phase;

  useEffect(() => {
    setEnded(false);
    if (phase !== "result") return;
    const t = setTimeout(() => setEnded(true), REVEAL_WINNERS_AT);
    return () => clearTimeout(t);
  }, [phase]);

  if (!phase) return <Sky mood="dusk" />;
  if (phase !== "result") return <Sky mood={MOODS[phase]} />;

  const winners = room.result?.winningTeams ?? [];
  if (!ended) return <Sky mood="sunset" />;
  return <Sky mood={winners.includes("werewolf") ? "blood" : winners.includes("alien") ? "eerie" : winners.includes("village") ? "day" : "sunset"} />;
}
