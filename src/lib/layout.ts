import type { Slot } from "~/server/store/types";

export const playerSlot = (id: string): Slot => `p:${id}`;
export const centerSlot = (index: number): Slot => `c:${index}`;

/** Card width for a table of this many players: a share of the table's width and of its height. */
export function cardSize(players: number) {
  const [w, h] = players <= 5 ? [18, 16] : players <= 8 ? [15.5, 13.6] : [12.4, 10.8];
  return `min(${w}cqw, ${h}cqh, 104px)`;
}

export const CENTER_SCALE = 0.86;

/**
 * Where a slot sits on the table, as CSS lengths. You're at the bottom, and the
 * next player in the list is on your left, so seats run clockwise.
 */
export function slotPosition(slot: Slot, seats: string[], me: string, centerCount: number) {
  if (slot.startsWith("c:")) {
    const i = Number(slot.slice(2));
    const gap = 1.14 * CENTER_SCALE;
    // Three in a row, or a square once the extra Werewolf card is there
    const [col, row] = centerCount > 3 ? [(i % 2) - 0.5, Math.floor(i / 2) - 0.5] : [i - 1, 0];
    return {
      left: `calc(50% + var(--cw) * ${col * gap})`,
      top: `calc(47% + var(--cw) * ${row * 1.4 * 1.1 * CENTER_SCALE})`,
    };
  }
  const mine = Math.max(0, seats.indexOf(me));
  const i = (seats.indexOf(slot.slice(2)) - mine + seats.length) % seats.length;
  const angle = Math.PI / 2 + (i / seats.length) * 2 * Math.PI;
  const x = Math.cos(angle).toFixed(4);
  const y = Math.sin(angle).toFixed(4);
  // The 0.16 leaves room for the name under each card
  return {
    left: `calc(50% + (50cqw - var(--cw) * 0.62) * ${x})`,
    top: `calc(50% - var(--cw) * 0.16 + (50cqh - var(--cw) * 0.92) * ${y})`,
  };
}
