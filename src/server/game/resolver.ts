import type {
  ArtifactType,
  Card,
  CardMove,
  Copied,
  NightAction,
  NightEvent,
  ReportEntry,
  RoleType,
  SeenCard,
  Slot,
} from "../store/types";
import { list } from "../../lib/list";
import { NO_ACTION, dealtTo, neighborsOf, teamFor, teammatesOf } from "./actions";
import { allPlaces, ownerOf, placesOf, sideOf } from "./places";
import { ALL_ARTIFACTS, extraWolfIndex, getRoleDefinition, isWerewolf, looksAlien, roleName, wakeOrder } from "./roles";

/**
 * Everybody picks their action at the same time. This plays those picks out one
 * after another in the official night order, so the outcome is exactly what it
 * would have been if the roles had been called one by one.
 *
 * A morning report only ever holds what the player started as, what they did,
 * and what that taught them. Nothing done to a player by somebody else goes in,
 * except The Thing's tap, because being felt is all that role does.
 *
 * With two cards each, every card acts on its own. What a role does to "your
 * card" then always means the spot that role was dealt to.
 */

export interface NightInput {
  /** Player ids in seating order. */
  seats: string[];
  names: Map<string, string>;
  cardsEach: number;
  /** By place. */
  playerCards: Map<string, Card>;
  centerCards: Card[];
  /** What was picked for the card in each place. For the Doppelganger, this is the copied role's action. */
  actions: Map<string, NightAction>;
  copied: Copied | null;
  /** Artifacts that can turn up. */
  artifactPool?: ArtifactType[];
  rng?: () => number;
}

export interface NightOutcome {
  playerCards: Map<string, Card>;
  centerCards: Card[];
  reports: Map<string, ReportEntry[]>;
  nightLog: NightEvent[];
  shieldedPlaces: Set<string>;
  revealedPlaces: Set<string>;
  revealedCenterIndices: Set<number>;
  artifacts: Map<string, ArtifactType>;
}

/** Roles whose Doppelganger acts on the spot. Every other copy acts right after the original. */
const COPY_ACTS_FIRST: RoleType[] = [
  "Sentinel", "AlphaWolf", "MysticWolf", "BodySnatcher", "TheThing", "Seer", "ApprenticeSeer",
  "ParanormalInvestigator", "Robber", "Witch", "Troublemaker", "VillageIdiot", "Drunk",
];

/** "the Seer", but not "the The Thing". */
const theRole = (role: RoleType) => (role === "TheThing" ? "The Thing" : `the ${roleName(role)}`);

const P = (place: string): Slot => `p:${place}`;
const C = (index: number): Slot => `c:${index}`;

export function resolveNight(input: NightInput): NightOutcome {
  return new Night(input).run();
}

interface Actor {
  id: string;
  /** Where the card that acts was dealt. */
  place: string;
  role: RoleType;
  isCopy: boolean;
  action: NightAction;
}

type EntryExtras = Partial<Pick<ReportEntry, "detail" | "cards" | "about" | "moves">>;

class Night {
  private seats: string[];
  private names: Map<string, string>;
  private actions: Map<string, NightAction>;
  private copied: Copied | null;
  /** Every card in front of a player, seat by seat. */
  private places: string[];
  private cardsEach: number;
  private artifactPool: ArtifactType[];
  private rng: () => number;

  private table = new Map<Slot, Card>();
  private centerCount: number;
  private extraWolf: number | null;
  /** What was dealt to each place. Never changes. */
  private dealt = new Map<string, RoleType>();
  /** The card that was dealt to each place, wherever it is now. */
  private ownCard = new Map<string, Card>();
  /** Players who have looked at or moved a card so far. */
  private touched = new Set<string>();

  private shielded = new Set<string>();
  private revealed = new Set<string>();
  private revealedCenter = new Set<number>();
  private artifacts = new Map<string, ArtifactType>();
  private reports = new Map<string, ReportEntry[]>();
  private log: NightEvent[] = [];

