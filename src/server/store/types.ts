export type RoleType =
  // ── One Night Ultimate Werewolf ──────────────────────────────────────────────
  | "Doppelganger"
  | "Sentinel"
  | "Werewolf"
  | "AlphaWolf"
  | "MysticWolf"
  | "DreamWolf"
  | "Minion"
  | "Mason"
  | "Seer"
  | "ApprenticeSeer"
  | "ParanormalInvestigator"
  | "Robber"
  | "Witch"
  | "Troublemaker"
  | "VillageIdiot"
  | "Drunk"
  | "Insomniac"
  | "Revealer"
  | "Curator"
  | "Villager"
  | "Tanner"
  | "Hunter"
  | "Bodyguard"
  // ── One Night Ultimate Alien ─────────────────────────────────────────────────
  | "Alien"
  | "Groob"
  | "Zerb"
  | "SyntheticAlien"
  | "Leader"
  | "Cow"
  | "Oracle"
  | "Psychic"
  | "Exposer"
  | "Rascal"
  | "Blob"
  | "Mortician"
  // ── Bonus Pack ───────────────────────────────────────────────────────────────
  | "AuraSeer"
  | "Cursed"
  | "Prince"
  | "ApprenticeTanner"
  | "Beholder"
  | "Squire"
  | "TheThing"
  | "Empath"
  | "BodySnatcher";

export type ArtifactType =
  | "ClawOfWerewolf"
  | "BrandOfVillager"
  | "ShroudOfShame"
  | "Shield"
  | "MarkOfNothing"
  | "BowOfHunter"
  | "CloakOfPrince"
  | "SwordOfBodyguard"
  | "DaggerOfTraitor"
  | "AlienArtifact";

export type GamePhase =
  | "lobby"
  | "night-action"
  | "night-result"
  | "day"
  | "vote"
  | "result";

export type TeamType = "village" | "werewolf" | "tanner" | "none" | "alien" | "blob" | "independent";

export type NightAction =
  | { type: "view-player"; targetPlayerId: string }
  | { type: "view-center"; centerIndex: 0 | 1 | 2 }
  | { type: "view-two-center"; indices: [0 | 1 | 2, 0 | 1 | 2] }
  | { type: "swap-players"; playerA: string; playerB: string }
  | { type: "rob"; targetPlayerId: string }
  | { type: "drunk"; centerIndex: 0 | 1 | 2 }
  | { type: "witch"; centerIndex: 0 | 1 | 2; giveToPlayerId: string }
  | { type: "pi"; targetPlayerIds: [string] | [string, string] }
  | { type: "village-idiot"; direction: "left" | "right" | "skip" }
  | { type: "sentinel"; targetPlayerId: string | null }
  | { type: "revealer"; targetPlayerId: string }
  | { type: "curator"; targetPlayerId: string; artifact: ArtifactType }
  | { type: "alpha-wolf"; targetPlayerId: string }
  | { type: "exposer"; centerIndices: (0 | 1 | 2)[] }
  | { type: "body-snatcher"; targetPlayerId: string }
  | { type: "the-thing"; direction: "left" | "right" | "skip" }
  | { type: "no-action" };

export type ActionResult =
  | { type: "view"; viewedCards: { label: string; role: RoleType }[] }
  | {
      type: "swap";
      yourNewRole: RoleType | null;
      detail: string;
    }
  | { type: "no-action"; reason: string }
  | { type: "artifact"; recipient: string; artifact: ArtifactType }
  | { type: "shielded"; targetName: string }
  | { type: "reveal"; targetName: string; role: RoleType; flippedBack: boolean };

export interface SerializablePlayer {
  id: string;
  name: string;
  isConnected: boolean;
  isHost: boolean;
}

export interface VoteResult {
  playerId: string;
  name: string;
  voteCount: number;
  voters: string[];
}

export interface WinnerResult {
  team: TeamType;
  playerIds: string[];
  message: string;
}

export interface SerializableGameRoom {
  code: string;
  hostId: string;
  phase: GamePhase;
  players: SerializablePlayer[];
  selectedRoles: RoleType[];
  nightSubmittedCount: number;
  nightTotalCount: number;
  discussionEndTime: number | null;
  discussionMinutes: number;
  votesSubmittedCount: number;
  voteEndTime: number | null;
  revealedPlayerIds: string[];
  revealedCenterIndices: number[];
  shieldedPlayerId?: string | null;
  // Only populated in result phase
  voteResults?: VoteResult[];
  eliminatedPlayerIds?: string[];
  winners?: WinnerResult[];
  finalCards?: { playerId: string; role: RoleType; originalRole: RoleType }[];
  centerFinalCards?: [RoleType, RoleType, RoleType];
  movedPlayerIds?: string[];
  assignedArtifacts?: { playerId: string; artifact: ArtifactType }[];
}

export interface Player {
  id: string;
  name: string;
  socketId: string;
  isConnected: boolean;
}

export interface GameRoom {
  code: string;
  hostId: string;
  players: Map<string, Player>;
  selectedRoles: RoleType[];
  phase: GamePhase;

  // Card state (mutated during night resolution)
  originalCards: Map<string, RoleType>;
  playerCards: Map<string, RoleType>;
  centerCards: [RoleType, RoleType, RoleType];
  alphaCenterCard: RoleType | null;

  // Night phase
  shieldedPlayerId: string | null;
  nightActions: Map<string, NightAction>;
  nightResults: Map<string, ActionResult>;

  // Doppelganger two-step state
  doppelgangerState: {
    viewedRole: RoleType;
    viewedPlayerId: string;
  } | null;
  doppelgangerSubActionNeeded: boolean;

  // Witch two-step state
  witchPeekedCard: { playerId: string; centerIndex: 0 | 1 | 2 } | null;

  // Revealer / Exposer
  revealedPlayerIds: Set<string>;
  revealedCenterIndices: Set<number>;

  // Day phase
  discussionEndTime: number | null;
  discussionMinutes: number;

  // Curator artifacts
  assignedArtifacts: Map<string, ArtifactType>;

  // Vote phase
  votes: Map<string, string | null>;
  voteEndTime: number | null;

  // Result
  eliminatedPlayerIds: string[];
  winners: WinnerResult[];
  movedPlayerIds: string[];

  createdAt: number;
}
