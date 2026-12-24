import { Check, Crown, WifiOff } from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { allPlaces, ownerOf, sideOf } from "~/server/game/places";
import { extraWolfIndex } from "~/server/game/roles";
import type { RoleType, SerializableGameRoom, Slot } from "~/server/store/types";
import { useTable } from "~/hooks/useGame";
import { cn } from "~/lib/cn";
import { centerSlot, nameRoom, placeSlot, seatPoint, slotPoint, slotsOf, tableLayout, type Point } from "~/lib/layout";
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
export function faceDownCards(room: SerializableGameRoom): TableCard[] {
  const places = allPlaces(room.players.map((p) => p.id), room.cardsEach);
  return [
    ...places.map(placeSlot),
    ...Array.from({ length: room.centerCount }, (_, i) => centerSlot(i)),
  ].map((slot, key) => ({ key, slot }));
}

interface TableProps {
  cards: TableCard[];
  /** Cards that can be tapped. */
  pickable?: Slot[];
  picked?: Slot[];
  /** Number the picks, when it matters which came first. */
  numbered?: boolean;
  onPick?: (slot: Slot) => void;
  /** Ringed with light. */
  lit?: Slot[];
  /** Places. */
  shielded?: string[];
  /** Players, like the ones below. */
  artifacts?: string[];
  dead?: string[];
  /** Small label on a player's cards. */
  notes?: Record<string, ReactNode>;
  arrows?: { from: string; to: string }[];
  /** Wait before turning cards over, so they can finish moving first. */
  flipDelay?: number;
  asleep?: boolean;
}

