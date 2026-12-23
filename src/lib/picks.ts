import type { ActionSpec } from "~/server/game/actions";
import { NO_ACTION } from "~/server/game/actions";
import type { NightAction, Slot } from "~/server/store/types";

const fits = (spec: ActionSpec, { players, centers }: NightAction) =>
  spec.choices.some((c) => (c.players ?? 0) >= players.length && (c.centers ?? 0) >= centers.length);

/** Tapping a card picks it, or puts it back. A pick too many replaces the oldest one. */
export function togglePick(spec: ActionSpec, action: NightAction, slot: Slot): NightAction {
  const isPlayer = slot.startsWith("p:");
  const id = slot.slice(2);
  const { players, centers } = action;

  if (isPlayer ? players.includes(id) : centers.includes(Number(id))) {
    return {
      players: isPlayer ? players.filter((p) => p !== id) : players,
      centers: isPlayer ? centers : centers.filter((c) => c !== Number(id)),
    };
  }

  const add = (from: NightAction): NightAction =>
    isPlayer
      ? { ...from, players: [...from.players, id] }
      : { ...from, centers: [...from.centers, Number(id)] };

  const replaceOldest = isPlayer
    ? { players: players.slice(1), centers }
    : { players, centers: centers.slice(1) };
  const sameKindOnly = isPlayer ? { players, centers: [] } : { players: [], centers };

  return [action, replaceOldest, sameKindOnly, NO_ACTION].map(add).find((a) => fits(spec, a)) ?? action;
}
