import { ownerOf, placesOf, sideOf } from "~/server/game/places";
import type { Slot } from "~/server/store/types";

/** A place is a player's id, or `id#1` for their second card. */
export const placeSlot = (place: string): Slot => `p:${place}`;
/** All of a player's cards. */
export const slotsOf = (playerId: string, cardsEach: number) => placesOf(playerId, cardsEach).map(placeSlot);
export const centerSlot = (index: number): Slot => `c:${index}`;

export interface Point {
  x: number;
  y: number;
}

/** Where everything goes, in pixels. Points are the middles of things. */
export interface TableLayout {
  /** Card width, in front of players and in the center. */
  card: number;
  centerCard: number;
  /** The room each player has, for their cards with their name below. */
  seat: { width: number; height: number; name: number };
  /** The middle of each player's cards, starting with you and going clockwise. */
  seats: Point[];
  center: Point[];
  /** How round the table is: 2 is an ellipse, and more is closer to a rectangle. */
  roundness: number;
}

const RATIO = 1.4;
const MAX_CARD = [104, 88];
/** Room for the glow around cards at the edge of the table. */
const EDGE = 6;
const GAP = 4;

const nameHeight = (card: number) => Math.min(22, Math.max(15, card * 0.32));

function seatSize(card: number, cardsEach: number) {
  const name = nameHeight(card);
  // One card alone gets some extra room, so names don't get cut short
  const width = cardsEach === 1 ? Math.max(card * 1.3, 46) : card * 2.08;
  return { width, height: card * RATIO + name + 3, name };
}

/** Ways to lay out the center cards: how many in each row. */
const CENTER_ROWS: Record<number, number[][]> = {
  3: [[3], [2, 1], [1, 1, 1]],
  4: [[2, 2], [4], [1, 1, 1, 1]],
  5: [[3, 2], [5], [2, 2, 1]],
};

/** Gives every player a spot, starting with you at the bottom and going clockwise, from -1 to 1 each way. */
type Shape = (seat: { width: number; height: number }, reach: Point) => Point[];

const STEPS = 96;

/** Evenly around a curve. 2 is an ellipse, and more is closer to a rectangle. */
function around(count: number, roundness: number): Shape {
  const bend = (n: number) => Math.sign(n) * Math.abs(n) ** (2 / roundness);
  const curve = Array.from({ length: STEPS + 1 }, (_, i) => {
    const angle = Math.PI / 2 + (i / STEPS) * 2 * Math.PI;
    return { x: bend(Math.cos(angle)), y: bend(Math.sin(angle)) };
  });
  return (seat, reach) => {
    // Seats aren't square, so measure in seats instead of pixels
    const [sx, sy] = [reach.x / seat.width, reach.y / seat.height];
    const walked = [0];
    for (let i = 1; i <= STEPS; i++) {
      const [a, b] = [curve[i - 1]!, curve[i]!];
      walked.push(walked[i - 1]! + Math.max(Math.abs(b.x - a.x) * sx, Math.abs(b.y - a.y) * sy));
    }
    return Array.from({ length: count }, (_, n) => {
      const goal = (walked[STEPS]! * n) / count;
      const i = Math.max(1, walked.findIndex((w) => w >= goal));
      const part = (goal - walked[i - 1]!) / (walked[i]! - walked[i - 1]! || 1);
      const [a, b] = [curve[i - 1]!, curve[i]!];
      return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
    });
  };
}

/** Straight rows along the four sides, for a full table on a small phone. */
function rows(count: number, onSide: number): Shape {
  const top = Math.floor((count - onSide * 2) / 2);
  const bottom = count - onSide * 2 - top;
  const line = (n: number) => Array.from({ length: n }, (_, i) => (n === 1 ? 0 : (i / (n - 1)) * 2 - 1));
  const side = line(onSide + 2).slice(1, -1);
  const all = [
    ...line(bottom).reverse().map((x) => ({ x, y: 1 })),
    ...[...side].reverse().map((y) => ({ x: -1, y })),
    ...line(top).map((x) => ({ x, y: -1 })),
    ...side.map((y) => ({ x: 1, y })),
  ];
  const me = Math.floor(bottom / 2);
  const seats = [...all.slice(me), ...all.slice(0, me)];
  return () => seats;
}

const apart = (a: Point, b: Point, width: number, height: number) =>
  Math.abs(a.x - b.x) >= width || Math.abs(a.y - b.y) >= height;

interface Size {
  width: number;
  height: number;
}

interface Plan {
  shape: Shape;
  roundness: number;
  centerRows: number[];
  centerScale: number;
  /** How much bigger the cards have to get before this beats a nicer looking plan. */
  worth: number;
}

function plansFor(players: number, centerCount: number): Plan[] {
  const shapes = [2, 2.6, 3.5, 5, 9].map((roundness) => ({ roundness, shape: around(players, roundness), worth: 1.06 }));
  for (let onSide = 0; players - onSide * 2 >= 2; onSide++) {
    shapes.push({ roundness: 9, shape: rows(players, onSide), worth: 1.18 });
  }
  return [0.86, 0.72].flatMap((centerScale) =>
    shapes.flatMap((shape) => CENTER_ROWS[centerCount]!.map((centerRows) => ({ ...shape, centerRows, centerScale })))
  );
}

