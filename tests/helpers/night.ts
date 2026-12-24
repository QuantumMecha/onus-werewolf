import { allPlaces } from "~/server/game/places";
import { resolveNight, type NightOutcome } from "~/server/game/resolver";
import type { ArtifactType, Card, NightAction, RoleType } from "~/server/store/types";

export type Picks = Partial<NightAction>;

/** Players are called a, b, c… in seating order. The next letter sits to your left. */
export const LETTERS = "abcdefghijkl".split("");

/**
 * Plays one night. `deal` is what each player gets, and picks are keyed by
 * player: { a: { players: ["b"] } }. A Doppelganger copies `copy` first.
 *
 * Deal pairs for a game with two cards each. "a" is then A's left card and
 * "a#1" the right one, both in the deal and in the picks.
 */
export function night(
  deal: RoleType[] | [RoleType, RoleType][],
  picks: Record<string, Picks> = {},
  opts: { center?: RoleType[]; copy?: string; rng?: () => number; artifactPool?: ArtifactType[] } = {}
) {
  const seats = LETTERS.slice(0, deal.length);
  const cardsEach = Array.isArray(deal[0]) ? 2 : 1;
  const places = allPlaces(seats, cardsEach);
  const roles = deal.flat() as RoleType[];
  const cards = new Map<string, Card>(places.map((place, i) => [place, { id: i, role: roles[i]! }]));
  const center = [...(opts.center ?? (["Villager", "Villager", "Villager"] as RoleType[]))];
  if (roles.includes("AlphaWolf") || center.includes("AlphaWolf")) center.push("Werewolf");
  const doppel = places.find((_, i) => roles[i] === "Doppelganger");

  const out: NightOutcome = resolveNight({
    seats,
    names: new Map(seats.map((id) => [id, id.toUpperCase()])),
    cardsEach,
    playerCards: cards,
    centerCards: center.map((role, i) => ({ id: 100 + i, role })),
    actions: new Map(
      places.map((place) => [place, { players: [], centers: [], ...picks[place] } as NightAction])
    ),
    copied:
      doppel && opts.copy
        ? { by: doppel, from: opts.copy, role: cards.get(opts.copy)!.role }
        : null,
    artifactPool: opts.artifactPool,
    rng: opts.rng ?? (() => 0),
  });

  return {
    ...out,
    /** The cards now in front of everybody. */
    cards: places.map((place) => out.playerCards.get(place)!.role),
    center: out.centerCards.map((c) => c.role),
    counts: (place: string) => out.playerCards.get(place)!.as ?? out.playerCards.get(place)!.role,
    /** Everything a player was shown besides the card they started as, as "place:Role". */
    saw: (id: string) =>
      out.reports.get(id)!.slice(1).flatMap((e) => e.cards.map((c) => `${c.slot.slice(2)}:${c.role}`)),
    /** The whole morning, as "title / detail". */
    lines: (id: string) =>
      out.reports.get(id)!.map((e) => (e.detail ? `${e.title} / ${e.detail}` : e.title)),
    /** The same, without the first line about what they started as. */
    told: (id: string) =>
      out.reports.get(id)!.slice(1).map((e) => (e.detail ? `${e.title} / ${e.detail}` : e.title)),
    /** The moves a player is shown, as "from>to". */
    moves: (id: string) =>
      out.reports.get(id)!.flatMap((e) => e.moves.map((m) => `${m.from.slice(2)}>${m.to.slice(2)}`)),
    /** Every place the morning points at. */
    about: (id: string) => out.reports.get(id)!.flatMap((e) => e.about),
  };
}

