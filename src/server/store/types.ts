import type { CardsEach } from "../game/places";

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

export type TeamType = "village" | "werewolf" | "tanner" | "alien" | "blob" | "independent";

/** A spot on the table: a place in front of a player (see places.ts), or one of the center cards. */
export type Slot = `p:${string}` | `c:${number}`;

/** A physical card. It keeps its identity as it moves around the table. */
export interface Card {
  id: number;
  role: RoleType;
  /** What the card counts as, when that differs from its face (Doppelganger, P.I., snatched cards). */
  as?: RoleType;
}

/** What a player picked. The player's role decides what the picks mean. All empty = skipped. */
export interface NightAction {
  /** Places in front of players. With one card each, that's the same as the player. */
  players: string[];
  centers: number[];
  direction?: "left" | "right";
}

export interface Copied {
  by: string;
  from: string;
  role: RoleType;
}

export interface CardMove {
  from: Slot;
  to: Slot;
}

export interface SeenCard {
  slot: Slot;
  role: RoleType;
}

/** One line of a player's private morning report. */
export interface ReportEntry {
  title: string;
  detail?: string;
  tone: "look" | "move" | "info" | "blocked" | "alert";
  /** Cards this player saw, at the position they were in at that moment. */
  cards: SeenCard[];
  /** Places this entry is about. Every place of a player, if it isn't about one card. */
  about: string[];
  moves: CardMove[];
}

/** One step of the full night, shown to everybody once the game is over. */
export interface NightEvent {
  actorId: string;
  role: RoleType;
  isCopy: boolean;
  text: string;
  looked: Slot[];
  moves: CardMove[];
  blocked: boolean;
}

export interface PlayerOutcome {
  playerId: string;
  role: RoleType;
  team: TeamType;
  won: boolean;
  reason: string;
}

export interface GameResult {
  headline: string;
  detail: string;
  winningTeams: TeamType[];
  outcomes: PlayerOutcome[];
}

export interface Elimination {
  playerId: string;
  cause: "vote" | "hunter";
}

export interface SerializablePlayer {
  id: string;
  name: string;
  isConnected: boolean;
  isHost: boolean;
}

export interface ResultState extends GameResult {
  eliminated: Elimination[];
  votes: { voterId: string; targetId: string | null }[];
  dealtPlayers: { place: string; card: Card }[];
  dealtCenter: Card[];
  finalPlayers: { place: string; card: Card }[];
  finalCenter: Card[];
  artifacts: { playerId: string; artifact: ArtifactType }[];
  nightLog: NightEvent[];
}

/** Everything that is public. Sent to the whole room. */
export interface SerializableGameRoom {
  code: string;
  hostId: string;
  phase: GamePhase;
  /** In seating order: the next player in the list sits to your left. */
  players: SerializablePlayer[];
  selectedRoles: RoleType[];
  cardsEach: CardsEach;
  centerCount: number;
  /**
   * True when the night is only waiting on players who have dropped out.
   * Nothing else about who is done gets out: a slow player is probably the Doppelganger.
   */
  nightStalled: boolean;
  discussionMinutes: number;
  /** Server clock, so countdowns are right even if a phone's clock is not. */
  now: number;
  discussionEndTime: number | null;
  voteEndTime: number | null;
  votesSubmittedCount: number;
  // From the day phase onwards
  shieldedPlaces: string[];
  artifactPlayerIds: string[];
  revealedPlaces: { place: string; role: RoleType }[];
  revealedCenter: { index: number; role: RoleType }[];
  // Result phase only
  result: ResultState | null;
}

/** A card a player was dealt, and what they know about it before the morning. */
export interface HandCard {
  place: string;
  role: RoleType;
  /** Doppelganger only: which card was copied, and what it was. */
  copied: { place: string; role: RoleType } | null;
  /** The other werewolves or aliens, as dealt. Null for roles that aren't told. */
  teammates: string[] | null;
  /** This card's action has been picked. */
  done: boolean;
}

/** What only one player may know. Sent to that player alone. */
export interface PrivateState {
  /** As dealt. Empty in the lobby. */
  hand: HandCard[];
  /** How many picks this player has sent in, so an answer can say which question it belongs to. */
  turn: number;
  hasSubmitted: boolean;
  /** Null until everybody has acted. */
  report: ReportEntry[] | null;
  /** Null until the day starts. */
  artifact: ArtifactType | null;
  hasVoted: boolean;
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
  discussionMinutes: number;
  cardsEach: CardsEach;

  // Cards, by place. `dealt*` never change; the others move during night resolution.
  dealtCards: Map<string, Card>;
  dealtCenter: Card[];
  playerCards: Map<string, Card>;
  /** The extra Werewolf comes last, when the Alpha Wolf is in the game. */
  centerCards: Card[];

  // Night
  /** By the place of the card that acts. */
  nightActions: Map<string, NightAction>;
  /** The Doppelganger's place, the place they copied, and what was there. */
  copied: Copied | null;
  reports: Map<string, ReportEntry[]>;
  nightLog: NightEvent[];
  shieldedPlaces: Set<string>;
  revealedPlaces: Set<string>;
  revealedCenterIndices: Set<number>;
  artifacts: Map<string, ArtifactType>;

  // Day / vote
  discussionEndTime: number | null;
  voteEndTime: number | null;
  votes: Map<string, string | null>;

  // Result
  eliminated: Elimination[];
  result: GameResult | null;

  createdAt: number;
}
