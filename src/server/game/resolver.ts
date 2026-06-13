import type {
  GameRoom,
  RoleType,
  NightAction,
  ActionResult,
  ArtifactType,
} from "../store/types";
import { WAKE_ORDER, WEREWOLF_ROLES, ALL_ARTIFACTS } from "./roles";

interface ResolutionCtx {
  playerCards: Map<string, RoleType>;
  centerCards: [RoleType, RoleType, RoleType];
  alphaCenterCard: RoleType | null;
  shieldedPlayerId: string | null;
  revealedPlayerIds: Set<string>;
  assignedArtifacts: Map<string, ArtifactType>;
  doppelgangerState: GameRoom["doppelgangerState"];
  originalCards: Map<string, RoleType>;
  players: Map<string, { id: string; name: string }>;
}

function deepCloneCtx(room: GameRoom): ResolutionCtx {
  return {
    playerCards: new Map(room.playerCards),
    centerCards: [...room.centerCards] as [RoleType, RoleType, RoleType],
    alphaCenterCard: room.alphaCenterCard,
    shieldedPlayerId: room.shieldedPlayerId,
    revealedPlayerIds: new Set(room.revealedPlayerIds),
    assignedArtifacts: new Map(room.assignedArtifacts),
    doppelgangerState: room.doppelgangerState,
    originalCards: new Map(room.originalCards),
    players: new Map(
      [...room.players.entries()].map(([id, p]) => [id, { id, name: p.name }])
    ),
  };
}

function isShielded(ctx: ResolutionCtx, targetId: string): boolean {
  return ctx.shieldedPlayerId === targetId;
}

function getPlayerName(ctx: ResolutionCtx, id: string): string {
  return ctx.players.get(id)?.name ?? id;
}

function randomArtifact(): ArtifactType {
  return ALL_ARTIFACTS[
    Math.floor(Math.random() * ALL_ARTIFACTS.length)
  ] as ArtifactType;
}

// ─── Per-role action resolvers ────────────────────────────────────────────────

// === SENTINEL (0) ===
function resolveSentinel(
  ctx: ResolutionCtx,
  action: NightAction
): ActionResult {
  if (action.type === "sentinel" && action.targetPlayerId !== null) {
    ctx.shieldedPlayerId = action.targetPlayerId;
    const name = getPlayerName(ctx, action.targetPlayerId);
    return {
      type: "view",
      viewedCards: [{ label: `${name}'s card is now shielded`, role: ctx.playerCards.get(action.targetPlayerId) ?? "Villager" }],
    };
  }
  return { type: "no-action", reason: "You chose not to shield anyone." };
}

// === WEREWOLF GROUP (2) ===
function resolveWerewolfGroup(
  ctx: ResolutionCtx,
  playerId: string
): ActionResult {
  const werewolfPlayerIds = [...ctx.originalCards.entries()]
    .filter(([, role]) => WEREWOLF_ROLES.includes(role))
    .map(([id]) => id);

  const others = werewolfPlayerIds.filter((id) => id !== playerId);

  const loneWolf =
    ctx.originalCards.get(playerId) === "Werewolf" &&
    werewolfPlayerIds.filter((id) => ctx.originalCards.get(id) === "Werewolf").length === 1;

  if (loneWolf) {
    const center = ctx.centerCards[0];
    return {
      type: "view",
      viewedCards: [
        { label: "You are the lone wolf. Center card 1", role: center },
      ],
    };
  }

  if (others.length === 0) {
    return {
      type: "view",
      viewedCards: [{ label: "No other werewolves — the others are in the center", role: "Werewolf" }],
    };
  }

  return {
    type: "view",
    viewedCards: others.map((id) => ({
      label: `${getPlayerName(ctx, id)} is a fellow werewolf`,
      role: ctx.originalCards.get(id) ?? "Werewolf",
    })),
  };
}

