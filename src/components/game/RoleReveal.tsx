import { useState } from "react";
import { TEAM_NAMES, getRoleDefinition } from "~/server/game/roles";
import type { RoleType } from "~/server/store/types";
import { cn } from "~/lib/cn";
import { Card, TEAM_BG } from "~/components/Card";
import { Button } from "~/components/ui";

/** Your card, face down until you tap it. */
export function RoleReveal({
  role,
  heading,
  onDone,
}: {
  role: RoleType;
  heading: string;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const def = getRoleDefinition(role);

  return (
    <div className="fixed inset-0 z-30 flex animate-fade flex-col items-center justify-center gap-5 overflow-y-auto bg-ink-950/85 p-6 text-center">
      <h2 className="font-title text-3xl font-bold sm:text-4xl">{heading}</h2>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={open}
        aria-label="Turn over your card"
        className={cn("animate-pop rounded-2xl", !open && "[animation:pop_0.4s_both,breathe_3.5s_0.4s_ease-in-out_infinite]")}
      >
        <Card role={open ? role : null} width="min(58vw, 15rem, 30dvh)" />
      </button>
      {open ? (
        <div className="max-w-sm animate-rise" style={{ animationDelay: "0.5s" }}>
          <p className={cn("mx-auto w-fit rounded-full px-4 py-0.5 font-bold", TEAM_BG[def.team])}>
            {TEAM_NAMES[def.team]}
          </p>
          <p className="mt-3 text-xl leading-snug">{def.description}</p>
          <Button look="main" onClick={onDone} className="mt-6 w-full">
            Got it
          </Button>
        </div>
      ) : (
        <p className="text-xl text-bone-dim">Tap it to look. Don't let anybody see!</p>
      )}
    </div>
  );
}
