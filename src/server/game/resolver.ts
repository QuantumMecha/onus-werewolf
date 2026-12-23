import type {
  ArtifactType,
  Card,
  CardMove,
  NightAction,
  NightEvent,
  ReportEntry,
  RoleType,
  SeenCard,
  Slot,
} from "../store/types";
import { list } from "../../lib/list";
import { NO_ACTION, neighborsOf, teammatesOf } from "./actions";
import { ALL_ARTIFACTS, getRoleDefinition, isWerewolf, looksAlien, roleName, wakeOrder } from "./roles";

/**
 * Everybody picks their action at the same time. This plays those picks out one
 * after another in the official night order, so the outcome is exactly what it
 * would have been if the roles had been called one by one.
 *
 * A morning report only ever holds what the player started as, what they did,
 * and what that taught them. Nothing done to a player by somebody else goes in,
 * except The Thing's tap, because being felt is all that role does.
 */

export interface NightInput {
  /** Player ids in seating order. */
  seats: string[];
  names: Map<string, string>;
  playerCards: Map<string, Card>;
  centerCards: Card[];
  /** What each player picked. For the Doppelganger, this is the copied role's action. */
  actions: Map<string, NightAction>;
  copied: { copierId: string; playerId: string; role: RoleType } | null;
  /** Artifacts that can turn up. */
  artifactPool?: ArtifactType[];
  rng?: () => number;
}

export interface NightOutcome {
  playerCards: Map<string, Card>;
  centerCards: Card[];
  reports: Map<string, ReportEntry[]>;
  nightLog: NightEvent[];
  shieldedPlayerIds: Set<string>;
  revealedPlayerIds: Set<string>;
  revealedCenterIndices: Set<number>;
  artifacts: Map<string, ArtifactType>;
}

/** Roles whose Doppelganger acts on the spot. Every other copy acts right after the original. */
const COPY_ACTS_FIRST: RoleType[] = [
  "Sentinel", "AlphaWolf", "MysticWolf", "BodySnatcher", "TheThing", "Seer", "ApprenticeSeer",
  "ParanormalInvestigator", "Robber", "Witch", "Troublemaker", "VillageIdiot", "Drunk",
];

export const EXTRA_WOLF = 3;

/** "the Seer", but not "the The Thing". */
const theRole = (role: RoleType) => (role === "TheThing" ? "The Thing" : `the ${roleName(role)}`);

const P = (id: string): Slot => `p:${id}`;
const C = (index: number): Slot => `c:${index}`;

export function resolveNight(input: NightInput): NightOutcome {
  return new Night(input).run();
}

interface Actor {
  id: string;
  role: RoleType;
  isCopy: boolean;
  action: NightAction;
}

type EntryExtras = Partial<Pick<ReportEntry, "detail" | "cards" | "people" | "moves">>;

class Night {
  private seats: string[];
  private names: Map<string, string>;
  private actions: Map<string, NightAction>;
  private copied: NightInput["copied"];
  private artifactPool: ArtifactType[];
  private rng: () => number;

  private table = new Map<Slot, Card>();
  private centerCount: number;
  /** Who each player was dealt. Never changes. */
  private dealt = new Map<string, RoleType>();
  /** The card each player was dealt, wherever it is now. */
  private ownCard = new Map<string, Card>();
  /** Players who have looked at or moved a card so far. */
  private touched = new Set<string>();

  private shielded = new Set<string>();
  private revealedPlayers = new Set<string>();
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