// === ALPHA WOLF (2.1) ===
function resolveAlphaWolf(
  ctx: ResolutionCtx,
  playerId: string,
  action: NightAction
): ActionResult {
  // First get werewolf group view
  const werewolfResult = resolveWerewolfGroup(ctx, playerId);

  if (
    action.type === "alpha-wolf" &&
    ctx.alphaCenterCard !== null
  ) {
    const targetId = action.targetPlayerId;

    if (isShielded(ctx, targetId)) {
      return {
        type: "view",
        viewedCards: [
          ...(werewolfResult.type === "view" ? werewolfResult.viewedCards : []),
          { label: "Target was shielded — no swap happened", role: ctx.playerCards.get(targetId) ?? "Villager" },
        ],
      };
    }

    const oldCard = ctx.playerCards.get(targetId) ?? "Villager";
    ctx.playerCards.set(targetId, ctx.alphaCenterCard);
    ctx.alphaCenterCard = oldCard;

    return {
      type: "swap",
      yourNewRole: null,
      detail: `You gave ${getPlayerName(ctx, targetId)} the Werewolf card. Their old card (${oldCard}) is now in the alpha center slot.`,
    };
  }

  return werewolfResult;
}

// === MYSTIC WOLF (2.2) ===
function resolveMysticWolf(
  ctx: ResolutionCtx,
  playerId: string,
  action: NightAction
): ActionResult {
  const werewolfResult = resolveWerewolfGroup(ctx, playerId);

  if (action.type === "view-player") {
    const targetId = action.targetPlayerId;

    if (isShielded(ctx, targetId)) {
      return {
        type: "view",
        viewedCards: [
          ...(werewolfResult.type === "view" ? werewolfResult.viewedCards : []),
          { label: `${getPlayerName(ctx, targetId)}'s card is shielded`, role: "Villager" },
        ],
      };
    }

    const role = ctx.playerCards.get(targetId) ?? "Villager";
    return {
      type: "view",
      viewedCards: [
        ...(werewolfResult.type === "view" ? werewolfResult.viewedCards : []),
        { label: `${getPlayerName(ctx, targetId)}'s card`, role },
      ],
    };
  }

  return werewolfResult;
}

// === MINION (3) ===
function resolveMinion(ctx: ResolutionCtx): ActionResult {
  const werewolfPlayerIds = [...ctx.originalCards.entries()]
    .filter(([, role]) => WEREWOLF_ROLES.includes(role))
    .map(([id]) => id);

  if (werewolfPlayerIds.length === 0) {
    return {
      type: "view",
      viewedCards: [{ label: "No werewolves were dealt — you must keep a non-minion player alive to win", role: "Villager" }],
    };
  }

  return {
    type: "view",
    viewedCards: werewolfPlayerIds.map((id) => ({
      label: `${getPlayerName(ctx, id)} is a werewolf`,
      role: ctx.originalCards.get(id) ?? "Werewolf",
    })),
  };
}

// === MASON (4) ===
function resolveMason(ctx: ResolutionCtx, playerId: string): ActionResult {
  const masonIds = [...ctx.originalCards.entries()]
    .filter(([id, role]) => role === "Mason" && id !== playerId)
    .map(([id]) => id);

  if (masonIds.length === 0) {
    return {
      type: "view",
      viewedCards: [{ label: "No other Masons — the other Mason is in the center", role: "Mason" }],
    };
  }

  return {
    type: "view",
    viewedCards: masonIds.map((id) => ({
      label: `${getPlayerName(ctx, id)} is a Mason`,
      role: "Mason" as RoleType,
    })),
  };
}

// === SEER (5) ===
function resolveSeer(
  ctx: ResolutionCtx,
  action: NightAction
): ActionResult {
  if (action.type === "view-player") {
    const targetId = action.targetPlayerId;

    if (isShielded(ctx, targetId)) {
      return { type: "shielded", targetName: getPlayerName(ctx, targetId) };
    }

    const role = ctx.playerCards.get(targetId) ?? "Villager";
    return {
      type: "view",
      viewedCards: [{ label: `${getPlayerName(ctx, targetId)}'s card`, role }],
    };
  }

  if (action.type === "view-two-center") {
    return {
      type: "view",
      viewedCards: action.indices.map((i) => ({
        label: `Center card ${i + 1}`,
        role: ctx.centerCards[i],
      })),
    };
  }

  return { type: "no-action", reason: "No action taken." };
}

// === APPRENTICE SEER (5.1) ===
function resolveApprenticeSeer(
  ctx: ResolutionCtx,
  action: NightAction
): ActionResult {
  if (action.type === "view-center") {
    return {
      type: "view",
      viewedCards: [
        { label: `Center card ${action.centerIndex + 1}`, role: ctx.centerCards[action.centerIndex] },
      ],
    };
  }
  return { type: "no-action", reason: "No action taken." };
}

