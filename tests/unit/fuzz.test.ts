import { expect, it } from "vitest";
import * as store from "~/server/store/gameStore";
import { allowedTargets, turnFor } from "~/server/game/actions";
import { placesOf, ownerOf } from "~/server/game/places";
import { ROLE_DEFINITIONS, deckProblems, deckSize } from "~/server/game/roles";
import type { NightAction, RoleType } from "~/server/store/types";

/** Roles that find something out about players they didn't pick. */
const FINDS_PLAYERS: RoleType[] = [
  "Groob", "Zerb", "Leader", "ApprenticeTanner", "Cow", "Beholder", "Squire", "Empath", "AuraSeer", "Rascal", "VillageIdiot",
];

/** Repeatable randomness, so a failure can be replayed from its seed. */
function mulberry(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

it.each([1, 2] as const)("thousands of random games with %i each all finish and add up", { timeout: 60_000 }, (cardsEach) => {
  const played = new Set<RoleType>();
  const copiedRoles = new Set<RoleType>();

  for (let seed = 1; seed <= 2500; seed++) {
    const rnd = mulberry(seed);
    const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)]!;
    const some = <T>(a: T[], n: number) => {
      const left = [...a];
      return Array.from({ length: n }, () => left.splice(Math.floor(rnd() * left.length), 1)[0]!);
    };

    const count = 3 + Math.floor(rnd() * 10);
    const ids = "abcdefghijkl".slice(0, count).split("");
    const room = store.createRoom("a", "A", "a");
    ids.slice(1).forEach((id) => store.joinRoom(room.code, id, id, id));
    store.setCardsEach(room, "a", cardsEach);

    let deck: RoleType[];
    do deck = some(ROLE_DEFINITIONS.flatMap((r) => Array<RoleType>(r.max).fill(r.type)), deckSize(count, cardsEach));
    while (deckProblems(deck, count, cardsEach).length);
    if (rnd() < 0.5 && !deck.includes("Doppelganger")) deck[0] = "Doppelganger";
    room.selectedRoles = deck;
    store.deal(room, deck);

    const label = `seed ${seed}`;
    const before = [...room.dealtCards.values(), ...room.dealtCenter].map((c) => c.id).sort();

    for (const id of some(ids, count)) {
      for (let turn = 0; !store.privateState(room, id).hasSubmitted; turn++) {
        expect(turn, label).toBeLessThan(cardsEach + 1);
        const mine = store.privateState(room, id);
        expect(mine.turn, label).toBe(turn);
        const { copied, role, teammates } = mine.hand.find((card) => !card.done)!;
        const now = copied?.role ?? role;
        if (copied) copiedRoles.add(now);
        else played.add(now);
        const { spec, ctx } = turnFor(now, teammates, {
          playerId: id, seats: ids, centerCount: room.dealtCenter.length, cardsEach,
        });
        const targets = spec ? allowedTargets(spec, ctx) : [];
        let action: NightAction = { players: [], centers: [] };
        if (spec && !(spec.skip && rnd() < 0.15)) {
          if (spec.direction) action.direction = pick(["left", "right"] as const);
          else {
            const c = pick(spec.choices);
            if ((c.players ?? 0) <= targets.length) {
              action = {
                // Shuffled until it's two different players, if it has to be
                players: spec.apart
                  ? some(ids.filter((x) => x !== id), 2).map((x) => pick(placesOf(x, cardsEach)))
                  : some(targets, c.players ?? 0),
                centers: some(room.dealtCenter.map((_, i) => i), c.centers ?? 0),
              };
            }
          }
        }
        const result = store.submitNightAction(room, id, action, mine.turn);
        expect(result, `${label} ${now} ${JSON.stringify(action)}`).toEqual({ ok: true });
      }
    }

    expect(room.phase, label).toBe("night-result");
    const after = [...room.playerCards.values(), ...room.centerCards].map((c) => c.id).sort();
    expect(after, label).toEqual(before);
    for (const id of ids) {
      const [start, ...rest] = room.reports.get(id)!;
      const places = placesOf(id, cardsEach);
      const dealt = places.map((place) => room.dealtCards.get(place)!.role);
      expect(start!.title, label).toContain(`You started as`);
      expect(start!.cards.map((c) => c.role), label).toEqual(dealt);

      // Everybody else named in the morning has to be somebody this player's own role is about
      const copy = places.includes(room.copied?.by ?? "") ? room.copied! : null;
      const now = copy ? [...dealt, copy.role] : dealt;
      const picked = [...places.flatMap((place) => room.nightActions.get(place)!.players), ...(copy ? [copy.from] : [])];
      const allowed = now.some((r) => FINDS_PLAYERS.includes(r)) ? ids : [...picked.map(ownerOf), id];
      for (const e of rest) {
        const shown = [...e.about, ...[...e.cards.map((c) => c.slot), ...e.moves.flatMap((m) => [m.from, m.to])]
          .filter((slot) => slot.startsWith("p:")).map((slot) => slot.slice(2))];
        for (const p of shown) expect(allowed, `${label} ${now}: ${e.title}`).toContain(ownerOf(p));
        // The Thing's tap is the only thing anybody hears about that they didn't do
        expect(e.title, label).toMatch(/^You |^Something tapped you in the night$/);
      }
    }

    // Replaying the public log from the deal must land on the real final table
    const table = new Map<string, number>([
      ...[...room.dealtCards].map(([id, c]) => [`p:${id}`, c.id] as const),
      ...room.dealtCenter.map((c, i) => [`c:${i}`, c.id] as const),
    ]);
    for (const event of room.nightLog) {
      const held = new Map(event.moves.map((m) => [m.from, table.get(m.from)!]));
      for (const m of event.moves) table.set(m.to, held.get(m.from)!);
    }
    for (const [place, card] of room.playerCards) expect(table.get(`p:${place}`), label).toBe(card.id);

    // Shielded cards never moved
    if (!room.nightLog.some((e) => e.isCopy)) {
      for (const place of room.shieldedPlaces) {
        const shieldAt = room.nightLog.findIndex((e) => e.role === "Sentinel");
        const later = room.nightLog.slice(shieldAt + 1).flatMap((e) => e.moves);
        expect(later.some((m) => m.from === `p:${place}`), label).toBe(false);
      }
    }

    expect(store.startDay(room, "a").ok).toBe(true);
    expect(store.startVote(room).ok).toBe(true);
    for (const id of ids) {
      if (rnd() < 0.9) store.submitVote(room, id, pick(ids.filter((x) => x !== id)));
    }
    store.finishVote(room);
    const state = store.serializeRoom(room);
    expect(state.phase, label).toBe("result");
    expect(state.result!.outcomes, label).toHaveLength(count);
    expect(state.result!.headline, label).toMatch(/win/);
    expect(state.result!.outcomes.every((o) => o.reason), label).toBe(true);
    expect(state.result!.headline === "Nobody wins", label).toBe(!state.result!.outcomes.some((o) => o.won));
    store.deleteRoom(room.code);
  }

  expect(played.size).toBe(44);
  expect(copiedRoles.size).toBe(43);
});
