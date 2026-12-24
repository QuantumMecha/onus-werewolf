import type { ArtifactType, RoleType, TeamType } from "../store/types";

export type RoleSet = "werewolf" | "daybreak" | "alien" | "bonus";

export interface RoleDefinition {
  type: RoleType;
  name: string;
  team: TeamType;
  set: RoleSet;
  /** Place in the official night order, e.g. "2-B". Null = sleeps all night. */
  wake: string | null;
  /** How many of this card a deck may hold. */
  max: number;
  description: string;
}

export const ROLE_DEFINITIONS: RoleDefinition[] = [
  {
    type: "Doppelganger",
    name: "Doppelganger",
    team: "village",
    set: "werewolf",
    wake: "-7",
    max: 1,
    description:
      "Look at one other player's card. You are now that role and on that team. If it has a night action, you do that too.",
  },
  {
    type: "Sentinel",
    name: "Sentinel",
    team: "village",
    set: "daybreak",
    wake: "0",
    max: 1,
    description:
      "Put a shield on another player's card. Nobody can look at it, move it, or put an artifact on it, not even its owner.",
  },
  {
    type: "Werewolf",
    name: "Werewolf",
    team: "werewolf",
    set: "werewolf",
    wake: "2",
    max: 2,
    description:
      "See who the other werewolves are. If you are the only one, you may look at one center card. Survive the vote.",
  },
  {
    type: "AlphaWolf",
    name: "Alpha Wolf",
    team: "werewolf",
    set: "daybreak",
    wake: "2-B",
    max: 1,
    description:
      "See the other werewolves, then swap the extra center Werewolf card with another player's card. Adds an extra center card.",
  },
  {
    type: "MysticWolf",
    name: "Mystic Wolf",
    team: "werewolf",
    set: "daybreak",
    wake: "2-C",
    max: 1,
    description:
      "See the other werewolves, then look at one other player's card.",
  },
  {
    type: "DreamWolf",
    name: "Dream Wolf",
    team: "werewolf",
    set: "daybreak",
    wake: null,
    max: 1,
    description:
      "You sleep all night. The other werewolves know you, but you don't know them.",
  },
  {
    type: "Minion",
    name: "Minion",
    team: "werewolf",
    set: "werewolf",
    wake: "3",
    max: 1,
    description:
      "See who the werewolves are. They don't know you. You win with them, even if you die. If nobody is a werewolf, you win if another player dies.",
  },
  {
    type: "Mason",
    name: "Mason",
    team: "village",
    set: "werewolf",
    wake: "4",
    max: 2,
    description:
      "See the other Mason. If you're alone, the other card is in the center. Always play both.",
  },
  {
    type: "Seer",
    name: "Seer",
    team: "village",
    set: "werewolf",
    wake: "5",
    max: 1,
    description:
      "Look at one other player's card, or two of the center cards.",
  },
  {
    type: "ApprenticeSeer",
    name: "Apprentice Seer",
    team: "village",
    set: "daybreak",
    wake: "5-B",
    max: 1,
    description:
      "Look at one center card.",
  },
  {
    type: "ParanormalInvestigator",
    name: "Paranormal Investigator",
    team: "village",
    set: "daybreak",
    wake: "5-C",
    max: 1,
    description:
      "Look at up to two other players' cards. If you see a werewolf or a Tanner, you stop and become one yourself.",
  },
  {
    type: "Robber",
    name: "Robber",
    team: "village",
    set: "werewolf",
    wake: "6",
    max: 1,
    description:
      "Swap your card with another player's, then look at your new card. You are now that role, but you don't do its night action.",
  },
  {
    type: "Witch",
    name: "Witch",
    team: "village",
    set: "daybreak",
    wake: "6-B",
    max: 1,
    description:
      "Look at one center card. It must then be swapped with any player's card, including your own.",
  },
  {
    type: "Troublemaker",
    name: "Troublemaker",
    team: "village",
    set: "werewolf",
    wake: "7",
    max: 1,
    description:
      "Swap two other players' cards without looking at them.",
  },
  {
    type: "VillageIdiot",
    name: "Village Idiot",
    team: "village",
    set: "daybreak",
    wake: "7-B",
    max: 1,
    description:
      "Shift everyone else's cards one seat to the left or right.",
  },
  {
    type: "Drunk",
    name: "Drunk",
    team: "village",
    set: "werewolf",
    wake: "8",
    max: 1,
    description:
      "Swap your card with a center card. You don't get to see what you became.",
  },
  {
    type: "Insomniac",
    name: "Insomniac",
    team: "village",
    set: "werewolf",
    wake: "9",
    max: 1,
    description:
      "Look at your own card at the end of the night, to see if it changed.",
  },
  {
    type: "Revealer",
    name: "Revealer",
    team: "village",
    set: "daybreak",
    wake: "10",
    max: 1,
    description:
      "Turn another player's card face up for everybody. If it's a werewolf or a Tanner, it goes back face down.",
  },
  {
    type: "Curator",
    name: "Curator",
    team: "village",
    set: "daybreak",
    wake: "11",
    max: 1,
    description:
      "Put a random artifact on any player's card. Only its owner sees what it does.",
  },
  {
    type: "Villager",
    name: "Villager",
    team: "village",
    set: "werewolf",
    wake: null,
    max: 3,
    description:
      "No powers. Find the werewolf.",
  },
  {
    type: "Tanner",
    name: "Tanner",
    team: "tanner",
    set: "werewolf",
    wake: null,
    max: 1,
    description:
      "You hate your job and want to die. You only win if you are voted out, and if you are, the werewolves can't win.",
  },
  {
    type: "Hunter",
    name: "Hunter",
    team: "village",
    set: "werewolf",
    wake: null,
    max: 1,
    description:
      "If you die, the player you voted for dies too.",
  },
  {
    type: "Bodyguard",
    name: "Bodyguard",
    team: "village",
    set: "daybreak",
    wake: null,
    max: 1,
    description:
      "The player you vote for can't be killed. If they had the most votes, the next in line with at least two dies instead.",
  },
  {
    type: "Alien",
    name: "Alien",
    team: "alien",
    set: "alien",
    wake: "1-A",
    max: 2,
    description:
      "See the other aliens. If you are the only one, you may look at one center card. Survive the vote.",
  },
  {
    type: "Groob",
    name: "Groob",
    team: "alien",
    set: "alien",
    wake: "1-D",
    max: 1,
    description:
      "You're an alien. If a player has Zerb, you want Zerb dead and yourself alive. Otherwise you win with the aliens.",
  },
  {
    type: "Zerb",
    name: "Zerb",
    team: "alien",
    set: "alien",
    wake: "1-D",
    max: 1,
    description:
      "You're an alien. If a player has Groob, you want Groob dead and yourself alive. Otherwise you win with the aliens.",
  },
  {
    type: "SyntheticAlien",
    name: "Synthetic Alien",
    team: "independent",
    set: "alien",
    wake: "1-A",
    max: 1,
    description:
      "You wake with the aliens, but you only win if you die. If you do, the aliens and the village both lose.",
  },
  {
    type: "Leader",
    name: "Leader",
    team: "village",
    set: "alien",
    wake: "3-C",
    max: 1,
    description:
      "See who the aliens are. If every alien votes for you, the aliens win. If Groob and Zerb are both players, you only win if both survive.",
  },
  {
    type: "Cow",
    name: "Cow",
    team: "village",
    set: "alien",
    wake: "1-C",
    max: 1,
    description:
      "Find out whether an alien is sitting next to you.",
  },
  {
    type: "Oracle",
    name: "Oracle",
    team: "village",
    set: "alien",
    wake: "-9",
    max: 1,
    description:
      "Ask about one player: were they dealt an alien card? You get a yes or a no.",
  },
  {
    type: "Psychic",
    name: "Psychic",
    team: "village",
    set: "alien",
    wake: "5-G",
    max: 1,
    description:
      "Look at one center card.",
  },
  {
    type: "Exposer",
    name: "Exposer",
    team: "village",
    set: "alien",
    wake: "10-B",
    max: 1,
    description:
      "Turn one, two or three center cards face up for everybody.",
  },
  {
    type: "Rascal",
    name: "Rascal",
    team: "village",
    set: "alien",
    wake: "7-F",
    max: 1,
    description:
      "Chaos follows you. Some of the other players' cards may get shuffled, and only you learn whose.",
  },
  {
    type: "Blob",
    name: "Blob",
    team: "blob",
    set: "alien",
    wake: "13",
    max: 1,
    description:
      "The players on both sides of you are part of the Blob. You win if none of the three of you die.",
  },
  {
    type: "Mortician",
    name: "Mortician",
    team: "independent",
    set: "alien",
    wake: "13-A",
    max: 1,
    description:
      "Look at one or both of your neighbours' cards. You win if at least one neighbour dies.",
  },
  {
    type: "Squire",
    name: "Squire",
    team: "werewolf",
    set: "bonus",
    wake: "9-C",
    max: 1,
    description:
      "See who the werewolves are, and what their cards are now. If nobody is a werewolf, you win if another player dies.",
  },
  {
    type: "Beholder",
    name: "Beholder",
    team: "village",
    set: "bonus",
    wake: "9-Z",
    max: 1,
    description:
      "See who the Seer and Apprentice Seer are, and what their cards are now.",
  },
  {
    type: "AuraSeer",
    name: "Aura Seer",
    team: "village",
    set: "bonus",
    wake: "7-C",
    max: 1,
    description:
      "See which players have looked at or moved a card so far tonight.",
  },
  {
    type: "BodySnatcher",
    name: "Body Snatcher",
    team: "alien",
    set: "bonus",
    wake: "1-F",
    max: 1,
    description:
      "You're an alien. Take a player's card, look at it, and leave yours in its place. Both cards are now aliens.",
  },
  {
    type: "TheThing",
    name: "The Thing",
    team: "village",
    set: "bonus",
    wake: "4-B",
    max: 1,
    description:
      "Tap the player on your left or right. They'll know something touched them in the night.",
  },
  {
    type: "Empath",
    name: "Empath",
    team: "village",
    set: "bonus",
    wake: "10-E",
    max: 1,
    description:
      "Sense what cards your two neighbours have now.",
  },
  {
    type: "Cursed",
    name: "Cursed",
    team: "village",
    set: "bonus",
    wake: null,
    max: 1,
    description:
      "You're a villager, unless a werewolf votes for you. Then you become a werewolf.",
  },
  {
    type: "Prince",
    name: "Prince",
    team: "village",
    set: "bonus",
    wake: null,
    max: 1,
    description:
      "Votes against you don't count.",
  },
  {
    type: "ApprenticeTanner",
    name: "Apprentice Tanner",
    team: "tanner",
    set: "bonus",
    wake: "3-B",
    max: 1,
    description:
      "See who the Tanner is. You win if the Tanner dies. If no player is the Tanner, you only win if you die.",
  },
];

