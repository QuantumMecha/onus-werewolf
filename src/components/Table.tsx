import { Check, Crown, WifiOff } from "lucide-react";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { RoleType, SerializablePlayer, Slot } from "~/server/store/types";
import { cn } from "~/lib/cn";
import { CENTER_SCALE, cardSize, centerSlot, playerSlot, slotPosition } from "~/lib/layout";
import { Card, Icon } from "./Card";

export interface TableCard {
  /** Stays with the card when it moves, so it slides to its new place. */
  key: number;
  slot: Slot;
  /** Face up when set. */
  role?: RoleType | null;
  as?: RoleType;
}

/** One face-down card in every place. */
export function faceDownCards(seats: string[], centerCount: number): TableCard[] {
  return [
    ...seats.map(playerSlot),
    ...Array.from({ length: centerCount }, (_, i) => centerSlot(i)),
  ].map((slot, key) => ({ key, slot }));
}

interface TableProps {
  players: SerializablePlayer[];
  me: string;
  centerCount: number;
  cards: TableCard[];
  /** Cards that can be tapped. */
  pickable?: Slot[];
  picked?: Slot[];
  onPick?: (slot: Slot) => void;
  /** Ringed with light. */
  lit?: Slot[];
  shielded?: string[];
  artifacts?: string[];
  dead?: string[];
  /** Small extra under a player's name. */
  notes?: Record<string, ReactNode>;
  arrows?: { from: string; to: string }[];
  /** Wait before turning cards over, so they can finish moving first. */
  flipDelay?: number;
  asleep?: boolean;
  className?: string;
}

export function Table({
  players,
  me,
  centerCount,
  cards,
  pickable = [],
  picked = [],
  onPick,
  lit = [],
  shielded = [],
  artifacts = [],
  dead = [],
  notes = {},
  arrows,
  flipDelay,
  asleep,
  className,
}: TableProps) {
  const seats = players.map((p) => p.id);
  const at = (slot: Slot) => slotPosition(slot, seats, me, centerCount);
  const label = (slot: Slot) => {
    if (slot.startsWith("c:")) return `center card ${Number(slot.slice(2)) + 1}`;
    const id = slot.slice(2);
    return id === me ? "your own card" : `${players.find((p) => p.id === id)?.name}'s card`;
  };
  const picking = !!onPick && pickable.length > 0;

  return (
    <div className={cn("relative min-h-0 w-full", className)} style={{ containerType: "size" }}>
      <div
        className="absolute inset-0"
        style={{ "--cw": cardSize(players.length) } as CSSProperties}
      >
        <div className="table-wood" style={{ inset: "calc(var(--cw) * 0.55) calc(var(--cw) * 0.45)" }} />

        {/* Card outlines for the center, and their numbers */}
        {Array.from({ length: centerCount }, (_, i) => (
          <div key={i} className="slot" style={at(centerSlot(i))}>
            <div
              className="grid place-items-end justify-center rounded-md border border-dashed border-bone/25"
              style={{ width: `calc(var(--cw) * ${CENTER_SCALE})`, height: `calc(var(--cw) * ${CENTER_SCALE * 1.4})` }}
            />
          </div>
        ))}

        {/* Sorted by key, so React never moves an element mid-slide */}
        {[...cards]
          .sort((a, b) => a.key - b.key)
          .map((card) => {
            const inCenter = card.slot.startsWith("c:");
            const id = inCenter ? "" : card.slot.slice(2);
            const isPicked = picked.includes(card.slot);
            const canPick = picking && pickable.includes(card.slot);
            const order = picked.indexOf(card.slot) + 1;
            return (
              <div
                key={card.key}
                className="slot slot-card"
                style={{
                  ...at(card.slot),
                  zIndex: isPicked || lit.includes(card.slot) ? 12 : 10,
                  filter: (picking && !canPick && !isPicked) || asleep ? "brightness(0.55) saturate(0.7)" : undefined,
                }}
              >
                <button
                  type="button"
                  disabled={!canPick}
                  aria-label={`Pick ${label(card.slot)}`}
                  aria-pressed={isPicked}
                  data-slot={card.slot}
                  onClick={() => onPick?.(card.slot)}
                  className={cn(
                    "relative block rounded-lg transition-transform duration-200",
                    canPick && !isPicked && "animate-glow hover:-translate-y-1",
                    isPicked && "-translate-y-2 scale-105 ring-4 ring-white shadow-[0_0_30px_8px_rgb(255_212_138/0.95)]",
                    lit.includes(card.slot) && "ring-4 ring-lamp shadow-[0_0_26px_6px_rgb(240_166_60/0.75)]"
                  )}
                  style={inCenter ? ({ "--cw": `calc(${cardSize(players.length)} * ${CENTER_SCALE})` } as CSSProperties) : undefined}
                >
                  <Card
                    role={card.role}
                    as={card.as}
                    flipDelay={flipDelay}
                    className={cn("transition duration-500", dead.includes(id) && "brightness-50 saturate-50")}
                  />
                  {inCenter && !card.role && (
                    <span className="absolute inset-x-0 bottom-[7%] text-center font-bold text-bone" style={{ fontSize: "calc(var(--cw) * 0.2)" }}>
                      {Number(card.slot.slice(2)) === 3 ? "extra" : Number(card.slot.slice(2)) + 1}
                    </span>
                  )}
                  {isPicked && (
                    <span className="absolute -right-2.5 -top-2.5 grid h-7 w-7 animate-pop place-items-center rounded-full bg-white font-bold text-ink-950">
                      {picked.length > 1 ? order : <Check size={18} strokeWidth={3.5} />}
                    </span>
                  )}
                </button>
              </div>
            );
          })}

        {/* Things that belong to the place, not the card */}
        {players.map((p) => (
          <div key={p.id} className="slot pointer-events-none" style={{ ...at(playerSlot(p.id)), zIndex: 14 }}>
            <div className="relative" style={{ width: "var(--cw)", height: "calc(var(--cw) * 1.4)" }}>
              {shielded.includes(p.id) && (
                <Icon name="Shield" className="absolute -left-[18%] -top-[8%] w-[52%] animate-pop text-[#bcd3ef] drop-shadow-[0_2px_3px_rgb(0_0_0/0.8)] [height:auto] [aspect-ratio:1]" />
              )}
              {artifacts.includes(p.id) && (
                <Icon name="artifact" className="absolute -right-[18%] -top-[8%] w-[52%] animate-pop text-lamp-light drop-shadow-[0_2px_3px_rgb(0_0_0/0.8)] [height:auto] [aspect-ratio:1]" />
              )}
              {dead.includes(p.id) && (
                <Icon name="skull" className="absolute left-[16%] top-[22%] w-[68%] animate-pop text-bone drop-shadow-[0_2px_4px_rgb(0_0_0/0.9)] [height:auto] [aspect-ratio:1]" />
              )}
              <div className="absolute left-1/2 top-[calc(100%+3px)] flex -translate-x-1/2 flex-col items-center gap-0.5">
                <span
                  className={cn(
                    "flex max-w-[calc(var(--cw)*1.75)] items-center gap-1 rounded-full px-2 py-px text-sm font-bold leading-tight",
                    p.id === me ? "bg-lamp text-ink-950" : "bg-ink-950/85 text-bone"
                  )}
                >
                  {p.isHost && <Crown size={11} className="shrink-0" aria-label="host" />}
                  {!p.isConnected && <WifiOff size={11} className="shrink-0 text-blood-light" aria-label="offline" />}
                  <span className="truncate">{p.id === me ? "You" : p.name}</span>
                </span>
                {notes[p.id]}
              </div>
            </div>
          </div>
        ))}

        {asleep && (
          <div className="slot pointer-events-none" style={{ ...at(playerSlot(me)), zIndex: 15 }}>
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="absolute left-4 -top-10 animate-snore font-title text-3xl font-bold text-bone"
                style={{ animationDelay: `${i}s` }}
              >
                z
              </span>
            ))}
          </div>
        )}

        {arrows && <VoteArrows arrows={arrows} at={at} />}
      </div>
    </div>
  );
}

