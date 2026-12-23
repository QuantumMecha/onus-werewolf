import type { NightAction, RoleType, TeamType } from "../store/types";
import { isWerewolf, looksAlien } from "./roles";

/**
 * What each role gets to pick at night.
 *
 * The browser uses this to decide what can be tapped and the server uses it to
 * check what came in, so the two can never disagree.
 */
export interface ActionSpec {
  prompt: string;
  hint?: string;
  /** Every combination of picks that counts as a finished action. */
  choices: { players?: number; centers?: number }[];
  who: "others" | "anyone" | "neighbors";
  /** Pick left or right instead of cards. */
  direction?: boolean;
  /** Label for the skip button, when the role may do nothing. */
  skip?: string;
}

const LATER = "You'll see it in the morning.";

const SPECS: Partial<Record<RoleType, ActionSpec>> = {
  Doppelganger: {
    prompt: "Pick a player to copy",
    hint: "You become their role straight away.",
    choices: [{ players: 1 }],
    who: "others",
  },
  Oracle: {
    prompt: "Pick a player to ask about",
    hint: "Were they dealt an alien? You'll get your answer in the morning.",
    choices: [{ players: 1 }],
    who: "others",
    skip: "Ask nothing",
  },
  Sentinel: {
    prompt: "Pick a player to shield",
    hint: "Their card can't be looked at or moved tonight.",
    choices: [{ players: 1 }],
    who: "others",
    skip: "Shield nobody",
  },
  Alien: {
    prompt: "Pick a center card to look at",
    hint: `You get to, because you're the only alien. ${LATER}`,
    choices: [{ centers: 1 }],
    who: "others",
    skip: "Don't look",
  },
  BodySnatcher: {
    prompt: "Pick a player to snatch a card from",
    hint: "You swap cards, and both become aliens. You'll see what you took in the morning.",
    choices: [{ players: 1 }],
    who: "others",
  },
  Werewolf: {
    prompt: "Pick a center card to look at",
    hint: `You get to, because you're the only werewolf. ${LATER}`,
    choices: [{ centers: 1 }],
    who: "others",
    skip: "Don't look",
  },
  AlphaWolf: {
    prompt: "Pick a player to turn into a werewolf",
    hint: "They get the extra Werewolf card from the center.",
    choices: [{ players: 1 }],
    who: "others",
  },
  MysticWolf: {
    prompt: "Pick a player's card to look at",
    hint: LATER,
    choices: [{ players: 1 }],
    who: "others",
    skip: "Don't look",
  },
  TheThing: {
    prompt: "Pick a neighbour to tap",
    hint: "They'll know something touched them, but not what.",
    choices: [{ players: 1 }],
    who: "neighbors",
    skip: "Tap nobody",
  },
  Seer: {
    prompt: "Pick one player's card, or two center cards",
    hint: LATER,
    choices: [{ players: 1 }, { centers: 2 }],
    who: "others",
    skip: "Don't look",
  },
  ApprenticeSeer: {
    prompt: "Pick a center card to look at",
    hint: LATER,
    choices: [{ centers: 1 }],
    who: "others",
    skip: "Don't look",
  },
  Psychic: {
    prompt: "Pick a center card to look at",
    hint: LATER,
    choices: [{ centers: 1 }],
    who: "others",
    skip: "Don't look",
  },
  ParanormalInvestigator: {
    prompt: "Pick one or two players to investigate",
    hint: "In that order. If the first is a werewolf or Tanner, you become one and stop there.",
    choices: [{ players: 1 }, { players: 2 }],
    who: "others",
    skip: "Don't look",
  },
  Robber: {
    prompt: "Pick a player to rob",
    hint: "You swap cards. You'll see your new card in the morning.",
    choices: [{ players: 1 }],
    who: "others",
    skip: "Rob nobody",
  },
  Witch: {
    prompt: "Pick a center card, and a player to give it to",
    hint: "You can give it to yourself. You'll see what it was in the morning.",
    choices: [{ players: 1, centers: 1 }],
    who: "anyone",
    skip: "Leave it alone",
  },
  Troublemaker: {
    prompt: "Pick two players to swap",
    hint: "Neither of them will know.",
    choices: [{ players: 2 }],
    who: "others",
    skip: "Swap nobody",
  },
  VillageIdiot: {
    prompt: "Which way should everyone else's cards move?",
    hint: "Each card moves one seat. Yours stays put.",
    choices: [],
    who: "others",
    direction: true,
    skip: "Leave them",
  },
  Drunk: {
    prompt: "Pick a center card to swap with yours",
    hint: "You won't find out what you became until the game is over.",
    choices: [{ centers: 1 }],
    who: "others",
  },
  Revealer: {
    prompt: "Pick a player's card to turn face up",
    hint: "Werewolves and Tanners get turned back down. Only you'll know.",
    choices: [{ players: 1 }],
    who: "others",
    skip: "Reveal nobody",
  },
  Exposer: {
    prompt: "Pick up to three center cards to turn face up",
    hint: "Everybody sees them in the morning.",
    choices: [{ centers: 1 }, { centers: 2 }, { centers: 3 }],
    who: "others",
    skip: "Expose nothing",
  },
  Curator: {
    prompt: "Pick a player to give an artifact to",
    hint: "It's a random one, and only they will see what it is.",
    choices: [{ players: 1 }],
    who: "anyone",
    skip: "Give nothing",
  },
  Mortician: {
    prompt: "Pick one or both neighbours to look at",
    hint: LATER,
    choices: [{ players: 1 }, { players: 2 }],
    who: "neighbors",
    skip: "Don't look",
  },
};