export const ROLE_MAP: Map<RoleType, RoleDefinition> = new Map(
  ROLE_DEFINITIONS.map((r) => [r.type, r])
);

export function getRoleDefinition(role: RoleType): RoleDefinition {
  const def = ROLE_MAP.get(role);
  if (!def) throw new Error(`Unknown role: ${role}`);
  return def;
}

export function roleName(role: RoleType): string {
  return getRoleDefinition(role).name;
}

/** "2-B" → 2.2, "9-Z" → 9.26-ish: a number that sorts in the official night order. */
export function wakeOrder(role: RoleType): number {
  const wake = getRoleDefinition(role).wake;
  if (wake === null) return Infinity;
  const [, num, letter] = /^(-?\d+)(?:-([A-Z]))?$/.exec(wake)!;
  return Number(num) + (letter ? (letter.charCodeAt(0) - 64) / 30 : 0);
}

export const WEREWOLF_ROLES: RoleType[] = ["Werewolf", "AlphaWolf", "MysticWolf", "DreamWolf"];
export const ALIEN_TEAM_ROLES: RoleType[] = ["Alien", "Groob", "Zerb", "BodySnatcher"];

export const isWerewolf = (role: RoleType) => WEREWOLF_ROLES.includes(role);
export const isAlien = (role: RoleType) => ALIEN_TEAM_ROLES.includes(role);
/** The Synthetic Alien looks like an alien to everybody, even though it plays alone. */
export const looksAlien = (role: RoleType) => isAlien(role) || role === "SyntheticAlien";