  constructor(input: NightInput) {
    this.seats = input.seats;
    this.names = input.names;
    this.actions = input.actions;
    this.copied = input.copied;
    this.artifactPool = input.artifactPool ?? ALL_ARTIFACTS;
    this.rng = input.rng ?? Math.random;
    this.centerCount = input.centerCards.length;
    this.cardsEach = input.cardsEach;
    this.places = allPlaces(this.seats, this.cardsEach);
    const everyCard = [...input.playerCards.values(), ...input.centerCards];
    this.extraWolf = extraWolfIndex(everyCard.map((c) => c.role), this.centerCount);

    for (const place of this.places) {
      const card = { ...input.playerCards.get(place)! };
      this.table.set(P(place), card);
      this.ownCard.set(place, card);
      this.dealt.set(place, card.role);
    }
    for (const id of this.seats) {
      const cards = this.placesOf(id).map((place) => ({ slot: P(place), role: this.dealt.get(place)! }));
      const [first, second] = cards;
      this.reports.set(id, []);
      this.tell(
        id,
        "look",
        second && second.role === first!.role
          ? `You started as ${theRole(second.role)}, twice`
          : `You started as ${this.roleList(cards)}`,
        { cards }
      );
    }
    input.centerCards.forEach((card, i) => this.table.set(C(i), { ...card }));
  }

  run(): NightOutcome {
    const steps: { order: number; go: () => void }[] = [];

    for (const place of this.places) {
      const role = this.dealt.get(place)!;
      if (role === "Doppelganger") {
        steps.push({ order: wakeOrder("Doppelganger"), go: () => this.copyRole(place) });
        const copy = this.copied?.role;
        if (!copy) continue;
        const order = COPY_ACTS_FIRST.includes(copy)
          ? wakeOrder("Doppelganger") + 0.001
          : wakeOrder(copy) + 0.001;
        steps.push({ order, go: () => this.act(this.actor(place, copy, true)) });
      } else {
        steps.push({ order: wakeOrder(role), go: () => this.act(this.actor(place, role, false)) });
      }
    }

    steps.sort((a, b) => a.order - b.order);
    for (const step of steps) step.go();

    for (const id of this.seats) {
      const [start, ...rest] = this.reports.get(id)!;
      if (rest.length === 0) {
        const woke = this.placesOf(id).some((place) => getRoleDefinition(this.dealt.get(place)!).wake);
        start!.detail = woke ? "You had nothing to pick last night." : "You slept all night.";
      }
    }

    return {
      playerCards: new Map(this.places.map((place) => [place, this.table.get(P(place))!])),
      centerCards: Array.from({ length: this.centerCount }, (_, i) => this.table.get(C(i))!),
      reports: this.reports,
      nightLog: this.log,
      shieldedPlaces: this.shielded,
      revealedPlaces: this.revealed,
      revealedCenterIndices: this.revealedCenter,
      artifacts: this.artifacts,
    };
  }

  // ── Helpers ──────────────────────────────────────────────────────────────────

  private actor(place: string, role: RoleType, isCopy: boolean): Actor {
    return { id: ownerOf(place), place, role, isCopy, action: this.actions.get(place) ?? NO_ACTION };
  }

  private name(place: string) {
    return this.names.get(ownerOf(place)) ?? "?";
  }

  private placesOf(id: string) {
    return placesOf(id, this.cardsEach);
  }

  private get twoEach() {
    return this.cardsEach > 1;
  }

  /** "Ana's card", or "Ana's left card" if there are two. `mine` is what to call the player's own. */
  private cardOf(place: string, viewer?: string, mine = "your") {
    const whose = ownerOf(place) === viewer ? mine : `${this.name(place)}'s`;
    return `${whose} ${this.twoEach ? `${sideOf(place)} ` : ""}card`;
  }

  /** Just the player, unless you need to know which of their cards it was. */
  private target(place: string) {
    return this.twoEach ? this.cardOf(place) : this.name(place);
  }

  private list(ids: string[]) {
    return list(ids.map((id) => this.name(id)));
  }

  private centerName(index: number) {
    return index === this.extraWolf ? "the extra center card" : `center card ${index + 1}`;
  }

