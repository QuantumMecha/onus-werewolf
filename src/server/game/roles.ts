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
};

export const WEREWOLF_ROLES: RoleType[] = [
  "Werewolf",
  "AlphaWolf",
  "MysticWolf",
  "DreamWolf",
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
};

export const ALL_ARTIFACTS: Array<keyof typeof ARTIFACT_DEFINITIONS> = [
  "ClawOfWerewolf",
  "BrandOfVillager",
  "ShroudOfShame",
  "Shield",
  "MarkOfNothing",
];