/** Lines from every voter to whoever they pointed at. */
function VoteArrows({
  arrows,
  at,
}: {
  arrows: { from: string; to: string }[];
  at: (slot: Slot) => { left: string; top: string };
}) {
  const box = useRef<HTMLDivElement>(null);
  const [points, setPoints] = useState<Record<string, [number, number]>>({});
  const ids = [...new Set(arrows.flatMap((a) => [a.from, a.to]))];

  // The places are CSS sums, so let the browser work them out and read them back
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => {
      const next: Record<string, [number, number]> = {};
      el.querySelectorAll<HTMLElement>("[data-point]").forEach((dot) => {
        next[dot.dataset.point!] = [dot.offsetLeft, dot.offsetTop];
      });
      setPoints(next);
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [arrows]);

  return (
    <div ref={box} className="pointer-events-none absolute inset-0 z-[13]">
      {ids.map((id) => (
        <i key={id} data-point={id} className="absolute" style={at(playerSlot(id))} />
      ))}
      <svg className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <marker id="vote-tip" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto">
            <path d="M0 0L10 5L0 10z" fill="#f08a83" />
          </marker>
        </defs>
        {arrows.map(({ from, to }, i) => {
          const a = points[from];
          const b = points[to];
          if (!a || !b) return null;
          const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
          const length = Math.hypot(dx, dy) || 1;
          const trim = Math.min(34, length * 0.25);
          const [ux, uy] = [(dx / length) * trim, (dy / length) * trim];
          // Bend a little, so two people pointing at each other get two lines
          const mx = (a[0] + b[0]) / 2 - dy * 0.12;
          const my = (a[1] + b[1]) / 2 + dx * 0.12;
          return (
            <path
              key={from}
              className="vote-line"
              pathLength={1}
              d={`M${a[0] + ux} ${a[1] + uy}Q${mx} ${my} ${b[0] - ux} ${b[1] - uy}`}
              fill="none"
              stroke="#f08a83"
              strokeWidth="4"
              strokeLinecap="round"
              markerEnd="url(#vote-tip)"
              style={{ animationDelay: `${i * 120}ms` }}
            />
          );
        })}
      </svg>
    </div>
  );
}