  private centerNames(centers: number[]) {
    return list(centers.map((c) => this.centerName(c)));
  }

  /** The other players who were dealt a card like this, so nobody hears about a copy or a swap. */
  private dealtTo(test: (role: RoleType) => boolean, except: string) {
    return dealtTo(test, except, this.dealt);
  }

  /** Where exactly those cards were dealt. */
  private placesDealt(test: (role: RoleType) => boolean, except: string) {
    return this.places.filter((p) => ownerOf(p) !== except && test(this.dealt.get(p)!));
  }

  private wasAlien(id: string) {
    return this.placesOf(id).some((place) => looksAlien(this.dealt.get(place)!));
  }

  private neighbors(id: string) {
    return neighborsOf(id, this.seats);
  }

  private look(viewer: string, slot: Slot): SeenCard {
    this.touched.add(viewer);
    return { slot, role: this.table.get(slot)!.role };
  }

  private swap(mover: string, a: Slot, b: Slot): CardMove[] {
    const cardA = this.table.get(a)!;
    this.table.set(a, this.table.get(b)!);
    this.table.set(b, cardA);
    this.touched.add(mover);
    return [
      { from: a, to: b },
      { from: b, to: a },
    ];
  }

  /** Moves every card one place along the ring. */
  private rotate(mover: string, ring: Slot[]): CardMove[] {
    if (ring.length < 2) return [];
    const cards = ring.map((slot) => this.table.get(slot)!);
    this.touched.add(mover);
    return ring.map((from, i) => {
      const to = ring[(i + 1) % ring.length]!;
      this.table.set(to, cards[i]!);
      return { from, to };
    });
  }

  private pickSome<T>(pool: T[], count: number): T[] {
    const left = [...pool];
    return Array.from(
      { length: Math.min(count, left.length) },
      () => left.splice(Math.floor(this.rng() * left.length), 1)[0]!
    );
  }

  private tell(id: string, tone: ReportEntry["tone"], title: string, extras: EntryExtras = {}) {
    this.reports.get(id)!.push({ tone, title, cards: [], about: [], moves: [], ...extras });
  }

  private record(
    actor: Actor,
    text: string,
    extras: Partial<Pick<NightEvent, "looked" | "moves" | "blocked">> = {}
  ) {
    this.log.push({
      actorId: actor.id,
      role: actor.role,
      isCopy: actor.isCopy,
      text: `${this.name(actor.id)} ${text}`,
      looked: [],
      moves: [],
      blocked: false,
      ...extras,
    });
  }

  /** True, and explained to the player, if a shield is in the way. `tried` finishes "You tried to…". */
  private blocked(actor: Actor, targets: string[], tried: string): boolean {
    const hit = targets.find((place) => this.shielded.has(place));
    if (!hit) return false;
    const mine = ownerOf(hit) === actor.id;
    const card = mine && !this.twoEach ? "Your own card" : this.cardOf(hit, actor.id, "Your");
    this.tell(actor.id, "blocked", `You tried to ${tried}`, {
      detail: `${card} is shielded, so nothing happened.`,
      about: [hit],
    });
    this.record(
      actor,
      mine || this.twoEach
        ? `was stopped by the shield on ${this.cardOf(hit, actor.id, this.twoEach ? "their" : "their own")}`
        : `was stopped by ${this.name(hit)}'s shield`,
      { blocked: true }
    );
    return true;
  }

  // ── The Doppelganger's first pick ────────────────────────────────────────────

  private copyRole(place: string) {
    const actor = this.actor(place, "Doppelganger", false);
    const { id } = actor;
    if (!this.copied) {
      this.tell(id, "info", "You copied nobody");
      this.record(actor, "copied nobody");
      return;
    }
    const { from, role } = this.copied;
    const card = this.look(id, P(from));
    this.ownCard.get(place)!.as = role;
    this.tell(id, "look", `You copied ${this.target(from)}`, {
      detail: `You became ${theRole(role)}.`,
      cards: [card],
      about: [from],
    });
    this.record(actor, `copied ${this.target(from)} and became ${theRole(role)}`, {
      looked: [P(from)],
    });
  }

