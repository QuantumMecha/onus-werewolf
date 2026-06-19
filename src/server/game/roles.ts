import type { RoleType, TeamType } from "../store/types";

export type ActionComponentType =
  | "ViewPlayer"
  | "ViewCenter"
  | "ViewPlayerOrCenter"
  | "SwapTwoPlayers"
  | "Rob"
  | "Drunk"
  | "Witch"
  | "Doppelganger"
  | "PI"
  | "Sentinel"
  | "VillageIdiot"
  | "Revealer"
  | "Curator"
  | "AlphaWolf"
  | "MysticWolf"
  | "Exposer"
  | "BodySnatcher"
  | "TheThing"
  | "NoAction";

export interface RoleDefinition {
  type: RoleType;
  name: string;
  team: TeamType;
  wakeOrder: number | null;
  hasNightAction: boolean;
  actionComponent: ActionComponentType;
  description: string;
  actionPrompt: string;
  iconUrl: string;
}

function icon(path: string): string {
  return `https://game-icons.net/icons/ffffff/transparent/1x1/${path}.svg`;
}

export const ROLE_DEFINITIONS: RoleDefinition[] = [
  {
    type: "Doppelganger",
    name: "Doppelganger",
    team: "none",
    wakeOrder: -7,
    hasNightAction: true,
    actionComponent: "Doppelganger",
    description:
      "Look at one other player's card and become that role. If your new role has a night action, do it immediately.",
    actionPrompt: "Choose a player to look at. You will become their role.",
    iconUrl: icon("lorc/two-shadows"),
  },
  {
    type: "Sentinel",
    name: "Sentinel",
    team: "village",
    wakeOrder: 0,
    hasNightAction: true,
    actionComponent: "Sentinel",
    description:
      "Place a shield token on one player's card. That card cannot be viewed or moved by any other role.",
    actionPrompt: "Choose a player to shield (or skip).",
    iconUrl: icon("lorc/guarded-tower"),
  },
  {
    type: "Werewolf",
    name: "Werewolf",
    team: "werewolf",
    wakeOrder: 2,
    hasNightAction: true,
    actionComponent: "NoAction",
    description:
      "You are a Werewolf. You will see who the other werewolves are. If you are the only werewolf, you may look at one center card.",
    actionPrompt: "Checking who the other werewolves are...",
    iconUrl: icon("lorc/werewolf"),
  },
  {
    type: "AlphaWolf",
    name: "Alpha Wolf",
    team: "werewolf",
    wakeOrder: 2.1,
    hasNightAction: true,
    actionComponent: "AlphaWolf",
    description:
      "A secret extra Werewolf card is placed in the center. After the werewolves wake, you may swap that center Werewolf card with any non-werewolf player's card.",
    actionPrompt:
      "Choose a player to secretly give the Werewolf card to (or skip).",
    iconUrl: icon("lorc/wolf-head"),
  },
  {
    type: "MysticWolf",
    name: "Mystic Wolf",
    team: "werewolf",
    wakeOrder: 2.2,
    hasNightAction: true,
    actionComponent: "MysticWolf",
    description:
      "You wake with the werewolves and may also look at one other player's card. You do not know who the other werewolves are.",
    actionPrompt: "Choose one other player to look at their card.",
    iconUrl: icon("lorc/wolf-howl"),
  },
  {
    type: "DreamWolf",
    name: "Dream Wolf",
    team: "werewolf",
    wakeOrder: null,
    hasNightAction: false,
    actionComponent: "NoAction",
    description:
      "You are a werewolf but do not wake up at night. Other werewolves will see you identified during the werewolf phase.",
    actionPrompt: "",
    iconUrl: icon("lorc/sleepy"),
  },
  {
    type: "Minion",
    name: "Minion",
    team: "werewolf",
    wakeOrder: 3,
    hasNightAction: true,
    actionComponent: "NoAction",
    description:
      "You will see who the werewolves are, but they don't know about you. You win if no werewolves die. If there are no werewolves, you win if someone else (not you) dies.",
    actionPrompt: "Seeing who the werewolves are...",
    iconUrl: icon("lorc/cloak-dagger"),
  },
  {
    type: "Mason",
    name: "Mason",
    team: "village",
    wakeOrder: 4,
    hasNightAction: true,
    actionComponent: "NoAction",
    description:
      "You wake up and see the other Masons. Always use both Mason cards together. If you don't see another Mason, the other is in the center.",
    actionPrompt: "Checking who the other Masons are...",
    iconUrl: icon("delapouite/brick-wall"),
  },
  {
    type: "Seer",
    name: "Seer",
    team: "village",
    wakeOrder: 5,
    hasNightAction: true,
    actionComponent: "ViewPlayerOrCenter",
    description:
      "Look at one other player's card, or look at two of the center cards. You do not move any cards.",
    actionPrompt:
      "Look at one player's card, or look at two center cards.",
    iconUrl: icon("lorc/crystal-ball"),
  },
  {
    type: "ApprenticeSeer",
    name: "Apprentice Seer",
    team: "village",
    wakeOrder: 5.1,
    hasNightAction: true,
    actionComponent: "ViewCenter",
    description:
      "Look at one of the three center cards. This gives you limited but useful information.",
    actionPrompt: "Choose one center card to look at.",
    iconUrl: icon("lorc/crystal-ball"),
  },
  {
    type: "ParanormalInvestigator",
    name: "Paranormal Investigator",
    team: "village",
    wakeOrder: 5.2,
    hasNightAction: true,
    actionComponent: "PI",
    description:
      "Look at up to two other players' cards one at a time. If you see a Werewolf or Tanner, stop looking and become that role.",
    actionPrompt: "Choose 1 or 2 players to investigate.",
    iconUrl: icon("lorc/magnifying-glass"),
  },
  {
    type: "Robber",
    name: "Robber",
    team: "village",
    wakeOrder: 6,
    hasNightAction: true,
    actionComponent: "Rob",
    description:
      "Swap your card with another player's card, then look at your new card. You are now whatever role you took (but don't do that role's action at night).",
    actionPrompt: "Choose a player to rob (swap cards with), or skip.",
    iconUrl: icon("lorc/swap-bag"),
  },
  {
    type: "Witch",
    name: "Witch",
    team: "village",
    wakeOrder: 6.1,
    hasNightAction: true,
    actionComponent: "Witch",
    description:
      "Look at one center card. If you do, you must swap it with any player's card (including your own). You become the new card's role.",
    actionPrompt: "Choose a center card to look at, then swap it with a player.",
    iconUrl: icon("lorc/witch-flight"),
  },
  {
    type: "Troublemaker",
    name: "Troublemaker",
    team: "village",
    wakeOrder: 7,
    hasNightAction: true,
    actionComponent: "SwapTwoPlayers",
    description:
      "Swap the cards of two other players without looking at them. They are now whatever role they received.",
    actionPrompt: "Choose two other players to swap cards between.",
    iconUrl: icon("lorc/body-swapping"),
  },
  {
    type: "VillageIdiot",
    name: "Village Idiot",
    team: "village",
    wakeOrder: 7.1,
    hasNightAction: true,
    actionComponent: "VillageIdiot",
    description:
      "Move all other players' cards (except yours, center cards, and shielded cards) one position to the left or right.",
    actionPrompt:
      "Rotate all other player cards left, right, or skip.",
    iconUrl: icon("lorc/pointy-hat"),
  },
  {
    type: "Drunk",
    name: "Drunk",
    team: "village",
    wakeOrder: 8,
    hasNightAction: true,
    actionComponent: "Drunk",
    description:
      "You are so drunk you don't know your role. Swap your card with a center card without looking at it. You are now whatever that card is.",
    actionPrompt: "Choose a center card to swap with your card (blind).",
    iconUrl: icon("lorc/beer-stein"),
  },
  {
    type: "Insomniac",
    name: "Insomniac",
    team: "village",
    wakeOrder: 9,
    hasNightAction: true,
    actionComponent: "NoAction",
    description:
      "At the end of the night, you wake up and look at your own card to see if it changed. Only use with the Robber and/or Troublemaker.",
    actionPrompt: "Checking your current card...",
    iconUrl: icon("lorc/magnifying-glass"),
  },
  {
    type: "Revealer",
    name: "Revealer",
    team: "village",
    wakeOrder: 10,
    hasNightAction: true,
    actionComponent: "Revealer",
    description:
      "Flip one other player's card face-up. If the card is a Werewolf or Tanner, flip it face-down again immediately.",
    actionPrompt: "Choose a player to reveal.",
    iconUrl: icon("lorc/scroll-unfurled"),
  },
  {
    type: "Curator",
    name: "Curator",
    team: "village",
    wakeOrder: 11,
    hasNightAction: true,
    actionComponent: "Curator",
    description:
      "Place a random face-down Artifact Token on any player's card. At the start of the day phase, the player views their artifact and applies its effect.",
    actionPrompt: "Choose a player to give an artifact to.",
    iconUrl: icon("lorc/scroll-unfurled"),
  },
  {
    type: "Villager",
    name: "Villager",
    team: "village",
    wakeOrder: null,
    hasNightAction: false,
    actionComponent: "NoAction",
    description:
      "You have no special abilities, but you are definitely not a werewolf. Players often claim to be Villagers.",
    actionPrompt: "",
    iconUrl: icon("delapouite/village"),
  },
  {
    type: "Tanner",
    name: "Tanner",
    team: "tanner",
    wakeOrder: null,
    hasNightAction: false,
    actionComponent: "NoAction",
    description:
      "You hate your job so much that you want to die. You only win if you are eliminated. You are not on the village or werewolf team.",
    actionPrompt: "",
    iconUrl: icon("delapouite/leather-armor"),
  },
  {
    type: "Hunter",
    name: "Hunter",
    team: "village",
    wakeOrder: null,
    hasNightAction: false,
    actionComponent: "NoAction",
    description:
      "If you are eliminated, the player you voted for is also eliminated.",
    actionPrompt: "",
    iconUrl: icon("delapouite/bow-arrow"),
  },
  {
    type: "Bodyguard",
    name: "Bodyguard",
    team: "village",
    wakeOrder: null,
    hasNightAction: false,
    actionComponent: "NoAction",
    description:
      "During voting, the player you point at is protected. If they would be eliminated, the second-most-voted player (with at least 2 votes) is eliminated instead.",
    actionPrompt: "",
    iconUrl: icon("lorc/muscle-up"),
  },

  // ── One Night Ultimate Alien ─────────────────────────────────────────────────
  {
    type: "Alien",
    name: "Alien",
    team: "alien",
    wakeOrder: 12,
    hasNightAction: false,
    actionComponent: "NoAction",
    description:
      "You wake up and see the other Aliens. If you are the only Alien, you may look at one center card. Win by surviving the vote.",
    actionPrompt: "Seeing the other aliens...",
    iconUrl: icon("lorc/alien-stare"),
  },
  {
    type: "Groob",
    name: "Groob",
    team: "alien",
    wakeOrder: 12.1,
    hasNightAction: false,
    actionComponent: "NoAction",
    description:
      "You are an Alien. You wake with the other aliens and see who Zerb is. You win only if Zerb is eliminated and you survive. Must always be used with Zerb.",
    actionPrompt: "Seeing the alien team and finding Zerb...",
    iconUrl: icon("lorc/tentacles-skull"),
  },
  {
    type: "Zerb",
    name: "Zerb",
    team: "alien",
    wakeOrder: 12.2,
    hasNightAction: false,
    actionComponent: "NoAction",
    description:
      "You are an Alien. You wake with the other aliens and see who Groob is. You win only if Groob is eliminated and you survive. Must always be used with Groob.",
    actionPrompt: "Seeing the alien team and finding Groob...",
    iconUrl: icon("lorc/alien-stare"),
  },
  {
    type: "SyntheticAlien",
    name: "Synthetic Alien",
    team: "independent",
    wakeOrder: 12.3,
    hasNightAction: false,
    actionComponent: "NoAction",
    description:
      "You wake with the Aliens and see who they are, but they do not see you. You win ONLY if you are eliminated. If you die, all other players lose regardless of team.",
    actionPrompt: "Seeing the alien team (they cannot see you)...",
    iconUrl: icon("lorc/android-mask"),
  },
  {
    type: "Leader",
    name: "Leader",
    team: "village",
    wakeOrder: 13,
    hasNightAction: false,
    actionComponent: "NoAction",
    description:
      "After the Aliens wake, you see all of them with their thumbs up. You know exactly who the Aliens are. Win with the Village.",
    actionPrompt: "Identifying the alien team...",
    iconUrl: icon("lorc/crowned-skull"),
  },
  {
    type: "Cow",
    name: "Cow",
    team: "village",
    wakeOrder: 13.1,
    hasNightAction: false,
    actionComponent: "NoAction",
    description:
      "While the Aliens are awake, you stick out your fist. If an Alien is directly next to you (by seat order), they tap your fist. You will be told if a neighbor is alien.",
    actionPrompt: "Checking if a neighbor is alien...",
    iconUrl: icon("delapouite/cow"),
  },
  {
    type: "Oracle",
    name: "Oracle",
    team: "village",
    wakeOrder: 11.5,
    hasNightAction: true,
    actionComponent: "ViewPlayer",
    description:
      "You wake up early and pick one player. The server answers: are they on the Alien team? You receive a yes or no. Win with the Village.",
    actionPrompt: "Choose a player to ask about.",
    iconUrl: icon("lorc/third-eye"),
  },
  {
    type: "Psychic",
    name: "Psychic",
    team: "village",
    wakeOrder: 14,
    hasNightAction: true,
    actionComponent: "ViewCenter",
    description:
      "You focus your mind and look at one of the three center cards. This may help you understand which roles were not dealt to players.",
    actionPrompt: "Choose one center card to look at.",
    iconUrl: icon("lorc/psychic-waves"),
  },
  {
    type: "Exposer",
    name: "Exposer",
    team: "village",
    wakeOrder: 15,
    hasNightAction: true,
    actionComponent: "Exposer",
    description:
      "You flip 1-3 center cards face-up permanently. Everyone sees these cards at the start of the day phase. Win with the Village.",
    actionPrompt: "Choose which center cards to flip face-up for everyone.",
    iconUrl: icon("lorc/sunbeams"),
  },
  {
    type: "Rascal",
    name: "Rascal",
    team: "village",
    wakeOrder: 16,
    hasNightAction: false,
    actionComponent: "NoAction",
    description:
      "The server may randomly shuffle some player cards around while you are awake. You will be told what (if anything) was shuffled. Win with the Village.",
    actionPrompt: "Watching the server shuffle cards...",
    iconUrl: icon("lorc/juggler"),
  },
  {
    type: "Blob",
    name: "Blob",
    team: "blob",
    wakeOrder: null,
    hasNightAction: false,
    actionComponent: "NoAction",
    description:
      "You never wake at night. Your two seat-neighbors are absorbed into the Blob. You and your absorbed neighbors win if none of you are eliminated.",
    actionPrompt: "",
    iconUrl: icon("lorc/gooey-impact"),
  },
  {
    type: "Mortician",
    name: "Mortician",
    team: "independent",
    wakeOrder: 17,
    hasNightAction: true,
    actionComponent: "ViewPlayer",
    description:
      "You need business. Look at one or both of your seat-neighbors' cards. You win if at least one of your neighbors is eliminated at the end of the game.",
    actionPrompt: "Choose a neighbor to look at their card.",
    iconUrl: icon("lorc/death-note"),
  },

  // ── Bonus Pack ────────────────────────────────────────────────────────────────
  {
    type: "Squire",
    name: "Squire",
    team: "werewolf",
    wakeOrder: 3.1,
    hasNightAction: true,
    actionComponent: "NoAction",
    description:
      "You are on the Werewolf team. You wake after the Minion and see who the Werewolves are by their thumbs — you may also view their cards. If no players are Werewolves, you win as long as at least one other player (not you) is eliminated.",
    actionPrompt: "Seeing who the Werewolves are...",
    iconUrl: icon("lorc/knight-banner"),
  },
  {
    type: "Beholder",
    name: "Beholder",
    team: "village",
    wakeOrder: 5.6,
    hasNightAction: true,
    actionComponent: "NoAction",
    description:
      "You wake up and learn who the Seer and Apprentice Seer are — they stick out their thumbs. You may also view their cards to confirm they haven't been switched to another role. You are on the Village team.",
    actionPrompt: "Seeing who the Seer and Apprentice Seer are...",
    iconUrl: icon("lorc/all-seeing-eye"),
  },
  {
    type: "AuraSeer",
    name: "Aura Seer",
    team: "village",
    wakeOrder: 7.9,
    hasNightAction: true,
    actionComponent: "NoAction",
    description:
      "You wake up after the Troublemaker and Village Idiot. All players who have viewed or moved any card so far that night stick out their thumbs, revealing who has taken an action. You are on the Village team.",
    actionPrompt: "Seeing who has viewed or moved a card tonight...",
    iconUrl: icon("lorc/eye-shield"),
  },
  {
    type: "BodySnatcher",
    name: "Body Snatcher",
    team: "alien",
    wakeOrder: 12.4,
    hasNightAction: true,
    actionComponent: "BodySnatcher",
    description:
      "You are on the Alien team. You wake with the Aliens and are seen as one of them. Later you wake alone and must take a card from a non-Alien player — you look at it, then place your Body Snatcher card face-down in front of that player. The stolen card is now an Alien card, and the player who ends up with your Body Snatcher card is also an Alien.",
    actionPrompt: "Choose a non-Alien player to steal from. Your Body Snatcher card will replace theirs.",
    iconUrl: icon("lorc/paranoia"),
  },
  {
    type: "TheThing",
    name: "The Thing",
    team: "village",
    wakeOrder: 7.2,
    hasNightAction: true,
    actionComponent: "TheThing",
    description:
      "You wake up and may tap the shoulder of either the player on your left or your right. The tapped player knows something touched them in the night, but not who. You do not see their card. You are on the Village team.",
    actionPrompt: "Choose to tap the player on your left, your right, or skip.",
    iconUrl: icon("lorc/tentacle"),
  },
  {
    type: "Empath",
    name: "Empath",
    team: "village",
    wakeOrder: 9.1,
    hasNightAction: true,
    actionComponent: "NoAction",
    description:
      "You wake up and the app reveals information about the players around you. You learn the current role of each of your seat-neighbors. You are on the Village team.",
    actionPrompt: "Sensing your neighbors...",
    iconUrl: icon("lorc/telepathy"),
  },
  {
    type: "Cursed",
    name: "Cursed",
    team: "village",
    wakeOrder: null,
    hasNightAction: false,
    actionComponent: "NoAction",
    description:
      "You do not wake at night. You are on the Village team unless at least one Werewolf votes for you — then you become a Werewolf and join the Werewolf team. If you are eliminated and a Werewolf voted for you, the Village still wins.",
    actionPrompt: "",
    iconUrl: icon("lorc/bitten-skull"),
  },
  {
    type: "Prince",
    name: "Prince",
    team: "village",
    wakeOrder: null,
    hasNightAction: false,
    actionComponent: "NoAction",
    description:
      "You do not wake at night. Votes against you do not count. If you receive the most votes, the player with the next largest number of votes (greater than one) is eliminated instead. You are on the Village team.",
    actionPrompt: "",
    iconUrl: icon("delapouite/crown"),
  },
  {
    type: "ApprenticeTanner",
    name: "Apprentice Tanner",
    team: "tanner",
    wakeOrder: 3.5,
    hasNightAction: true,
    actionComponent: "NoAction",
    description:
      "You wake up and the Tanner sticks out their thumb so you know who they are. You win if the Tanner is eliminated. If there is no Tanner in the game, you win only if you yourself are eliminated. You are on the Tanner team.",
    actionPrompt: "Seeing who the Tanner is...",
    iconUrl: icon("lorc/old-king"),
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

export const WAKE_ORDER: Partial<Record<RoleType, number>> = {
  Doppelganger: -7,
  Sentinel: 0,
  Werewolf: 2,
  DreamWolf: 2,
  AlphaWolf: 2.1,
  MysticWolf: 2.2,
  Minion: 3,
  Mason: 4,
  Seer: 5,
  ApprenticeSeer: 5.1,
  ParanormalInvestigator: 5.2,
  Robber: 6,
  Witch: 6.1,
  Troublemaker: 7,
  VillageIdiot: 7.1,
  Drunk: 8,
  Insomniac: 9,
  Revealer: 10,
  Curator: 11,
  Oracle: 11.5,
  Alien: 12,
  Groob: 12.1,
  Zerb: 12.2,
  SyntheticAlien: 12.3,
  Leader: 13,
  Cow: 13.1,
  Psychic: 14,
  Exposer: 15,
  Rascal: 16,
  Mortician: 17,
  Squire: 3.1,
  ApprenticeTanner: 3.5,
  Beholder: 5.6,
  TheThing: 7.2,
  AuraSeer: 7.9,
  Empath: 9.1,
  BodySnatcher: 12.4,
};

export const WEREWOLF_ROLES: RoleType[] = [
  "Werewolf",
  "AlphaWolf",
  "MysticWolf",
  "DreamWolf",
];

// All alien-team roles (the "evil" side in ONUA)
export const ALIEN_TEAM_ROLES: RoleType[] = ["Alien", "Groob", "Zerb", "BodySnatcher"];

// All roles from the ONUA expansion (used to split the lobby selector)
export const ALIEN_EXPANSION_ROLES: RoleType[] = [
  "Alien", "Groob", "Zerb", "SyntheticAlien",
  "Leader", "Cow", "Oracle", "Psychic", "Exposer", "Rascal", "Blob", "Mortician",
];

// All bonus pack roles (used to split the lobby selector)
export const BONUS_PACK_ROLES: RoleType[] = [
  "AuraSeer", "Cursed", "Prince", "ApprenticeTanner",
  "Beholder", "Squire", "TheThing", "Empath", "BodySnatcher",
];

export const ARTIFACT_DEFINITIONS: Record<
  string,
  { name: string; description: string }
> = {
  ClawOfWerewolf: {
    name: "Claw of the Werewolf",
    description: "You are now a Werewolf for win-condition purposes.",
  },
  BrandOfVillager: {
    name: "Brand of the Villager",
    description: "You are now a Villager for win-condition purposes.",
  },
  ShroudOfShame: {
    name: "Shroud of Shame",
    description: "You are silenced during the discussion phase.",
  },
  Shield: {
    name: "Shield",
    description:
      "You are protected from elimination. If you receive the most votes, the second-highest voted player is eliminated instead.",
  },
  MarkOfNothing: {
    name: "Mark of Nothing",
    description: "No effect. You are just a pawn.",
  },
  BowOfHunter: {
    name: "Bow of the Hunter",
    description: "You are now a Hunter. If you are eliminated, the player you are pointing at is also eliminated.",
  },
  CloakOfPrince: {
    name: "Cloak of the Prince",
    description: "You are now a Prince. Votes against you do not count. If you receive the most votes, the next highest-voted player (with more than one vote) is eliminated instead.",
  },
  SwordOfBodyguard: {
    name: "Sword of the Bodyguard",
    description: "You are now a Bodyguard. The player you vote for cannot be killed — if they would be eliminated, the second-most-voted player is eliminated instead.",
  },
  DaggerOfTraitor: {
    name: "Dagger of the Traitor",
    description: "You are a traitor to your team. You only win if someone else on your original team is eliminated.",
  },
  AlienArtifact: {
    name: "Alien Artifact",
    description: "You are now an Alien. You win and lose with the Alien team.",
  },
};

export const ALL_ARTIFACTS: Array<keyof typeof ARTIFACT_DEFINITIONS> = [
  "ClawOfWerewolf",
  "BrandOfVillager",
  "ShroudOfShame",
  "Shield",
  "MarkOfNothing",
  "BowOfHunter",
  "CloakOfPrince",
  "SwordOfBodyguard",
  "DaggerOfTraitor",
  "AlienArtifact",
];
