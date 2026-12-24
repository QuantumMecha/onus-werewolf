import type { ActionSpec } from "~/server/game/actions";
import { NO_ACTION } from "~/server/game/actions";
import { ownerOf } from "~/server/game/places";
import type { NightAction, Slot } from "~/server/store/types";

const fits = (spec: ActionSpec, { players, centers }: NightAction) =>
  spec.choices.some((c) => (c.players ?? 0) >= players.length && (c.centers ?? 0) >= centers.length);

/** Tapping a card picks it, or puts it back. A pick too many replaces the oldest one. */
export function togglePick(spec: ActionSpec, action: NightAction, slot: Slot): NightAction {
  const isPlayer = slot.startsWith("p:");
  // Either card will do when it's about the player
  const id = spec.whole && isPlayer ? ownerOf(slot.slice(2)) : slot.slice(2);
  const { centers } = action;

  if (isPlayer ? action.players.includes(id) : centers.includes(Number(id))) {
    return {
      players: isPlayer ? action.players.filter((p) => p !== id) : action.players,
      centers: isPlayer ? centers : centers.filter((c) => c !== Number(id)),
    };
  }

  // Only one card per player: a second one takes the place of the first
  const players =
    spec.apart && isPlayer ? action.players.filter((p) => ownerOf(p) !== ownerOf(id)) : action.players;

  const add = (from: NightAction): NightAction =>
    isPlayer
      ? { ...from, players: [...from.players, id] }
      : { ...from, centers: [...from.centers, Number(id)] };

  const replaceOldest = isPlayer
    ? { players: players.slice(1), centers }
    : { players, centers: centers.slice(1) };
  const sameKindOnly = isPlayer ? { players, centers: [] } : { players: [], centers };

  return [{ players, centers }, replaceOldest, sameKindOnly, NO_ACTION].map(add).find((a) => fits(spec, a)) ?? action;
}