export function Table({
  cards,
  pickable = [],
  picked = [],
  numbered,
  onPick,
  lit = [],
  shielded = [],
  artifacts = [],
  dead = [],
  notes = {},
  arrows,
  flipDelay,
  asleep,
}: TableProps) {
  const { room, me } = useTable();
  const { players, cardsEach, centerCount } = room;
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number; usual: number } | null>(null);

  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = el;
      // Upright, the table gets whatever the panel below it leaves over
      const upright = window.innerHeight > window.innerWidth;
      setSize({ width, height, usual: upright ? Math.round(window.innerHeight * 0.5) : height });
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);

  const layout = useMemo(
    () => size && tableLayout(size, players.length, cardsEach, centerCount, { width: size.width, height: size.usual }),
    [size?.width, size?.height, size?.usual, players.length, cardsEach, centerCount]
  );

  const frame = "relative h-full min-h-0 w-full";
  if (!layout) return <div ref={box} className={frame} />;

  const { card: cw, centerCard, seat, roundness } = layout;
  const seats = players.map((p) => p.id);
  const at = (slot: Slot) => toCss(slotPoint(layout, slot, seats, me, cardsEach));
  const seatAt = (id: string) => seatPoint(layout, id, seats, me);
  const extra = extraWolfIndex(room.selectedRoles, centerCount);
  const picking = !!onPick && pickable.length > 0;

  const label = (slot: Slot) => {
    if (slot.startsWith("c:")) return `center card ${Number(slot.slice(2)) + 1}`;
    const place = slot.slice(2);
    const id = ownerOf(place);
    const which = cardsEach === 1 ? "card" : `${sideOf(place)} card`;
    return id === me ? `your own ${which}` : `${players.find((p) => p.id === id)?.name}'s ${which}`;
  };

  return (
    <div ref={box} className={frame}>
      <div className="absolute inset-0" style={{ "--cw": `${cw}px` } as CSSProperties}>
        <div
          className="table-wood"
          style={{ inset: `${cw * 0.55}px ${cw * 0.5}px`, borderRadius: `${Math.max(16, 100 / roundness)}%` }}
        />

        {/* Card outlines for the center */}
        {Array.from({ length: centerCount }, (_, i) => (
          <div key={i} className="slot" style={at(centerSlot(i))}>
            <div
              className="rounded-md border border-dashed border-bone/25"
              style={{ width: centerCard, height: centerCard * 1.4 }}
            />
          </div>
        ))}

        {/* Sorted by key, so React never moves an element mid-slide */}
        {[...cards]
          .sort((a, b) => a.key - b.key)
          .map((card) => {
            const inCenter = card.slot.startsWith("c:");
            const index = inCenter ? Number(card.slot.slice(2)) : -1;
            const isPicked = picked.includes(card.slot);
            const canPick = picking && pickable.includes(card.slot);
            // Somebody's two cards picked together get one tick
            const both = !inCenter && cardsEach === 2 && slotsOf(ownerOf(card.slot.slice(2)), 2).every((s) => picked.includes(s));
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
                    isPicked && "-translate-y-1 scale-105 ring-4 ring-white shadow-[0_0_30px_8px_rgb(255_212_138/0.95)]",
                    lit.includes(card.slot) && "ring-4 ring-lamp shadow-[0_0_26px_6px_rgb(240_166_60/0.75)]"
                  )}
                  style={inCenter ? ({ "--cw": `${centerCard}px` } as CSSProperties) : undefined}
                >
                  <Card
                    role={card.role}
                    as={card.as}
                    flipDelay={flipDelay}
                    className={cn(
                      "transition duration-500",
                      !inCenter && dead.includes(ownerOf(card.slot.slice(2))) && "brightness-50 saturate-50"
                    )}
                  />
                  {inCenter && !card.role && (
                    <span className="absolute inset-x-0 bottom-[7%] text-center font-bold text-bone" style={{ fontSize: "calc(var(--cw) * 0.2)" }}>
                      {index === extra ? "extra" : index + 1}
                    </span>
                  )}
                  {isPicked && !(both && sideOf(card.slot.slice(2)) === "left") && (
                    <span
                      className="absolute grid animate-pop place-items-center rounded-full bg-white font-bold text-ink-950"
                      style={{ width: badge(cw), height: badge(cw), right: -badge(cw) / 4, top: -badge(cw) / 4 }}
                    >
                      {numbered && picked.length > 1 ? picked.indexOf(card.slot) + 1 : <Check size={badge(cw) * 0.65} strokeWidth={3.5} />}
                    </span>
                  )}
                </button>
              </div>
            );
          })}

        {/* Things that belong to the place, not the card */}
        {shielded.map((place) => (
          <div key={place} className="slot pointer-events-none" style={{ ...at(placeSlot(place)), zIndex: 14 }}>
            <div className="relative" style={{ width: cw, height: cw * 1.4 }}>
              <Icon name="Shield" className="absolute -left-[8%] -top-[4%] w-[52%] animate-pop text-[#bcd3ef] drop-shadow-[0_2px_3px_rgb(0_0_0/0.8)] [height:auto] [aspect-ratio:1]" />
            </div>
          </div>
        ))}
        {players.map((p) => (
          <div key={p.id} className="slot pointer-events-none" style={{ ...toCss(seatAt(p.id)), zIndex: 14 }}>
            <div className="relative" style={{ width: cw * (cardsEach === 1 ? 1 : 2.04), height: cw * 1.4 }}>
              {artifacts.includes(p.id) && (
                <Icon
                  name="artifact"
                  className="absolute animate-pop text-lamp-light drop-shadow-[0_2px_3px_rgb(0_0_0/0.8)]"
                  style={{ width: cw * 0.52, height: cw * 0.52, right: cw * -0.08, top: cw * -0.05 }}
                />
              )}
              {dead.includes(p.id) && (
                <Icon
                  name="skull"
                  className="absolute left-1/2 top-[22%] animate-pop text-bone drop-shadow-[0_2px_4px_rgb(0_0_0/0.9)]"
                  style={{ width: cw * 0.68, height: cw * 0.68, marginLeft: cw * -0.34 }}
                />
              )}
              {notes[p.id] && (
                <div className="absolute left-1/2 top-[3%] flex -translate-x-1/2 flex-col items-center gap-0.5">{notes[p.id]}</div>
              )}
              <span
                className={cn(
                  "absolute left-1/2 top-[calc(100%+3px)] flex -translate-x-1/2 items-center gap-1 rounded-full px-[0.55em] font-bold leading-none",
                  p.id === me ? "bg-lamp text-ink-950" : "bg-ink-950/85 text-bone"
                )}
                style={{
                  width: "max-content",
                  maxWidth: nameRoom(layout, size!.width, p.id, seats, me),
                  height: seat.name,
                  fontSize: seat.name * 0.74,
                }}
                data-testid="name"
              >
                {p.isHost && <Crown size={seat.name * 0.6} className="shrink-0" aria-label="host" />}
                {!p.isConnected && <WifiOff size={seat.name * 0.6} className="shrink-0 text-blood-light" aria-label="offline" />}
                <span className="truncate leading-[1.3]">{p.id === me ? "You" : p.name}</span>
              </span>
            </div>
          </div>
        ))}

        {asleep && (
          <div className="slot pointer-events-none" style={{ ...toCss(seatAt(me)), zIndex: 15 }}>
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

        {arrows && <VoteArrows arrows={arrows} at={seatAt} />}
      </div>
    </div>
  );
}

const toCss = ({ x, y }: Point) => ({ left: x, top: y });
const badge = (cw: number) => Math.min(28, Math.max(18, cw * 0.45));

/** Lines from every voter to whoever they pointed at. */
function VoteArrows({
  arrows,
  at,
}: {
  arrows: { from: string; to: string }[];
  at: (playerId: string) => Point;
}) {
  return (
    <svg className="pointer-events-none absolute inset-0 z-[13] h-full w-full" aria-hidden="true">
      <defs>
        <marker id="vote-tip" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto">
          <path d="M0 0L10 5L0 10z" fill="#f08a83" />
        </marker>
      </defs>
      {arrows.map(({ from, to }, i) => {
        const [a, b] = [at(from), at(to)];
        const [dx, dy] = [b.x - a.x, b.y - a.y];
        const length = Math.hypot(dx, dy) || 1;
        const trim = Math.min(34, length * 0.25);
        const [ux, uy] = [(dx / length) * trim, (dy / length) * trim];
        // Bend a little, so two people pointing at each other get two lines
        const mx = (a.x + b.x) / 2 - dy * 0.12;
        const my = (a.y + b.y) / 2 + dx * 0.12;
        return (
          <path
            key={from}
            className="vote-line"
            pathLength={1}
            d={`M${a.x + ux} ${a.y + uy}Q${mx} ${my} ${b.x - ux} ${b.y - uy}`}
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
  );
}
