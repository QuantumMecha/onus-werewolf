import { useState, type ReactNode } from "react";
import { TEAM_NAMES, getRoleDefinition } from "~/server/game/roles";
import type { RoleType } from "~/server/store/types";
import { useFit } from "~/hooks/useFit";
import { cn } from "~/lib/cn";
import { Card, TEAM_BG } from "~/components/Card";
import { Button } from "~/components/ui";

/** Your card, face down until you tap it. */
export function RoleReveal({
  role,
  heading,
  note,
  onDone,
}: {
  role: RoleType;
  heading: string;
  /** Something to know about this card, once it's turned over. */
  note?: ReactNode;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const { outer, inner } = useFit<HTMLDivElement>();
  const def = getRoleDefinition(role);

  return (
    <div ref={outer} className="fixed inset-0 z-30 flex animate-fade overflow-hidden bg-ink-950/85 p-4 text-center">
      <div ref={inner} className="m-auto flex flex-col items-center justify-center gap-5 short:flex-row short:gap-8">
        <div className="flex flex-col items-center gap-5 short:gap-3">
          <h2 className="font-title text-3xl font-bold leading-none sm:text-4xl">{heading}</h2>
          <button
            type="button"
            onClick={() => setOpen(true)}
            disabled={open}
            aria-label="Turn over your card"
            className={cn("animate-pop rounded-2xl", !open && "[animation:pop_0.4s_both,breathe_3.5s_0.4s_ease-in-out_infinite]")}
          >
            <Card role={open ? role : null} width="clamp(6.5rem, min(58vw, 28vh), 15rem)" />
          </button>
        </div>
        {open ? (
          <div className="max-w-sm animate-rise" style={{ animationDelay: "0.5s" }}>
            <p className={cn("mx-auto w-fit rounded-full px-4 py-0.5 font-bold", TEAM_BG[def.team])}>
              {TEAM_NAMES[def.team]}
            </p>
            <p className="mt-3 text-xl leading-snug">{def.description}</p>
            {note && <p className="mt-3 rounded-xl bg-ink-700/80 px-3 py-2 leading-snug">{note}</p>}
            <Button look="main" onClick={onDone} className="mt-5 w-full">
              Got it
            </Button>
          </div>
        ) : (
          <p className="max-w-xs text-xl text-bone-dim">Tap it to look. Don't let anybody see!</p>
        )}
      </div>
    </div>
  );
}