// === PARANORMAL INVESTIGATOR (5.2) ===
function resolvePI(
  ctx: ResolutionCtx,
  playerId: string,
  action: NightAction
): ActionResult {
  if (action.type !== "pi") return { type: "no-action", reason: "No action taken." };

  const viewedCards: { label: string; role: RoleType }[] = [];

  for (const targetId of action.targetPlayerIds) {
    if (isShielded(ctx, targetId)) {
      viewedCards.push({ label: `${getPlayerName(ctx, targetId)}'s card is shielded`, role: "Villager" });
      break;
    }

    const role = ctx.playerCards.get(targetId) ?? "Villager";
    viewedCards.push({ label: `${getPlayerName(ctx, targetId)}'s card`, role });

    if (WEREWOLF_ROLES.includes(role)) {
      ctx.playerCards.set(playerId, role);
      viewedCards.push({ label: "You saw a werewolf — you are now a Werewolf!", role });
      break;
    }

    if (role === "Tanner") {
      ctx.playerCards.set(playerId, "Tanner");
      viewedCards.push({ label: "You saw the Tanner — you are now a Tanner!", role: "Tanner" });
      break;
    }
  }

  return { type: "view", viewedCards };
}

// === ROBBER (6) ===
function resolveRobber(
  ctx: ResolutionCtx,
  playerId: string,
  action: NightAction
): ActionResult {
  if (action.type === "rob") {
    const targetId = action.targetPlayerId;

    if (isShielded(ctx, targetId)) {
      return { type: "shielded", targetName: getPlayerName(ctx, targetId) };
    }

    const myCard = ctx.playerCards.get(playerId) ?? "Robber";
    const theirCard = ctx.playerCards.get(targetId) ?? "Villager";

    ctx.playerCards.set(playerId, theirCard);
    ctx.playerCards.set(targetId, myCard);

    return {
      type: "swap",
      yourNewRole: theirCard,
      detail: `You robbed ${getPlayerName(ctx, targetId)} and got: ${theirCard}`,
    };
  }

  return { type: "no-action", reason: "You chose not to rob anyone." };
}

// === WITCH (6.1) ===
function resolveWitch(
  ctx: ResolutionCtx,
  playerId: string,
  action: NightAction
): ActionResult {
  if (action.type === "witch") {
    const centerIndex = action.centerIndex;
    const targetId = action.giveToPlayerId;

    if (isShielded(ctx, targetId)) {
      return { type: "shielded", targetName: getPlayerName(ctx, targetId) };
    }

    const centerCard = ctx.centerCards[centerIndex];
    const targetCard = ctx.playerCards.get(targetId) ?? "Villager";

    ctx.centerCards[centerIndex] = targetCard;
    ctx.playerCards.set(targetId, centerCard);

    const newMyCard = ctx.playerCards.get(playerId);
    return {
      type: "swap",
      yourNewRole: newMyCard ?? null,
      detail: `You gave ${getPlayerName(ctx, targetId)} the ${centerCard} from center. Your card is now: ${newMyCard ?? "unchanged"}`,
    };
  }

  return { type: "no-action", reason: "No action taken." };
}

// === TROUBLEMAKER (7) ===
function resolveTroublemaker(
  ctx: ResolutionCtx,
  action: NightAction
): ActionResult {
  if (action.type === "swap-players") {
    const { playerA, playerB } = action;

    const aShielded = isShielded(ctx, playerA);
    const bShielded = isShielded(ctx, playerB);

    if (aShielded || bShielded) {
      const shieldedName = aShielded
        ? getPlayerName(ctx, playerA)
        : getPlayerName(ctx, playerB);
      return { type: "shielded", targetName: shieldedName };
    }

    const cardA = ctx.playerCards.get(playerA) ?? "Villager";
    const cardB = ctx.playerCards.get(playerB) ?? "Villager";

    ctx.playerCards.set(playerA, cardB);
    ctx.playerCards.set(playerB, cardA);

    return {
      type: "swap",
      yourNewRole: null,
      detail: `You swapped ${getPlayerName(ctx, playerA)}'s and ${getPlayerName(ctx, playerB)}'s cards.`,
    };
  }

  return { type: "no-action", reason: "You chose not to swap anyone." };
}