export const NO_ACTION: NightAction = { players: [], centers: [] };

export function neighborsOf(playerId: string, seats: string[]): string[] {
  const i = seats.indexOf(playerId);
  if (i === -1) return [];
  const left = seats[(i + 1) % seats.length]!;
  const right = seats[(i - 1 + seats.length) % seats.length]!;
  return [...new Set([left, right])].filter((id) => id !== playerId);
}

export interface ActionContext {
  playerId: string;
  /** All player ids, in seating order. */
  seats: string[];
  centerCount: number;
  /** Players who can't be picked. */
  exclude?: string[];
}

export function allowedTargets(spec: ActionSpec, ctx: ActionContext): string[] {
  const pool =
    spec.who === "neighbors"
      ? neighborsOf(ctx.playerId, ctx.seats)
      : spec.who === "anyone"
        ? ctx.seats
        : ctx.seats.filter((id) => id !== ctx.playerId);
  return pool.filter((id) => !ctx.exclude?.includes(id));
}

/** The players a role is told about at the start of the night. */
export interface Team {
  has: (role: RoleType) => boolean;
  color: TeamType;
  /** The label under each of their names. */
  tag: string;
  one: string;
  many: string;
  none: string;
  noneDetail?: string;
}

const WOLVES: Team = {
  has: isWerewolf,
  color: "werewolf",
  tag: "Werewolf",
  one: "Your fellow werewolf",
  many: "Your fellow werewolves",
  none: "You're the only werewolf",
};

const WOLF_FRIENDS: Team = {
  ...WOLVES,
  one: "The werewolf",
  many: "The werewolves",
  none: "No player is a werewolf",
  noneDetail: "You win if somebody else dies.",
};

const ALIENS: Team = {
  has: looksAlien,
  color: "alien",
  tag: "Alien",
  one: "Your fellow alien",
  many: "Your fellow aliens",
  none: "You're the only alien",
};

const MASONS: Team = {
  has: (role) => role === "Mason",
  color: "village",
  tag: "Mason",
  one: "The other Mason",
  many: "The other Masons",
  none: "You're the only Mason",
  noneDetail: "The other Mason card is in the center.",
};

/** Null for roles that aren't told about anybody, like the Dream Wolf, who sleeps. */
export function teamFor(role: RoleType): Team | null {
  if (role === "Werewolf" || role === "AlphaWolf" || role === "MysticWolf") return WOLVES;
  if (role === "Minion" || role === "Squire") return WOLF_FRIENDS;
  if (role === "Mason") return MASONS;
  return looksAlien(role) ? ALIENS : null;
}

