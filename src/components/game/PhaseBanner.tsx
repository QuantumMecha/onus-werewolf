import { useEffect, useRef, useState } from "react";
import type { GamePhase } from "~/server/store/types";

const WORDS: Partial<Record<GamePhase, string>> = {
  "night-result": "The sun comes up",
  day: "The village wakes",
  vote: "Time to vote",
};

/** Big words across the sky when a new part of the game starts. */
export function PhaseBanner({ phase }: { phase: GamePhase }) {
  const last = useRef(phase);
  const [words, setWords] = useState<string | null>(null);

  useEffect(() => {
    if (last.current === phase) return;
    last.current = phase;
    setWords(WORDS[phase] ?? null);
  }, [phase]);

  if (!words) return null;
  return (
    <div
      key={words}
      onAnimationEnd={() => setWords(null)}
      className="pointer-events-none fixed inset-0 z-30 grid animate-banner place-items-center bg-ink-950/55"
      aria-hidden="true"
    >
      <p className="on-sky px-6 text-center font-title text-6xl font-bold sm:text-8xl">{words}</p>
    </div>
  );
}