/** The table with cards of this size, or null if something would cover something else. */
function attempt(plan: Plan, size: Size, card: number, cardsEach: number): TableLayout | null {
  const area = { x: size.width - EDGE * 2, y: size.height - EDGE * 2 };
  const seat = seatSize(card, cardsEach);
  if (seat.width > area.x || seat.height * 2 > area.y) return null;
  const reach = { x: (area.x - seat.width) / 2, y: (area.y - seat.height) / 2 };
  const seats = plan.shape(seat, reach).map((p) => ({ x: p.x * reach.x, y: p.y * reach.y }));
  const clash = seats.some((a, i) =>
    seats.slice(i + 1).some((b) => !apart(a, b, seat.width + GAP, seat.height + GAP / 2))
  );
  if (clash) return null;

  const centerCard = card * plan.centerScale;
  const [stepX, stepY] = [centerCard * 1.12, centerCard * RATIO * 1.08];
  const center = plan.centerRows.flatMap((n, row) =>
    Array.from({ length: n }, (_, i) => ({
      x: (i - (n - 1) / 2) * stepX,
      y: (row - (plan.centerRows.length - 1) / 2) * stepY,
    }))
  );
  const [w, h] = [(seat.width + centerCard) / 2 + GAP, (seat.height + centerCard * RATIO) / 2 + GAP];
  if (center.some((c) => seats.some((s) => !apart(c, s, w, h)))) return null;
  // Nor between two players and off the table
  const inside = (c: Point) =>
    Math.abs(c.x) + centerCard / 2 <= reach.x && Math.abs(c.y) + (centerCard * RATIO) / 2 <= reach.y;
  if (!center.every(inside)) return null;

  const middle = { x: size.width / 2, y: size.height / 2 };
  const lift = (seat.height - card * RATIO) / 2;
  return {
    card,
    centerCard,
    seat,
    seats: seats.map((p) => ({ x: middle.x + p.x, y: middle.y + p.y - lift })),
    center: center.map((p) => ({ x: middle.x + p.x, y: middle.y + p.y })),
    roundness: plan.roundness,
  };
}

/** The biggest cards this plan has room for, if that's more than `atLeast`. */
function biggest(plan: Plan, size: Size, cardsEach: number, atLeast: number): TableLayout | null {
  let high = MAX_CARD[cardsEach - 1]!;
  let fit = atLeast < high ? attempt(plan, size, atLeast, cardsEach) : null;
  if (!fit) return null;
  fit = attempt(plan, size, high, cardsEach) ?? fit;
  while (high - fit.card > 0.5) {
    const card = (fit.card + high) / 2;
    const bigger = attempt(plan, size, card, cardsEach);
    if (bigger) fit = bigger;
    else high = card;
  }
  return fit;
}

function best(plans: Plan[], size: Size, cardsEach: number) {
  let found: { plan: Plan; layout: TableLayout } | null = null;
  for (const plan of plans) {
    const layout = biggest(plan, size, cardsEach, Math.max(1, (found?.layout.card ?? 0) * plan.worth));
    if (layout) found = { plan, layout };
  }
  return found;
}

/**
 * The biggest cards that fit the table without covering each other. `usual` is
 * the size to plan for, so that players keep their spots when the table gets a
 * bit more or less room during the game.
 */
export function tableLayout(
  size: Size,
  players: number,
  cardsEach: number,
  centerCount: number,
  usual: Size = size
): TableLayout {
  const plans = plansFor(players, centerCount);
  const now = best(plans, size, cardsEach);
  if (!now) {
    // No room at all, like in a window that's still opening
    const middle = { x: size.width / 2, y: size.height / 2 };
    return {
      card: 1,
      centerCard: 1,
      seat: { width: 1, height: 1, name: 1 },
      seats: Array<Point>(players).fill(middle),
      center: Array<Point>(centerCount).fill(middle),
      roundness: 2,
    };
  }
  const plan = best(plans, usual, cardsEach)?.plan;
  return (plan && biggest(plan, size, cardsEach, now.layout.card * 0.75)) ?? now.layout;
}

/** How wide the name below a player's cards can be, before it's in the way of something. */
export function nameRoom(layout: TableLayout, width: number, playerId: string, seats: string[], me: string): number {
  const { card, centerCard, seat } = layout;
  const at = seatPoint(layout, playerId, seats, me);
  const [half, top] = [(card * RATIO) / 2, at.y + (card * RATIO) / 2 + 3];
  const beside = (y: number, reach: number) => y + reach > top && y - reach < top + seat.name;
  const room = [2 * Math.min(at.x, width - at.x)];
  layout.seats.forEach((other) => {
    if (other === at) return;
    const away = Math.abs(other.x - at.x);
    if (Math.abs(other.y - at.y) < seat.name) room.push(away - GAP);
    if (beside(other.y, half)) room.push(2 * away - seat.width - GAP);
  });
  for (const c of layout.center) {
    if (beside(c.y, (centerCard * RATIO) / 2)) room.push(2 * Math.abs(c.x - at.x) - centerCard - GAP);
  }
  return Math.max(seat.width, Math.min(...room));
}

/** Where one card lies. You're at the bottom, and the next player in the list is on your left. */
export function slotPoint(layout: TableLayout, slot: Slot, seats: string[], me: string, cardsEach: number): Point {
  if (slot.startsWith("c:")) return layout.center[Number(slot.slice(2))]!;
  const place = slot.slice(2);
  const { x, y } = seatPoint(layout, ownerOf(place), seats, me);
  if (cardsEach === 1) return { x, y };
  return { x: x + layout.card * (sideOf(place) === "left" ? -0.52 : 0.52), y };
}

export function seatPoint(layout: TableLayout, playerId: string, seats: string[], me: string): Point {
  const mine = Math.max(0, seats.indexOf(me));
  return layout.seats[(seats.indexOf(playerId) - mine + seats.length) % seats.length]!;
}