export const TEAM_NAMES: Record<TeamType, string> = {
  village: "Village",
  werewolf: "Werewolves",
  tanner: "Tanner",
  alien: "Aliens",
  blob: "The Blob",
  independent: "Loners",
};

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 12;
/** Three in the center, or four when everybody gets two cards. */
export const centerCards = (cardsEach: number) => 2 + cardsEach;
/** How many cards a game needs, without the Alpha Wolf's extra one. */
export const deckSize = (playerCount: number, cardsEach: number) =>
  playerCount * cardsEach + centerCards(cardsEach);
/** Where the Alpha Wolf's extra Werewolf card starts: after the normal center cards. */
export const extraWolfIndex = (roles: RoleType[], centerCount: number) =>
  roles.includes("AlphaWolf") ? centerCount - 1 : null;

/** Everything that stops this deck from being played. Empty = good to go. */
export function deckProblems(roles: RoleType[], playerCount: number, cardsEach = 1): string[] {
  const count = (r: RoleType) => roles.filter((x) => x === r).length;
  const problems: string[] = [];

  if (playerCount < MIN_PLAYERS) {
    const more = MIN_PLAYERS - playerCount;
    problems.push(`Wait for ${more} more player${more === 1 ? "" : "s"}`);
  }
  const diff = deckSize(playerCount, cardsEach) - roles.length;
  if (diff > 0) problems.push(`Add ${diff} more card${diff === 1 ? "" : "s"}`);
  if (diff < 0) problems.push(`Remove ${-diff} card${diff === -1 ? "" : "s"}`);
  if (!roles.some((r) => isWerewolf(r) || isAlien(r))) {
    problems.push("Add at least one werewolf or alien");
  }
  if (count("Mason") === 1) problems.push("Masons come as a pair");
  for (const def of ROLE_DEFINITIONS) {
    if (count(def.type) > def.max) problems.push(`Too many cards: ${def.name}`);
  }
  return problems;
}