/**
 * Who a player is told is on their team, going by the cards as they were dealt.
 * Everybody learns this before picking, so nothing that happens during the
 * night can change it. Null for roles that aren't told.
 */
export function teammatesOf(
  playerId: string,
  role: RoleType,
  dealt: Map<string, RoleType>
): string[] | null {
  const team = teamFor(role);
  return team && [...dealt.keys()].filter((id) => id !== playerId && team.has(dealt.get(id)!));
}

/** What a player has to decide, or a null spec if there is nothing to pick. */
export function turnFor(
  role: RoleType,
  teammates: string[] | null,
  table: ActionContext
): { spec: ActionSpec | null; ctx: ActionContext } {
  const alone = teammates?.length === 0;
  // These two may only pick somebody who isn't on their team yet
  const outsiders = role === "AlphaWolf" || role === "BodySnatcher";
  const ctx = { ...table, exclude: outsiders ? (teammates ?? []) : [] };

  let spec = SPECS[role] ?? null;
  if ((role === "Werewolf" || role === "Alien") && !alone) spec = null;
  if (role === "AlphaWolf" && alone) {
    spec = {
      ...SPECS.AlphaWolf!,
      hint: "They get the extra Werewolf card. You're the only werewolf, so you can pick a center card to look at too.",
      choices: [{ players: 1 }, { players: 1, centers: 1 }],
    };
  }
  // Everybody else is already on the team
  if (spec && outsiders && allowedTargets(spec, ctx).length === 0) spec = null;
  return { spec, ctx };
}

export function isSkip(action: NightAction): boolean {
  return action.players.length === 0 && action.centers.length === 0 && !action.direction;
}

export function isComplete(spec: ActionSpec, action: NightAction): boolean {
  if (spec.direction) return action.direction === "left" || action.direction === "right";
  return spec.choices.some(
    (c) =>
      (c.players ?? 0) === action.players.length && (c.centers ?? 0) === action.centers.length
  );
}

/** Turns whatever a browser sent into a clean action, or explains what is wrong with it. */
export function checkAction(
  spec: ActionSpec | null,
  raw: unknown,
  ctx: ActionContext
): { action: NightAction } | { error: string } {
  if (!spec) return { action: NO_ACTION };

  const input = (raw ?? {}) as Partial<NightAction>;
  const players = Array.isArray(input.players) ? input.players : [];
  const centers = Array.isArray(input.centers) ? input.centers : [];
  const direction =
    spec.direction && (input.direction === "left" || input.direction === "right")
      ? input.direction
      : undefined;
  const action: NightAction = direction ? { players, centers, direction } : { players, centers };

  if (isSkip(action)) {
    return spec.skip ? { action } : { error: "You have to pick something" };
  }
  if (!isComplete(spec, action)) return { error: "That isn't a finished action" };
  if (new Set(players).size !== players.length || new Set(centers).size !== centers.length) {
    return { error: "Pick different cards" };
  }
  const targets = allowedTargets(spec, ctx);
  if (!players.every((id) => targets.includes(id))) return { error: "You can't pick that player" };
  if (!centers.every((c) => Number.isInteger(c) && c >= 0 && c < ctx.centerCount)) {
    return { error: "You can't pick that card" };
  }
  return { action };
}

/** Stand-in for somebody who dropped out: skip if allowed, otherwise pick at random. */
export function autoAction(
  spec: ActionSpec | null,
  ctx: ActionContext,
  rng: () => number = Math.random
): NightAction {
  if (!spec || spec.skip) return NO_ACTION;
  const choice = spec.choices[0]!;
  const draw = <T>(pool: T[], n: number): T[] => {
    const left = [...pool];
    return Array.from({ length: Math.min(n, left.length) }, () =>
      left.splice(Math.floor(rng() * left.length), 1)[0]!
    );
  };
  return {
    players: draw(allowedTargets(spec, ctx), choice.players ?? 0),
    centers: draw(Array.from({ length: ctx.centerCount }, (_, i) => i), choice.centers ?? 0),
  };
}
