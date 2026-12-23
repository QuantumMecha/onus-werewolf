import { useEffect, useMemo, useState } from "react";
import type { CardMove, ReportEntry } from "~/server/store/types";
import { useTable } from "~/hooks/useGame";
import { cn } from "~/lib/cn";
import { playerSlot } from "~/lib/layout";
import { Table, faceDownCards, type TableCard } from "~/components/Table";
import { Button } from "~/components/ui";
import { Knowledge } from "./Knowledge";
import { Stage } from "./Stage";

export function applyMoves(cards: TableCard[], moves: CardMove[]): TableCard[] {
  return cards.map((card) => {
    const move = moves.find((m) => m.from === card.slot);
    return move ? { ...card, slot: move.to } : card;
  });
}

const TONE: Record<ReportEntry["tone"], string> = {
  look: "text-bone",
  move: "text-lamp-light",
  info: "text-bone",
  blocked: "text-blood-light",
  alert: "text-moss",
};

/** Your own night, played back one step at a time. Nobody else sees this. */
export function Morning() {
  const { room, mine, me, seats, isHost, emit } = useTable();
  const report = mine.report ?? [];
  // -1 is a short look at the untouched table, so the first card can be seen moving
  const [step, setStep] = useState(-1);
  const done = step >= report.length;
  const entry = report[step];

  useEffect(() => {
    const t = setTimeout(() => setStep((s) => Math.max(s, 0)), 1500);
    return () => clearTimeout(t);
  }, []);

  const cards = useMemo(() => {
    const start = faceDownCards(seats, room.centerCount);
    const now = report.slice(0, step + 1).reduce((c, e) => applyMoves(c, e.moves), start);
    return now.map((c) => ({ ...c, role: entry?.cards.find((s) => s.slot === c.slot)?.role }));
  }, [step, report, seats.join(), room.centerCount]);

  return (
    <Stage
      title="Morning"
      table={
        <Table
          players={room.players}
          me={me}
          centerCount={room.centerCount}
          cards={cards}
          lit={entry ? [...entry.people.map(playerSlot), ...entry.moves.map((m) => m.to), ...entry.cards.map((c) => c.slot)] : []}
          flipDelay={entry?.moves.length ? 1000 : 150}
        />
      }
    >
      {step < 0 ? (
        <p className="py-6 text-center font-title text-2xl">Your eyes open…</p>
      ) : done ? (
        <>
          <Knowledge />
          {isHost ? (
            <Button look="main" className="mt-5 w-full" onClick={() => emit("game:start-day")}>
              Start the discussion
            </Button>
          ) : (
            <p className="mt-5 text-center text-bone-dim">Waiting for the host to start the discussion…</p>
          )}
        </>
      ) : (
        <div key={step} className="text-center">
          <p className="text-sm font-bold text-bone-dim">Only you can see this</p>
          <h2 className={cn("mt-1 animate-rise text-2xl font-bold leading-tight", TONE[entry!.tone], (entry!.tone === "blocked" || entry!.tone === "alert") && "animate-shake")}>
            {entry!.title}
          </h2>
          {entry!.detail && (
            <p className="mt-1.5 animate-rise text-lg leading-snug" style={{ animationDelay: "0.25s" }}>
              {entry!.detail}
            </p>
          )}
          <Button look="main" className="mt-5 w-full" onClick={() => setStep(step + 1)}>
            {step + 1 < report.length ? `Next (${step + 1} of ${report.length})` : "Got it"}
          </Button>
        </div>
      )}
    </Stage>
  );
}