/** A balanced starter deck, so a host can start without knowing every role. */
export function suggestedDeck(playerCount: number, cardsEach = 1): RoleType[] {
  const order: RoleType[] = [
    "Werewolf", "Werewolf", "Seer", "Robber", "Troublemaker", "Villager",
    "Insomniac", "Tanner", "Drunk", "Minion", "Hunter", "Mason", "Mason",
    "Bodyguard", "Witch", "MysticWolf", "ApprenticeSeer", "Sentinel", "Villager", "Revealer",
    "VillageIdiot", "ParanormalInvestigator", "DreamWolf", "Curator", "Prince", "Cursed",
    "Villager", "Beholder",
  ];
  const deck = order.slice(0, deckSize(playerCount, cardsEach));
  // Never leave half a pair of Masons
  if (deck.filter((r) => r === "Mason").length === 1) deck[deck.indexOf("Mason")] = "Villager";
  return deck;
}

export const ARTIFACT_DEFINITIONS: Record<
  ArtifactType,
  { name: string; description: string; becomes?: RoleType }
> = {
  ClawOfWerewolf: {
    name: "Claw of the Werewolf",
    description: "You are now a Werewolf, whatever your card says.",
    becomes: "Werewolf",
  },
  BrandOfVillager: {
    name: "Brand of the Villager",
    description: "You are now a plain Villager, whatever your card says.",
    becomes: "Villager",
  },
  ShroudOfShame: {
    name: "Shroud of Shame",
    description: "You may not speak until the vote. Nodding and pointing is fine.",
  },
  Shield: {
    name: "Shield",
    description: "You can't be killed. If you get the most votes, the next in line with at least two dies instead.",
  },
  MarkOfNothing: {
    name: "Mark of Nothing",
    description: "It does nothing at all. The others don't know that.",
  },
  BowOfHunter: {
    name: "Bow of the Hunter",
    description: "You are now a Hunter. If you die, the player you voted for dies too.",
    becomes: "Hunter",
  },
  CloakOfPrince: {
    name: "Cloak of the Prince",
    description: "You are now a Prince. Votes against you don't count.",
    becomes: "Prince",
  },
  SwordOfBodyguard: {
    name: "Sword of the Bodyguard",
    description: "You are now a Bodyguard. The player you vote for can't be killed.",
    becomes: "Bodyguard",
  },
  DaggerOfTraitor: {
    name: "Dagger of the Traitor",
    description: "You betray your own team. You only win if somebody else on your team dies.",
  },
  AlienArtifact: {
    name: "Alien Artifact",
    description: "You are now an Alien. You win and lose with the aliens.",
    becomes: "Alien",
  },
};

export const ALL_ARTIFACTS = Object.keys(ARTIFACT_DEFINITIONS) as ArtifactType[];