    for (const id of this.seats) {
      const card = { ...input.playerCards.get(id)! };
      this.table.set(P(id), card);
      this.ownCard.set(id, card);
      this.dealt.set(id, card.role);
      this.reports.set(id, []);
      this.tell(id, "look", `You started as ${theRole(card.role)}`, {
        cards: [{ slot: P(id), role: card.role }],
      });
    }
    input.centerCards.forEach((card, i) => this.table.set(C(i), { ...card }));
  }

  run(): NightOutcome {
    const steps: { order: number; go: () => void }[] = [];

    for (const id of this.seats) {
      const role = this.dealt.get(id)!;
      if (role === "Doppelganger") {
        steps.push({ order: wakeOrder("Doppelganger"), go: () => this.copyRole(id) });
        const copy = this.copied?.role;
        if (!copy) continue;
        const order = COPY_ACTS_FIRST.includes(copy)
          ? wakeOrder("Doppelganger") + 0.001
          : wakeOrder(copy) + 0.001;
        steps.push({ order, go: () => this.act(this.actor(id, copy, true)) });
      } else {
        steps.push({ order: wakeOrder(role), go: () => this.act(this.actor(id, role, false)) });
      }
    }

    steps.sort((a, b) => a.order - b.order);
    for (const step of steps) step.go();

    for (const id of this.seats) {
      const [start, ...rest] = this.reports.get(id)!;
      if (rest.length === 0) {
        const { wake } = getRoleDefinition(this.dealt.get(id)!);
        start!.detail = wake ? "You had nothing to pick last night." : "You slept all night.";
      }
    }

    return {
      playerCards: new Map(this.seats.map((id) => [id, this.table.get(P(id))!])),
      centerCards: Array.from({ length: this.centerCount }, (_, i) => this.table.get(C(i))!),
      reports: this.reports,
      nightLog: this.log,
      shieldedPlayerIds: this.shielded,
      revealedPlayerIds: this.revealedPlayers,
      revealedCenterIndices: this.revealedCenter,
      artifacts: this.artifacts,
    };
  }

  // ── Helpers ──────────────────────────────────────────────────────────────────

  private actor(id: string, role: RoleType, isCopy: boolean): Actor {
    return { id, role, isCopy, action: this.actions.get(id) ?? NO_ACTION };
  }

  private name(id: string) {
    return this.names.get(id) ?? "?";
  }

  private list(ids: string[]) {
    return list(ids.map((id) => this.name(id)));
  }

  private centerName(index: number) {
    return index === EXTRA_WOLF ? "the extra center card" : `center card ${index + 1}`;
  }

  private centerNames(centers: number[]) {
    return list(centers.map((c) => this.centerName(c)));
  }

  /** Goes by the cards as they were dealt, so nobody hears about a copy or a swap. */
  private dealtTo(test: (role: RoleType) => boolean, except: string) {
    return this.seats.filter((id) => id !== except && test(this.dealt.get(id)!));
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
    this.reports.get(id)!.push({ tone, title, cards: [], people: [], moves: [], ...extras });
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
    const hit = targets.find((id) => this.shielded.has(id));
    if (!hit) return false;
    const mine = hit === actor.id;
    this.tell(actor.id, "blocked", `You tried to ${tried}`, {
      detail: `${mine ? "Your own" : `${this.name(hit)}'s`} card is shielded, so nothing happened.`,
      people: [hit],
    });
    this.record(actor, mine ? "was stopped by the shield on their own card" : `was stopped by ${this.name(hit)}'s shield`, {
      blocked: true,
    });
    return true;
  }

  // ── The Doppelganger's first pick ────────────────────────────────────────────

  private copyRole(id: string) {
    const actor = this.actor(id, "Doppelganger", false);
    if (!this.copied) {
      this.tell(id, "info", "You copied nobody");
      this.record(actor, "copied nobody");
      return;
    }
    const { playerId, role } = this.copied;
    const card = this.look(id, P(playerId));
    this.ownCard.get(id)!.as = role;
    this.tell(id, "look", `You copied ${this.name(playerId)}`, {
      detail: `You became ${theRole(role)}.`,
      cards: [card],
      people: [playerId],
    });
    this.record(actor, `copied ${this.name(playerId)} and became ${theRole(role)}`, {
      looked: [P(playerId)],
    });
  }

  // ── Every role's action ──────────────────────────────────────────────────────

  private act(actor: Actor) {
    const { id, role, action } = actor;
    const target = action.players[0];
    const center = action.centers[0];

    switch (role) {
      case "Oracle": {
        if (!target) return this.didNothing(actor, "You asked nothing");
        const yes = looksAlien(this.dealt.get(target)!);
        this.tell(id, "info", `You asked if ${this.name(target)} was dealt an alien`, {
          detail: yes ? "The answer is yes." : "The answer is no.",
          people: [target],
        });
        this.record(actor, `asked about ${this.name(target)} and heard "${yes ? "yes" : "no"}"`);
        return;
      }

      case "Sentinel": {
        if (!target) return this.didNothing(actor, "You shielded nobody");
        this.shielded.add(target);
        this.tell(id, "info", `You shielded ${this.name(target)}`, {
          detail: "Their card can't be looked at or moved.",
          people: [target],
        });
        this.record(actor, `shielded ${this.name(target)}`);
        return;
      }

      case "Alien":
      case "SyntheticAlien":
      case "BodySnatcher":
      case "Groob":
      case "Zerb":
        return this.alien(actor);

      case "Cow": {
        const tipped = this.neighbors(id).some((n) => looksAlien(this.dealt.get(n)!));
        this.tell(id, "info", "You checked for aliens next to you", {
          detail: tipped ? "At least one neighbour was dealt an alien." : "No neighbour was dealt an alien.",
          people: this.neighbors(id),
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
        if (this.blocked(actor, [target], `give ${this.name(target)} the extra Werewolf card`)) return;
        const moves = this.swap(id, C(EXTRA_WOLF), P(target));
        this.tell(id, "move", `You gave ${this.name(target)} the extra Werewolf card`, {
          detail: "Their old card is in the center now.",
          people: [target],
          moves,
        });
        this.record(actor, `swapped the extra center card with ${this.name(target)}'s`, { moves });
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
        this.tell(id, "info", `You tapped ${this.name(target)}`, { people: [target] });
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
        if (this.blocked(actor, [id, target], `rob ${this.name(target)}`)) return;
        const moves = this.swap(id, P(id), P(target));
        const card = this.look(id, P(id));
        this.tell(id, "move", `You robbed ${this.name(target)}`, {
          detail: this.newCard(card.role),
          cards: [card],
          people: [target],
          moves,
        });
        this.record(actor, `robbed ${this.name(target)} and got ${theRole(card.role)}`, { moves });
        return;
      }

      case "Witch": {
        if (center === undefined || !target) return this.didNothing(actor, "You left the center alone");
        const card = this.look(id, C(center));
        const self = target === id;
        if (this.shielded.has(target)) {
          this.tell(id, "look", `You looked at ${this.centerName(center)}`, {
            detail: `It was ${theRole(card.role)}.`,
            cards: [card],
          });
          this.blocked(actor, [target], self ? "take it" : `give it to ${this.name(target)}`);
          return;
        }
        const moves = this.swap(id, C(center), P(target));
        this.tell(id, "move", self ? `You took ${this.centerName(center)}` : `You gave ${this.name(target)} ${this.centerName(center)}`, {
          detail: self ? this.newCard(card.role) : `It was ${theRole(card.role)}.`,
          // Shown where it landed
          cards: [{ slot: P(target), role: card.role }],
          people: self ? [] : [target],
          moves,
        });
        this.record(actor, `gave ${theRole(card.role)} from the center to ${self ? "themselves" : this.name(target)}`, {
          looked: [C(center)],
          moves,
        });
        return;
      }

      case "Troublemaker": {
        const other = action.players[1];
        if (!target || !other) return this.didNothing(actor, "You swapped nobody");
        if (this.blocked(actor, [target, other], `swap ${this.name(target)} and ${this.name(other)}`)) return;
        const moves = this.swap(id, P(target), P(other));
        this.tell(id, "move", `You swapped ${this.name(target)} and ${this.name(other)}`, {
          people: [target, other],
          moves,
        });
        this.record(actor, `swapped ${this.name(target)}'s and ${this.name(other)}'s cards`, { moves });
        return;
      }

      case "VillageIdiot": {
        if (!action.direction) return this.didNothing(actor, "You left the cards alone");
        // The next seat in the list sits to the left
        const ring = this.othersUnshielded(id).map(P);
        const stuck = ring.length < this.seats.length - 1;
        if (action.direction === "right") ring.reverse();
        const moves = this.rotate(id, ring);
        this.tell(id, "move", `You moved everyone's card one seat to the ${action.direction}`, {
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
          people: seen,
        });
        this.record(actor, seen.length ? `sensed that ${this.list(seen)} had touched a card` : "sensed that nobody had touched a card");
        return;
      }

      case "Rascal": {
        const roll = Math.floor(this.rng() * 4);
        const wanted = roll === 0 ? 0 : roll === 3 ? 3 : 2;
        const picked = this.pickSome(this.othersUnshielded(id), wanted);
        if (picked.length < 2) {
          this.tell(id, "info", "You shuffled nobody's cards");
          this.record(actor, "caused no trouble tonight");
          return;
        }
        const moves = this.rotate(id, picked.map(P));
        this.tell(id, "move", `You shuffled the cards of ${this.list(picked)}`, {
          detail: picked.length === 2 ? "Those two cards swapped places." : "Each card moved along by one.",
          people: picked,
          moves,
        });
        this.record(actor, `shuffled the cards of ${this.list(picked)}`, { moves });
        return;
      }

      case "Drunk": {
        if (center === undefined) return this.didNothing(actor, "You took nothing");
        if (this.blocked(actor, [id], "swap your card")) return;
        const moves = this.swap(id, P(id), C(center));
        this.tell(id, "move", `You swapped your card with ${this.centerName(center)}`, {
          detail: "You have no idea what you are now.",
          moves,
        });
        this.record(actor, `swapped their card with ${this.centerName(center)}`, { moves });
        return;
      }

      case "Insomniac": {
        if (this.blocked(actor, [id], "look at your card")) return;
        const card = this.look(id, P(id));
        const same = card.role === (actor.isCopy ? "Doppelganger" : "Insomniac");
        this.tell(id, "look", "You looked at your own card", {
          detail: same ? "It hasn't changed." : this.newCard(card.role),
          cards: [card],
        });
        this.record(actor, `checked their card and saw ${theRole(card.role)}`, { looked: [P(id)] });
        return;
      }

      case "Squire":
        return this.lookAtPlayers(actor, this.sawTeam(actor));

      case "Beholder": {
        const seers = this.dealtTo((r) => r === "Seer" || r === "ApprenticeSeer", id);
        this.tellFound(id, "the Seers", "one", seers);
        this.record(actor, seers.length ? `saw the seers: ${this.list(seers)}` : "saw that no player is a Seer");
        return this.lookAtPlayers(actor, seers);
      }

      case "Revealer": {
        if (!target) return this.didNothing(actor, "You revealed nobody");
        if (this.blocked(actor, [target], `turn over ${this.name(target)}'s card`)) return;
        const card = this.look(id, P(target));
        const hide = isWerewolf(card.role) || card.role === "Tanner";
        if (!hide) this.revealedPlayers.add(target);
        this.tell(id, "look", `You turned over ${this.name(target)}'s card`, {
          detail: `It was ${theRole(card.role)}. ${
            hide ? "You turned it back face down, so only you know." : "It stays face up for everybody."
          }`,
          cards: [card],
          people: [target],
        });
        this.record(actor, `turned over ${this.name(target)}'s ${roleName(card.role)}${hide ? ", then hid it again" : ""}`, {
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
        return this.lookAtPlayers(actor, this.neighbors(id));

      case "Curator": {
        if (!target) return this.didNothing(actor, "You gave nothing away");
        const self = target === id;
        if (this.blocked(actor, [target], self ? "keep an artifact" : `give ${this.name(target)} an artifact`)) return;
        if (this.artifacts.has(target)) {
          this.tell(id, "blocked", `You tried to give ${self ? "yourself" : this.name(target)} an artifact`, {
            detail: `${self ? "You" : "They"} already had one, so nothing happened.`,
            people: [target],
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
          people: self ? [] : [target],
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

  private othersUnshielded(id: string) {
    return this.seats.filter((p) => p !== id && !this.shielded.has(p));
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
      detail: `${found.length ? this.list(found) : "Nobody"} ${found.length > 1 ? "were" : "was"} dealt ${it}.`,
      people: found,
    });
  }

  /** Goes by the card itself. If it secretly counts as something else, they can't tell. */
  private newCard(role: RoleType) {
    const copy = role === "Doppelganger" ? " You are whatever it copied." : "";
    return `Your card is now ${theRole(role)}.${copy}`;
  }

  private itWas(cards: SeenCard[]) {
    return `${cards.length === 1 ? "It was" : "They were"} ${this.roleList(cards)}.`;
  }

  private lookAtPlayers(actor: Actor, targets: string[]) {
    for (const target of targets) {
      if (this.blocked(actor, [target], `look at ${this.name(target)}'s card`)) continue;
      const card = this.look(actor.id, P(target));
      this.tell(actor.id, "look", `You looked at ${this.name(target)}'s card`, {
        detail: this.itWas([card]),
        cards: [card],
        people: [target],
      });
      this.record(actor, `looked at ${this.name(target)}'s card: ${theRole(card.role)}`, {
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
  private sawTeam(actor: Actor): string[] {
    const others = teammatesOf(actor.id, actor.role, this.dealt)!;
    this.record(actor, others.length ? `saw who was with them: ${this.list(others)}` : "saw that nobody was with them");
    return others;
  }

  /** The only werewolf or alien may look at a center card. Nobody else is offered the pick. */
  private loneLook(actor: Actor) {
    const center = actor.action.centers[0];
    if (center !== undefined) this.lookAtCenter(actor, [center]);
  }

  private alien(actor: Actor) {
    const { id, role, action } = actor;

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
      if (this.blocked(actor, [id, target], `snatch ${this.name(target)}'s card`)) return;
      const moves = this.swap(id, P(id), P(target));
      this.table.get(P(id))!.as = "Alien";
      const card = this.look(id, P(id));
      this.tell(id, "move", `You snatched ${this.name(target)}'s card`, {
        detail: `Your card is now ${theRole(card.role)}, but it counts as an alien. So does the one you left behind.`,
        cards: [card],
        people: [target],
        moves,
      });
      this.record(actor, `snatched ${this.name(target)}'s ${roleName(card.role)}. Both cards are aliens now`, { moves });
    }
  }

  private investigate(actor: Actor) {
    const { id, action } = actor;
    if (!action.players.length) return this.didNothing(actor, "You looked at nothing");
    for (const target of action.players) {
      this.lookAtPlayers(actor, [target]);
      if (this.shielded.has(target)) continue;
      const seen = this.table.get(P(target))!.role;
      const becomes: RoleType | null = isWerewolf(seen) ? "Werewolf" : seen === "Tanner" ? "Tanner" : null;
      if (!becomes) continue;
      // Their own card changes, wherever it is by now. A snatched card stays an alien.
      const own = this.ownCard.get(id)!;
      if (own.as !== "Alien") own.as = becomes;
      this.tell(id, "alert", `You became a ${becomes}`, {
        detail: "So you stopped investigating.",
      });
      this.record(actor, `became a ${becomes}`);
      return;
    }
  }
}