// === VILLAGE IDIOT (7.1) ===
function resolveVillageIdiot(
  ctx: ResolutionCtx,
  playerId: string,
  action: NightAction
): ActionResult {
  if (action.type === "village-idiot" && action.direction !== "skip") {
    const allPlayerIds = [...ctx.players.keys()];
    const rotatable = allPlayerIds.filter(
      (id) => id !== playerId && id !== ctx.shieldedPlayerId
    );

    if (rotatable.length < 2) {
      return { type: "no-action", reason: "Not enough players to rotate." };
    }

    const cards = rotatable.map((id) => ctx.playerCards.get(id) ?? "Villager");

    if (action.direction === "right") {
      // shift right: last card goes to first position
      const last = cards.pop()!;
      cards.unshift(last);
    } else {
      // shift left: first card goes to last position
      const first = cards.shift()!;
      cards.push(first);
    }

    rotatable.forEach((id, i) => ctx.playerCards.set(id, cards[i]!));

    return {
      type: "swap",
      yourNewRole: null,
      detail: `You rotated all other players' cards to the ${action.direction}.`,
    };
  }

  return { type: "no-action", reason: "You chose not to rotate." };
}

// === DRUNK (8) ===
function resolveDrunk(
  ctx: ResolutionCtx,
  playerId: string,
  action: NightAction
): ActionResult {
  if (action.type === "drunk") {
    const myCard = ctx.playerCards.get(playerId) ?? "Drunk";
    const centerCard = ctx.centerCards[action.centerIndex];

    ctx.centerCards[action.centerIndex] = myCard;
    ctx.playerCards.set(playerId, centerCard);

    return {
      type: "swap",
      yourNewRole: null,
      detail: `You swapped your card with center card ${action.centerIndex + 1}. You don't know what you are now.`,
    };
  }

  return { type: "no-action", reason: "No action taken." };
}

// === INSOMNIAC (9) ===
function resolveInsomniac(ctx: ResolutionCtx, playerId: string): ActionResult {
  const role = ctx.playerCards.get(playerId) ?? "Insomniac";
  return {
    type: "view",
    viewedCards: [{ label: "Your current card", role }],
  };
}

// === REVEALER (10) ===
function resolveRevealer(
  ctx: ResolutionCtx,
  action: NightAction
): ActionResult {
  if (action.type === "revealer") {
    const targetId = action.targetPlayerId;

    if (isShielded(ctx, targetId)) {
      return { type: "shielded", targetName: getPlayerName(ctx, targetId) };
    }

    const role = ctx.playerCards.get(targetId) ?? "Villager";
    const isWolfOrTanner =
      WEREWOLF_ROLES.includes(role) || role === "Tanner";

    if (!isWolfOrTanner) {
      ctx.revealedPlayerIds.add(targetId);
    }

    return {
      type: "reveal",
      targetName: getPlayerName(ctx, targetId),
      role,
      flippedBack: isWolfOrTanner,
    };
  }

  return { type: "no-action", reason: "No action taken." };
}

// === CURATOR (11) ===
function resolveCurator(
  ctx: ResolutionCtx,
  action: NightAction
): ActionResult {
  if (action.type === "curator") {
    const { targetPlayerId, artifact } = action;

    if (isShielded(ctx, targetPlayerId)) {
      return { type: "shielded", targetName: getPlayerName(ctx, targetPlayerId) };
    }

    ctx.assignedArtifacts.set(targetPlayerId, artifact);

    return {
      type: "artifact",
      recipient: getPlayerName(ctx, targetPlayerId),
      artifact,
    };
  }

  return { type: "no-action", reason: "No action taken." };
}

