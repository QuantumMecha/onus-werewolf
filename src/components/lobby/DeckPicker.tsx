import { Minus, Plus, Wand2 } from "lucide-react";
import { useState } from "react";
import {
  MIN_PLAYERS,
  ROLE_DEFINITIONS,
  TEAM_NAMES,
  deckSize,
  suggestedDeck,
  wakeOrder,
  type RoleSet,
} from "~/server/game/roles";
import type { RoleType } from "~/server/store/types";
import { useTable } from "~/hooks/useGame";
import { cn } from "~/lib/cn";
import { Card, RoleToken } from "~/components/Card";
import { Button } from "~/components/ui";

const SETS: Record<RoleSet, string> = {
  werewolf: "Classic",
  daybreak: "Daybreak",
  alien: "Alien",
  bonus: "Bonus",
};

export function DeckPicker() {
  const { room, isHost, emit } = useTable();
  const [set, setSet] = useState<RoleSet>("werewolf");
  const deck = room.selectedRoles;
  const seats = Math.max(room.players.length, MIN_PLAYERS);
  const needed = deckSize(seats, room.cardsEach);

  const save = (roles: RoleType[]) => emit("room:set-roles", { roles });
  const remove = (role: RoleType) => {
    const i = deck.lastIndexOf(role);
    save(deck.filter((_, j) => j !== i));
  };
  // Masons always come as a pair, so one tap does both
  const pair = (role: RoleType) => (role === "Mason" ? 2 : 1);
  const sorted = [...deck].sort((a, b) => wakeOrder(a) - wakeOrder(b));

  return (
    <section className="panel p-4 sm:p-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="font-title text-3xl font-bold leading-none">Cards</h2>
          <p className="mt-1 text-bone-dim">
            <b className={cn(deck.length === needed ? "text-moss" : "text-lamp-light")}>
              {deck.length} of {needed}
            </b>
            . {room.cardsEach === 2 ? "Two each, and four for the center." : "One each, and three for the center."}
          </p>
        </div>
        {isHost && (
          <Button className="shrink-0 px-4 text-base" onClick={() => save(suggestedDeck(seats, room.cardsEach))}>
            <Wand2 size={17} /> Pick for me
          </Button>
        )}
      </div>

      <div className="mt-4 flex min-h-[7rem] flex-wrap content-start gap-2 rounded-xl bg-ink-950/60 p-3" data-testid="deck">
        {sorted.length === 0 && (
          <p className="m-auto text-center text-bone-dim">
            {isHost ? "Add roles below, or let the game pick some." : "The host is picking the roles."}
          </p>
        )}
        {sorted.map((role, i) => {
          const nth = sorted.slice(0, i).filter((r) => r === role).length;
          return (
            <button
              key={`${role}-${nth}`}
              type="button"
              disabled={!isHost}
              onClick={() => (role === "Mason" ? save(deck.filter((r) => r !== "Mason")) : remove(role))}
              aria-label={`Take out ${role}`}
              className="animate-pop rounded-md transition-transform enabled:hover:-translate-y-1"
            >
              <Card role={role} width="3.7rem" />
            </button>
          );
        })}
      </div>

      {isHost && (
        <>
          <div role="tablist" className="mt-5 grid grid-cols-4 gap-1 rounded-xl bg-ink-950/60 p-1">
            {(Object.keys(SETS) as RoleSet[]).map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={s === set}
                onClick={() => setSet(s)}
                className={cn("min-h-11 rounded-lg font-bold transition", s === set ? "bg-ink-600" : "text-bone-dim hover:text-bone")}
              >
                {SETS[s]}
              </button>
            ))}
          </div>
          <ul className="mt-3 divide-y divide-white/10">
            {ROLE_DEFINITIONS.filter((r) => r.set === set).map((def) => {
              const count = deck.filter((r) => r === def.type).length;
              const step = pair(def.type);
              return (
                <li key={def.type} className="flex items-center gap-3 py-3">
                  <RoleToken role={def.type} className={cn("transition", count === 0 && "opacity-60")} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold leading-tight">
                      {def.name} <span className="text-sm font-medium text-bone-dim">{TEAM_NAMES[def.team]}</span>
                    </p>
                    <p className="text-[0.95rem] leading-snug text-bone-dim">{def.description}</p>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <button
                      type="button"
                      aria-label={`Remove ${def.name}`}
                      disabled={count === 0}
                      onClick={() => (step === 2 ? save(deck.filter((r) => r !== def.type)) : remove(def.type))}
                      className="grid h-11 w-9 place-items-center rounded-lg text-bone-dim hover:text-bone disabled:invisible"
                    >
                      <Minus size={18} />
                    </button>
                    <span className={cn("w-5 text-center text-lg font-bold", count ? "text-lamp-light" : "text-bone-dim/50")}>{count}</span>
                    <button
                      type="button"
                      aria-label={`Add ${def.name}`}
                      disabled={count + step > def.max}
                      onClick={() => save([...deck, ...Array<RoleType>(step).fill(def.type)])}
                      className="grid h-11 w-9 place-items-center rounded-lg text-lamp-light hover:text-white disabled:opacity-20"
                    >
                      <Plus size={20} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