  // ── Every role's action ──────────────────────────────────────────────────────

  private act(actor: Actor) {
    const { id, place, role, action } = actor;
    const target = action.players[0];
    const center = action.centers[0];

    switch (role) {
      case "Oracle": {
        if (!target) return this.didNothing(actor, "You asked nothing");
        const yes = this.wasAlien(target);
        this.tell(id, "info", `You asked if ${this.name(target)} was dealt an alien`, {
          detail: yes ? "The answer is yes." : "The answer is no.",
          about: this.placesOf(target),
        });
        this.record(actor, `asked about ${this.name(target)} and heard "${yes ? "yes" : "no"}"`);
        return;
      }

      case "Sentinel": {
        if (!target) return this.didNothing(actor, "You shielded nobody");
        this.shielded.add(target);
        this.tell(id, "info", `You shielded ${this.target(target)}`, {
          detail: `${this.twoEach ? "It" : "Their card"} can't be looked at or moved.`,
          about: [target],
        });
        this.record(actor, `shielded ${this.target(target)}`);
        return;
      }

      case "Alien":
      case "SyntheticAlien":
      case "BodySnatcher":
      case "Groob":
      case "Zerb":
        return this.alien(actor);

      case "Cow": {
        const tipped = this.neighbors(id).some((n) => this.wasAlien(n));
        this.tell(id, "info", "You checked for aliens next to you", {
          detail: tipped ? "At least one neighbour was dealt an alien." : "No neighbour was dealt an alien.",
          about: this.neighbors(id).flatMap((n) => this.placesOf(n)),
        });
        this.record(actor, tipped ? "was tipped over by an alien next to them" : "wasn't tipped, so no alien sits next to them");
        return;
      }

      case "Werewolf": {
        this.sawTeam(actor);
        this.loneLook(actor);
        return;
      }

      case "AlphaWolf": {
        this.sawTeam(actor);
        this.loneLook(actor);
        if (!target) return;
        const tried = this.twoEach
          ? `swap ${this.cardOf(target)} for the extra Werewolf card`
          : `give ${this.name(target)} the extra Werewolf card`;
        if (this.blocked(actor, [target], tried)) return;
        const moves = this.swap(id, C(this.extraWolf!), P(target));
        this.tell(
          id,
          "move",
          this.twoEach
            ? `You swapped ${this.cardOf(target)} for the extra Werewolf card`
            : `You gave ${this.name(target)} the extra Werewolf card`,
          {
            detail: `${this.twoEach ? "The" : "Their"} old card is in the center now.`,
            about: [target],
            moves,
          }
        );
        this.record(actor, `swapped the extra center card with ${this.twoEach ? this.cardOf(target) : `${this.name(target)}'s`}`, { moves });
        return;
      }

      case "MysticWolf": {
        this.sawTeam(actor);
        if (!target) return this.didNothing(actor, "You looked at nothing");
        return this.lookAtPlayers(actor, [target]);
      }

      case "Minion":
      case "Mason":
        this.sawTeam(actor);
        return;

      case "ApprenticeTanner": {
        const tanners = this.dealtTo((r) => r === "Tanner", id);
        this.tellFound(id, "the Tanner", "it", tanners);
        this.record(actor, tanners.length ? `saw the Tanner: ${this.list(tanners)}` : "saw that nobody is the Tanner");
        return;
      }

      case "Leader": {
        const aliens = this.dealtTo(looksAlien, id);
        this.tellFound(id, "the aliens", "one", aliens);
        this.record(actor, aliens.length ? `saw the aliens: ${this.list(aliens)}` : "saw that nobody is an alien");
        return;
      }

      case "TheThing": {
        if (!target) return this.didNothing(actor, "You tapped nobody");
        this.tell(id, "info", `You tapped ${this.name(target)}`, { about: this.placesOf(target) });
        this.tell(target, "alert", "Something tapped you in the night");
        this.record(actor, `tapped ${this.name(target)}`);
        return;
      }

      case "Seer": {
        if (target) return this.lookAtPlayers(actor, [target]);
        if (action.centers.length) return this.lookAtCenter(actor, action.centers);
        return this.didNothing(actor, "You looked at nothing");
      }

      case "ApprenticeSeer":
      case "Psychic": {
        if (center === undefined) return this.didNothing(actor, "You looked at nothing");
        return this.lookAtCenter(actor, [center]);
      }

      case "ParanormalInvestigator":
        return this.investigate(actor);

      case "Robber": {
        if (!target) return this.didNothing(actor, "You robbed nobody");
        if (this.blocked(actor, [place, target], `rob ${this.target(target)}`)) return;
        const moves = this.swap(id, P(place), P(target));
        const card = this.look(id, P(place));
        this.tell(id, "move", `You robbed ${this.target(target)}`, {
          detail: this.newCard(place, card.role),
          cards: [card],
          about: [target],
          moves,
        });
        this.record(actor, `robbed ${this.target(target)} and got ${theRole(card.role)}`, { moves });
        return;
      }

      case "Witch": {
        if (center === undefined || !target) return this.didNothing(actor, "You left the center alone");
        const card = this.look(id, C(center));
        const self = ownerOf(target) === id;
        const what = this.centerName(center);
        const swapped = `swap ${what} with ${this.cardOf(target, id)}`;
        if (this.shielded.has(target)) {
          this.tell(id, "look", `You looked at ${what}`, {
            detail: `It was ${theRole(card.role)}.`,
            cards: [card],
          });
          this.blocked(
            actor,
            [target],
            this.twoEach ? swapped : self ? "take it" : `give it to ${this.name(target)}`
          );
          return;
        }
        const moves = this.swap(id, C(center), P(target));
        const title = this.twoEach
          ? `You swapped ${what} with ${this.cardOf(target, id)}`
          : self
            ? `You took ${what}`
            : `You gave ${this.name(target)} ${what}`;
        this.tell(id, "move", title, {
          detail: self ? this.newCard(target, card.role) : `It was ${theRole(card.role)}.`,
          // Shown where it landed
          cards: [{ slot: P(target), role: card.role }],
          about: self ? [] : [target],
          moves,
        });
        this.record(
          actor,
          this.twoEach
            ? `swapped ${theRole(card.role)} from the center with ${this.cardOf(target, id, "their")}`
            : `gave ${theRole(card.role)} from the center to ${self ? "themselves" : this.name(target)}`,
          { looked: [C(center)], moves }
        );
        return;
      }

      case "Troublemaker": {
        const other = action.players[1];
        if (!target || !other) return this.didNothing(actor, "You swapped nobody");
        if (this.blocked(actor, [target, other], `swap ${this.target(target)} and ${this.target(other)}`)) return;
        const moves = this.swap(id, P(target), P(other));
        this.tell(id, "move", `You swapped ${this.target(target)} and ${this.target(other)}`, {
          about: [target, other],
          moves,
        });
        this.record(actor, this.twoEach
          ? `swapped ${this.cardOf(target)} and ${this.cardOf(other)}`
          : `swapped ${this.name(target)}'s and ${this.name(other)}'s cards`, { moves });
        return;
      }

      case "VillageIdiot": {
        if (!action.direction) return this.didNothing(actor, "You left the cards alone");
        const loose = this.othersUnshielded(id);
        const stuck = loose.length < this.places.length - this.cardsEach;
        // Left cards and right cards each go around on their own
        const moves = (["left", "right"] as const).flatMap((side) => {
          // The next seat in the list sits to the left
          const ring = loose.filter((p) => sideOf(p) === side).map(P);
          if (action.direction === "right") ring.reverse();
          return this.rotate(id, ring);
        });
        this.tell(id, "move", `You moved everyone's card${this.twoEach ? "s" : ""} one seat to the ${action.direction}`, {
          detail: stuck ? "Shielded cards stayed put, and so did yours." : "Except yours.",
          moves,
        });
        this.record(actor, `moved everyone else's cards one seat to the ${action.direction}`, { moves });
        return;
      }

      case "AuraSeer": {
        const seen = this.seats.filter((p) => p !== id && this.touched.has(p));
        this.tell(id, "info", "You sensed who looked at or moved a card", {
          detail: `${seen.length ? this.list(seen) : "Nobody"} did, before your turn.`,
          about: seen.flatMap((p) => this.placesOf(p)),
        });
        this.record(actor, seen.length ? `sensed that ${this.list(seen)} had touched a card` : "sensed that nobody had touched a card");
        return;
      }

      case "Rascal": {
        const roll = Math.floor(this.rng() * 4);
        const wanted = roll === 0 ? 0 : roll === 3 ? 3 : 2;
        const loose = this.othersUnshielded(id);
        const picked = this.pickSome([...new Set(loose.map(ownerOf))], wanted).map((p) => {
          const cards = loose.filter((q) => ownerOf(q) === p);
          return cards.length > 1 ? this.pickSome(cards, 1)[0]! : cards[0]!;
        });
        if (picked.length < 2) {
          this.tell(id, "info", "You shuffled nobody's cards");
          this.record(actor, "caused no trouble tonight");
          return;
        }
        const moves = this.rotate(id, picked.map(P));
        const whose = this.twoEach
          ? list(picked.map((p) => this.cardOf(p)))
          : `the cards of ${this.list(picked)}`;
        this.tell(id, "move", `You shuffled ${whose}`, {
          detail: picked.length === 2 ? "Those two cards swapped places." : "Each card moved along by one.",
          about: picked,
          moves,
        });
        this.record(actor, `shuffled ${whose}`, { moves });
        return;
      }

      case "Drunk": {
        if (center === undefined) return this.didNothing(actor, "You took nothing");
        const mine = this.cardOf(place, id);
        if (this.blocked(actor, [place], `swap ${mine}`)) return;
        const moves = this.swap(id, P(place), C(center));
        this.tell(id, "move", `You swapped ${mine} with ${this.centerName(center)}`, {
          detail: `You have no idea what ${this.twoEach ? "it is" : "you are"} now.`,
          moves,
        });
        this.record(actor, `swapped ${this.cardOf(place, id, "their")} with ${this.centerName(center)}`, { moves });
        return;
      }

      case "Insomniac": {
        if (this.blocked(actor, [place], `look at ${this.cardOf(place, id)}`)) return;
        const card = this.look(id, P(place));
        const same = card.role === (actor.isCopy ? "Doppelganger" : "Insomniac");
        this.tell(id, "look", this.twoEach ? `You looked at ${this.cardOf(place, id)}` : "You looked at your own card", {
          detail: same ? "It hasn't changed." : this.newCard(place, card.role),
          cards: [card],
        });
        this.record(actor, `checked ${this.cardOf(place, id, "their")} and saw ${theRole(card.role)}`, { looked: [P(place)] });
        return;
      }

      case "Squire":
        this.sawTeam(actor);
        return this.lookAtPlayers(actor, this.placesDealt(teamFor(role)!.has, id));

      case "Beholder": {
        const isSeer = (r: RoleType) => r === "Seer" || r === "ApprenticeSeer";
        const seers = this.dealtTo(isSeer, id);
        this.tellFound(id, "the Seers", "one", seers);
        this.record(actor, seers.length ? `saw the seers: ${this.list(seers)}` : "saw that no player is a Seer");
        return this.lookAtPlayers(actor, this.placesDealt(isSeer, id));
      }

      case "Revealer": {
        if (!target) return this.didNothing(actor, "You revealed nobody");
        if (this.blocked(actor, [target], `turn over ${this.cardOf(target)}`)) return;
        const card = this.look(id, P(target));
        const hide = isWerewolf(card.role) || card.role === "Tanner";
        if (!hide) this.revealed.add(target);
        this.tell(id, "look", `You turned over ${this.cardOf(target)}`, {
          detail: `It was ${theRole(card.role)}. ${
            hide ? "You turned it back face down, so only you know." : "It stays face up for everybody."
          }`,
          cards: [card],
          about: [target],
        });
        const seen = this.twoEach ? `${this.cardOf(target)}, ${theRole(card.role)}` : `${this.name(target)}'s ${roleName(card.role)}`;
        this.record(actor, `turned over ${seen}${hide ? ", then hid it again" : ""}`, {
          looked: [P(target)],
        });
        return;
      }

      case "Exposer": {
        if (!action.centers.length) return this.didNothing(actor, "You exposed nothing");
        const cards = action.centers.map((c) => this.look(id, C(c)));
        action.centers.forEach((c) => this.revealedCenter.add(c));
        this.tell(id, "look", `You turned over ${this.centerNames(action.centers)}`, {
          detail: `${this.itWas(cards)} Everybody can see ${cards.length === 1 ? "it" : "them"}.`,
          cards,
        });
        this.record(actor, `turned over ${this.roleList(cards)} in the center`, { looked: cards.map((c) => c.slot) });
        return;
      }

      case "Empath":
        return this.lookAtPlayers(actor, this.neighbors(id).flatMap((n) => this.placesOf(n)));

      case "Curator": {
        if (!target) return this.didNothing(actor, "You gave nothing away");
        const self = target === id;
        const tried = self ? "keep an artifact" : `give ${this.name(target)} an artifact`;
        const cards = this.placesOf(target);
        // An artifact is for the whole player, so one free card is enough
        if (cards.every((p) => this.shielded.has(p)) && this.blocked(actor, cards, tried)) return;
        if (this.artifacts.has(target)) {
          this.tell(id, "blocked", `You tried to give ${self ? "yourself" : this.name(target)} an artifact`, {
            detail: `${self ? "You" : "They"} already had one, so nothing happened.`,
            about: this.placesOf(target),
          });
          this.record(actor, `couldn't give ${this.name(target)} a second artifact`, { blocked: true });
          return;
        }
        const taken = [...this.artifacts.values()];
        const [artifact] = this.pickSome(this.artifactPool.filter((a) => !taken.includes(a)), 1);
        if (!artifact) return;
        this.artifacts.set(target, artifact);
        this.tell(id, "info", self ? "You kept an artifact for yourself" : `You gave ${this.name(target)} an artifact`, {
          detail: self ? "You'll find out what it does in the day." : "Only they will know what it does.",
          about: self ? [] : this.placesOf(target),
        });
        this.record(actor, `gave ${self ? "themselves" : this.name(target)} an artifact`);
        return;
      }

      case "Blob": {
        const parts = this.neighbors(id);
        this.record(actor, `absorbed ${this.list(parts)}`);
        return;
      }

      case "Mortician": {
        if (!action.players.length) return this.didNothing(actor, "You looked at nothing");
        return this.lookAtPlayers(actor, action.players);
      }

      case "Doppelganger":
      case "DreamWolf":
      case "Villager":
      case "Tanner":
      case "Hunter":
      case "Bodyguard":
      case "Cursed":
      case "Prince":
        return;
    }
  }

  // ── Shared pieces ────────────────────────────────────────────────────────────

  /** Everybody else's cards that can be moved. */
  private othersUnshielded(id: string) {
    return this.places.filter((p) => ownerOf(p) !== id && !this.shielded.has(p));
  }

  private roleList(cards: SeenCard[]) {
    return list(cards.map((c) => theRole(c.role)));
  }

  private didNothing(actor: Actor, title: string) {
    this.tell(actor.id, "info", title);
    this.record(actor, "chose to do nothing");
  }

  /** For roles that find out who was dealt something. */
  private tellFound(id: string, what: string, it: "it" | "one", found: string[]) {
    this.tell(id, "info", `You looked for ${what}`, {
      // With two cards, one of them may well be what you're looking for
      detail: `${found.length ? this.list(found) : this.twoEach ? "Nobody else" : "Nobody"} ${found.length > 1 ? "were" : "was"} dealt ${it}.`,
      about: found.flatMap((p) => this.placesOf(p)),
    });
  }

  /** Goes by the card itself. If it secretly counts as something else, they can't tell. */
  private newCard(place: string, role: RoleType) {
    const copy = role === "Doppelganger" ? ` ${this.twoEach ? "It counts as" : "You are"} whatever it copied.` : "";
    return `${this.cardOf(place, ownerOf(place), "Your")} is now ${theRole(role)}.${copy}`;
  }

  private itWas(cards: SeenCard[]) {
    return `${cards.length === 1 ? "It was" : "They were"} ${this.roleList(cards)}.`;
  }

  private lookAtPlayers(actor: Actor, targets: string[]) {
    for (const target of targets) {
      if (this.blocked(actor, [target], `look at ${this.cardOf(target)}`)) continue;
      const card = this.look(actor.id, P(target));
      this.tell(actor.id, "look", `You looked at ${this.cardOf(target)}`, {
        detail: this.itWas([card]),
        cards: [card],
        about: [target],
      });
      this.record(actor, `looked at ${this.cardOf(target)}: ${theRole(card.role)}`, {
        looked: [P(target)],
      });
    }
  }

  private lookAtCenter(actor: Actor, centers: number[]) {
    const cards = centers.map((c) => this.look(actor.id, C(c)));
    this.tell(actor.id, "look", `You looked at ${this.centerNames(centers)}`, { detail: this.itWas(cards), cards });
    this.record(actor, `looked at the center: ${this.roleList(cards)}`, { looked: cards.map((c) => c.slot) });
  }

  /** Only for the replay. The player was told before picking, so the morning doesn't repeat it. */
  private sawTeam(actor: Actor) {
    const others = teammatesOf(actor.id, actor.role, this.dealt)!;
    this.record(actor, others.length ? `saw who was with them: ${this.list(others)}` : "saw that nobody was with them");
  }

  /** The only werewolf or alien may look at a center card. Nobody else is offered the pick. */
  private loneLook(actor: Actor) {
    const center = actor.action.centers[0];
    if (center !== undefined) this.lookAtCenter(actor, [center]);
  }

  private alien(actor: Actor) {
    const { id, place, role, action } = actor;

    this.sawTeam(actor);
    if (role === "Alien") this.loneLook(actor);

    if (role === "Groob" || role === "Zerb") {
      const rival: RoleType = role === "Groob" ? "Zerb" : "Groob";
      const rivals = this.dealtTo((r) => r === rival, id);
      this.tellFound(id, rival, "it", rivals);
    }

    if (role === "BodySnatcher") {
      const target = action.players[0];
      if (!target) return;
      if (this.blocked(actor, [place, target], `snatch ${this.cardOf(target)}`)) return;
      const moves = this.swap(id, P(place), P(target));
      this.table.get(P(place))!.as = "Alien";
      const card = this.look(id, P(place));
      this.tell(id, "move", `You snatched ${this.cardOf(target)}`, {
        detail: `${this.cardOf(place, id, "Your")} is now ${theRole(card.role)}, but it counts as an alien. So does the one you left behind.`,
        cards: [card],
        about: [target],
        moves,
      });
      const snatched = this.twoEach ? `${this.cardOf(target)}, ${theRole(card.role)}` : `${this.name(target)}'s ${roleName(card.role)}`;
      this.record(actor, `snatched ${snatched}. Both cards are aliens now`, { moves });
    }
  }

  private investigate(actor: Actor) {
    const { id, place, action } = actor;
    if (!action.players.length) return this.didNothing(actor, "You looked at nothing");
    for (const target of action.players) {
      this.lookAtPlayers(actor, [target]);
      if (this.shielded.has(target)) continue;
      const seen = this.table.get(P(target))!.role;
      const becomes: RoleType | null = isWerewolf(seen) ? "Werewolf" : seen === "Tanner" ? "Tanner" : null;
      if (!becomes) continue;
      // Their own card changes, wherever it is by now. A snatched card stays an alien.
      const own = this.ownCard.get(place)!;
      if (own.as !== "Alien") own.as = becomes;
      this.tell(id, "alert", `You became a ${becomes}`, {
        detail: "So you stopped investigating.",
      });
      this.record(actor, `became a ${becomes}`);
      return;
    }
  }
}