// === DOPPELGANGER ===
function resolveDoppelganger(
  ctx: ResolutionCtx,
  playerId: string,
  action: NightAction,
  doppelgangerState: NonNullable<GameRoom["doppelgangerState"]>
): ActionResult {
  const { viewedRole } = doppelgangerState;

  ctx.playerCards.set(playerId, viewedRole);

  // For passive roles that just see something, compute their result
  switch (viewedRole) {
    case "Minion":
      return resolveMinion(ctx);
    case "Mason":
      return resolveMason(ctx, playerId);
    case "Insomniac":
      return resolveInsomniac(ctx, playerId);
    case "Werewolf":
    case "AlphaWolf":
    case "MysticWolf":
    case "DreamWolf":
      return resolveWerewolfGroup(ctx, playerId);
    // Action roles: the sub-action was already stored as `action`
    case "Seer":
      return resolveSeer(ctx, action);
    case "ApprenticeSeer":
      return resolveApprenticeSeer(ctx, action);
    case "Robber":
      return resolveRobber(ctx, playerId, action);
    case "Troublemaker":
      return resolveTroublemaker(ctx, action);
    case "Drunk":
      return resolveDrunk(ctx, playerId, action);
    case "ParanormalInvestigator":
      return resolvePI(ctx, playerId, action);
    case "Witch":
      return resolveWitch(ctx, playerId, action);
    case "Sentinel":
      return resolveSentinel(ctx, action);
    case "VillageIdiot":
      return resolveVillageIdiot(ctx, playerId, action);
    case "Revealer":
      return resolveRevealer(ctx, action);
    case "Curator":
      return resolveCurator(ctx, action);
    default:
      return {
        type: "view",
        viewedCards: [
          { label: `You are now a ${viewedRole}`, role: viewedRole },
        ],
      };
  }
}

// ─── Main resolution entry point ──────────────────────────────────────────────

export function resolveNightActions(room: GameRoom): Map<string, ActionResult> {
  const ctx = deepCloneCtx(room);
  const results = new Map<string, ActionResult>();

  // Sort players by wake order of their ORIGINAL role
  const sortedPlayers = [...room.players.keys()].sort((a, b) => {
    const orderA = WAKE_ORDER[room.originalCards.get(a) ?? "Villager"] ?? 99;
    const orderB = WAKE_ORDER[room.originalCards.get(b) ?? "Villager"] ?? 99;
    return orderA - orderB;
  });

  for (const playerId of sortedPlayers) {
    const originalRole = room.originalCards.get(playerId) ?? "Villager";
    const action = room.nightActions.get(playerId) ?? { type: "no-action" as const };

    let result: ActionResult;

    switch (originalRole) {
      case "Doppelganger":
        if (room.doppelgangerState) {
          result = resolveDoppelganger(ctx, playerId, action, room.doppelgangerState);
        } else {
          result = { type: "no-action", reason: "No target chosen." };
        }
        break;
      case "Sentinel":
        result = resolveSentinel(ctx, action);
        break;
      case "Werewolf":
      case "DreamWolf":
        result = resolveWerewolfGroup(ctx, playerId);
        break;
      case "AlphaWolf":
        result = resolveAlphaWolf(ctx, playerId, action);
        break;
      case "MysticWolf":
        result = resolveMysticWolf(ctx, playerId, action);
        break;
      case "Minion":
        result = resolveMinion(ctx);
        break;
      case "Mason":
        result = resolveMason(ctx, playerId);
        break;
      case "Seer":
        result = resolveSeer(ctx, action);
        break;
      case "ApprenticeSeer":
        result = resolveApprenticeSeer(ctx, action);
        break;
      case "ParanormalInvestigator":
        result = resolvePI(ctx, playerId, action);
        break;
      case "Robber":
        result = resolveRobber(ctx, playerId, action);
        break;
      case "Witch":
        result = resolveWitch(ctx, playerId, action);
        break;
      case "Troublemaker":
        result = resolveTroublemaker(ctx, action);
        break;
      case "VillageIdiot":
        result = resolveVillageIdiot(ctx, playerId, action);
        break;
      case "Drunk":
        result = resolveDrunk(ctx, playerId, action);
        break;
      case "Insomniac":
        result = resolveInsomniac(ctx, playerId);
        break;
      case "Revealer":
        result = resolveRevealer(ctx, action);
        break;
      case "Curator":
        result = resolveCurator(ctx, action);
        break;
      default:
        result = { type: "no-action", reason: "You slept peacefully." };
    }

    results.set(playerId, result);
  }

  // Commit mutations back to the room
  room.playerCards = ctx.playerCards;
  room.centerCards = ctx.centerCards;
  room.alphaCenterCard = ctx.alphaCenterCard;
  room.shieldedPlayerId = ctx.shieldedPlayerId;
  room.revealedPlayerIds = ctx.revealedPlayerIds;
  room.assignedArtifacts = ctx.assignedArtifacts;
  room.nightResults = results;
  room.phase = "night-result";

  return results;
}
