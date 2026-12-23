import { resolveNight, type NightOutcome } from "~/server/game/resolver";
import type { ArtifactType, Card, NightAction, RoleType } from "~/server/store/types";

export type Picks = Partial<NightAction>;

/** Players are called a, b, c… in seating order. The next letter sits to your left. */
export const LETTERS = "abcdefghijkl".split("");

/**
 * Plays one night. `deal` is what each player gets, and picks are keyed by
 * player: { a: { players: ["b"] } }. A Doppelganger copies `copy` first.
 */
export function night(
  deal: RoleType[],
  picks: Record<string, Picks> = {},
  opts: { center?: RoleType[]; copy?: string; rng?: () => number; artifactPool?: ArtifactType[] } = {}
) {
  const seats = LETTERS.slice(0, deal.length);
  const cards = new Map<string, Card>(seats.map((id, i) => [id, { id: i, role: deal[i]! }]));
  const center = [...(opts.center ?? (["Villager", "Villager", "Villager"] as RoleType[]))];
  if (deal.includes("AlphaWolf") || center.includes("AlphaWolf")) center.push("Werewolf");
  const doppel = seats.find((_, i) => deal[i] === "Doppelganger");

  const out: NightOutcome = resolveNight({
    seats,
    names: new Map(seats.map((id) => [id, id.toUpperCase()])),
    playerCards: cards,
    centerCards: center.map((role, i) => ({ id: 100 + i, role })),
    actions: new Map(
      seats.map((id) => [id, { players: [], centers: [], ...picks[id] } as NightAction])
    ),
    copied:
      doppel && opts.copy
        ? { copierId: doppel, playerId: opts.copy, role: cards.get(opts.copy)!.role }
        : null,
    artifactPool: opts.artifactPool,
    rng: opts.rng ?? (() => 0),
  });

  return {
    ...out,
    /** The cards now in front of everybody. */
    cards: seats.map((id) => out.playerCards.get(id)!.role),
    center: out.centerCards.map((c) => c.role),
    counts: (id: string) => out.playerCards.get(id)!.as ?? out.playerCards.get(id)!.role,
    /** Everything a player was shown besides the card they started as, as "place:Role". */
    saw: (id: string) =>
      out.reports.get(id)!.slice(1).flatMap((e) => e.cards.map((c) => `${c.slot.slice(2)}:${c.role}`)),
    /** The whole morning, as "title / detail". */
    lines: (id: string) =>
      out.reports.get(id)!.map((e) => (e.detail ? `${e.title} / ${e.detail}` : e.title)),
    /** The same, without the first line about what they started as. */
    told: (id: string) =>
      out.reports.get(id)!.slice(1).map((e) => (e.detail ? `${e.title} / ${e.detail}` : e.title)),
    people: (id: string) => out.reports.get(id)!.flatMap((e) => e.people),
  };
}

