import type {
  GameRoom,
  RoleType,
  NightAction,
  ActionResult,
  ArtifactType,
} from "../store/types";
import { WAKE_ORDER, WEREWOLF_ROLES, ALIEN_TEAM_ROLES, ALL_ARTIFACTS } from "./roles";

interface ResolutionCtx {
  playerCards: Map<string, RoleType>;
  centerCards: [RoleType, RoleType, RoleType];
  alphaCenterCard: RoleType | null;
  shieldedPlayerId: string | null;
  revealedPlayerIds: Set<string>;
  revealedCenterIndices: Set<number>;
  assignedArtifacts: Map<string, ArtifactType>;
  doppelgangerState: GameRoom["doppelgangerState"];
  originalCards: Map<string, RoleType>;
  players: Map<string, { id: string; name: string }>;
  playerOrder: string[];
  thingTappedPlayerIds: Set<string>;
  viewedOrMovedIds: Set<string>;
  movedPlayerIds: Set<string>;
}

function deepCloneCtx(room: GameRoom): ResolutionCtx {
  return {
    playerCards: new Map(room.playerCards),
    centerCards: [...room.centerCards] as [RoleType, RoleType, RoleType],
    alphaCenterCard: room.alphaCenterCard,
    shieldedPlayerId: room.shieldedPlayerId,
    revealedPlayerIds: new Set(room.revealedPlayerIds),
    revealedCenterIndices: new Set(room.revealedCenterIndices),
    assignedArtifacts: new Map(room.assignedArtifacts),
    doppelgangerState: room.doppelgangerState,
    originalCards: new Map(room.originalCards),
    players: new Map(
      [...room.players.entries()].map(([id, p]) => [id, { id, name: p.name }])
    ),
    playerOrder: [...room.players.keys()],
    thingTappedPlayerIds: new Set(),
    viewedOrMovedIds: new Set(),
    movedPlayerIds: new Set(),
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
    ctx.movedPlayerIds.add(targetId);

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
      ctx.movedPlayerIds.add(playerId);
      viewedCards.push({ label: "You saw a werewolf — you are now a Werewolf!", role });
      break;
    }

    if (role === "Tanner") {
      ctx.playerCards.set(playerId, "Tanner");
      ctx.movedPlayerIds.add(playerId);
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
    ctx.movedPlayerIds.add(playerId);
    ctx.movedPlayerIds.add(targetId);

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
    ctx.movedPlayerIds.add(targetId);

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
    ctx.movedPlayerIds.add(playerA);
    ctx.movedPlayerIds.add(playerB);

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

    rotatable.forEach((id, i) => {
      ctx.playerCards.set(id, cards[i]!);
      ctx.movedPlayerIds.add(id);
    });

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
    ctx.movedPlayerIds.add(playerId);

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
    // ONUA active roles
    case "Oracle":
      return resolveOracle(ctx, action);
    case "Psychic":
      return resolvePsychic(ctx, action);
    case "Exposer":
      return resolveExposer(ctx, action);
    case "Mortician":
      return resolveMortician(ctx, action);
    // Bonus Pack active roles
    case "AuraSeer":
      return resolveAuraSeer(ctx);
    case "BodySnatcher":
      return resolveBodySnatcher(ctx, playerId, action);
    // Passive ONUA roles (Doppelganger becomes them, result computed without sub-action)
    case "Alien":
    case "Groob":
    case "Zerb":
      if (viewedRole === "Groob") return resolveGroob(ctx);
      if (viewedRole === "Zerb") return resolveZerb(ctx);
      return resolveAlienGroup(ctx, playerId);
    case "SyntheticAlien":
      return resolveSyntheticAlien(ctx);
    case "Leader":
      return resolveLeader(ctx);
    case "Cow":
      return resolveCow(ctx, playerId);
    case "Rascal":
      return resolveRascal(ctx, playerId);
    case "Blob":
      return resolveBlob(ctx, playerId);
    // Bonus Pack passive roles
    case "Squire":
      return resolveSquire(ctx);
    case "Beholder":
      return resolveBeholder(ctx);
    case "TheThing":
      return resolveThing(ctx, playerId, action);
    case "Empath":
      return resolveEmpath(ctx, playerId);
    case "Cursed":
      return { type: "no-action", reason: "The Cursed does not wake at night." };
    case "ApprenticeTanner":
      return resolveApprenticeTanner(ctx);
    default:
      return {
        type: "view",
        viewedCards: [
          { label: `You are now a ${viewedRole}`, role: viewedRole },
        ],
      };
  }
}

// ─── Bonus Pack resolvers ─────────────────────────────────────────────────────

// === SQUIRE (3.1) — sees who the Werewolves are ===
function resolveSquire(ctx: ResolutionCtx): ActionResult {
  const werewolfEntries = [...ctx.originalCards.entries()].filter(([, role]) => WEREWOLF_ROLES.includes(role));
  if (werewolfEntries.length === 0) {
    return {
      type: "view",
      viewedCards: [{ label: "No Werewolves were dealt to players — you win if any other player is eliminated", role: "Villager" }],
    };
  }
  return {
    type: "view",
    viewedCards: werewolfEntries.map(([id, role]) => ({
      label: `${getPlayerName(ctx, id)} is a Werewolf`,
      role,
    })),
  };
}

// === AURA SEER (7.9) — sees all players who have viewed or moved a card this night ===
function resolveAuraSeer(ctx: ResolutionCtx): ActionResult {
  if (ctx.viewedOrMovedIds.size === 0) {
    return {
      type: "view",
      viewedCards: [{ label: "No players have viewed or moved a card tonight (all thumbs down)", role: "Villager" }],
    };
  }
  return {
    type: "view",
    viewedCards: [...ctx.viewedOrMovedIds].map((id) => ({
      label: `${getPlayerName(ctx, id)} viewed or moved a card tonight (thumb up)`,
      role: ctx.playerCards.get(id) ?? "Villager",
    })),
  };
}

// === BEHOLDER (5.6) — sees who the Seer and Apprentice Seer are ===
function resolveBeholder(ctx: ResolutionCtx): ActionResult {
  const viewedCards: { label: string; role: RoleType }[] = [];
  const seerEntry = [...ctx.originalCards.entries()].find(([, role]) => role === "Seer");
  const appSeerEntry = [...ctx.originalCards.entries()].find(([, role]) => role === "ApprenticeSeer");
  if (!seerEntry && !appSeerEntry) {
    return {
      type: "view",
      viewedCards: [{ label: "No Seer or Apprentice Seer was dealt — you must find the truth yourself", role: "Villager" }],
    };
  }
  if (seerEntry) {
    viewedCards.push({ label: `${getPlayerName(ctx, seerEntry[0])} is the Seer`, role: ctx.playerCards.get(seerEntry[0]) ?? "Seer" });
  }
  if (appSeerEntry) {
    viewedCards.push({ label: `${getPlayerName(ctx, appSeerEntry[0])} is the Apprentice Seer`, role: ctx.playerCards.get(appSeerEntry[0]) ?? "ApprenticeSeer" });
  }
  return { type: "view", viewedCards };
}

// === BODY SNATCHER (12.4) — steals target's card, gives own card to target; both become Alien ===
function resolveBodySnatcher(
  ctx: ResolutionCtx,
  playerId: string,
  action: NightAction
): ActionResult {
  // Show alien teammates (Body Snatcher woke with Aliens first)
  const alienTeammates = [...ctx.originalCards.entries()]
    .filter(([id, role]) => id !== playerId && ALIEN_TEAM_ROLES.includes(role))
    .map(([id]) => ({ label: `${getPlayerName(ctx, id)} is a fellow Alien`, role: ctx.originalCards.get(id) ?? "Alien" as RoleType }));

  if (action.type === "body-snatcher") {
    const { targetPlayerId } = action;
    if (isShielded(ctx, targetPlayerId)) {
      return { type: "shielded", targetName: getPlayerName(ctx, targetPlayerId) };
    }
    // Must target a non-Alien player
    if (ALIEN_TEAM_ROLES.includes(ctx.originalCards.get(targetPlayerId) ?? "Villager")) {
      return { type: "no-action", reason: "You cannot steal from an Alien player." };
    }
    const targetCard = ctx.playerCards.get(targetPlayerId) ?? "Villager";
    // Body Snatcher takes the target's card; target receives the Body Snatcher card
    ctx.playerCards.set(playerId, targetCard);
    ctx.playerCards.set(targetPlayerId, "BodySnatcher");
    ctx.movedPlayerIds.add(playerId);
    ctx.movedPlayerIds.add(targetPlayerId);
    return {
      type: "swap",
      yourNewRole: targetCard,
      detail: `Alien teammates: ${alienTeammates.map(c => c.label).join("; ") || "none"}. You stole ${getPlayerName(ctx, targetPlayerId)}'s ${targetCard} card. They now hold your Body Snatcher card and are also an Alien.`,
    };
  }
  // No steal action — still show alien team info
  return {
    type: "view",
    viewedCards: alienTeammates.length > 0
      ? alienTeammates
      : [{ label: "You are the only Alien in play", role: "Alien" as RoleType }],
  };
}

// === THE THING (7.2) — taps one chosen neighbor; does not see their card ===
function resolveThing(ctx: ResolutionCtx, playerId: string, action: NightAction): ActionResult {
  const order = ctx.playerOrder;
  const idx = order.indexOf(playerId);
  if (idx === -1 || order.length < 2) {
    return { type: "no-action", reason: "No neighbors to tap." };
  }
  const left = order[(idx - 1 + order.length) % order.length]!;
  const right = order[(idx + 1) % order.length]!;

  if (action.type !== "the-thing" || action.direction === "skip") {
    return { type: "no-action", reason: "You chose not to tap anyone." };
  }

  const tappedId = action.direction === "left" ? left : right;
  ctx.thingTappedPlayerIds.add(tappedId);
  return { type: "no-action", reason: `You tapped ${getPlayerName(ctx, tappedId)} on the shoulder.` };
}

// === EMPATH (9.1) — sees both neighbors' current cards ===
function resolveEmpath(ctx: ResolutionCtx, playerId: string): ActionResult {
  const order = ctx.playerOrder;
  const idx = order.indexOf(playerId);
  if (idx === -1 || order.length < 2) {
    return { type: "no-action", reason: "No neighbors to sense." };
  }
  const left = order[(idx - 1 + order.length) % order.length]!;
  const right = order[(idx + 1) % order.length]!;
  const neighbors = left === right ? [left] : [left, right];
  return {
    type: "view",
    viewedCards: neighbors.map((id) => ({
      label: `${getPlayerName(ctx, id)}'s current card`,
      role: ctx.playerCards.get(id) ?? "Villager",
    })),
  };
}

// === APPRENTICE TANNER (3.5) — sees who the Tanner is ===
function resolveApprenticeTanner(ctx: ResolutionCtx): ActionResult {
  const tannerEntry = [...ctx.originalCards.entries()].find(([, role]) => role === "Tanner");
  if (!tannerEntry) {
    return {
      type: "view",
      viewedCards: [{ label: "No Tanner is in this game — you win only if you yourself are eliminated", role: "Tanner" }],
    };
  }
  return {
    type: "view",
    viewedCards: [{ label: `${getPlayerName(ctx, tannerEntry[0])} is the Tanner — you win if they are eliminated`, role: "Tanner" }],
  };
}

// ─── ONUA helpers ─────────────────────────────────────────────────────────────

function getTeamForRole(role: RoleType): string {
  if (WEREWOLF_ROLES.includes(role) || role === "Minion") return "Werewolf";
  if (ALIEN_TEAM_ROLES.includes(role) || role === "Leader" || role === "SyntheticAlien") return "Alien";
  if (role === "Tanner") return "Tanner";
  if (role === "Blob") return "Blob";
  return "Village";
}

// === ORACLE (11.5) ===
function resolveOracle(ctx: ResolutionCtx, action: NightAction): ActionResult {
  if (action.type === "view-player") {
    const targetId = action.targetPlayerId;
    if (isShielded(ctx, targetId)) {
      return { type: "shielded", targetName: getPlayerName(ctx, targetId) };
    }
    const role = ctx.playerCards.get(targetId) ?? "Villager";
    const team = getTeamForRole(role);
    return {
      type: "view",
      viewedCards: [{ label: `${getPlayerName(ctx, targetId)} is on the ${team} team`, role }],
    };
  }
  return { type: "no-action", reason: "No action taken." };
}

// === ALIEN GROUP (12) ===
function resolveAlienGroup(ctx: ResolutionCtx, playerId: string): ActionResult {
  const alienPlayerIds = [...ctx.originalCards.entries()]
    .filter(([, role]) => ALIEN_TEAM_ROLES.includes(role))
    .map(([id]) => id);

  const others = alienPlayerIds.filter((id) => id !== playerId);
  const myRole = ctx.originalCards.get(playerId) ?? "Alien";

  const loneAlien =
    myRole === "Alien" &&
    alienPlayerIds.filter((id) => ctx.originalCards.get(id) === "Alien").length === 1;

  if (loneAlien) {
    return {
      type: "view",
      viewedCards: [{ label: "You are the lone Alien. Center card 1", role: ctx.centerCards[0] }],
    };
  }

  if (others.length === 0) {
    return {
      type: "view",
      viewedCards: [{ label: "No other Aliens were dealt — the others are in the center", role: "Alien" }],
    };
  }

  return {
    type: "view",
    viewedCards: others.map((id) => ({
      label: `${getPlayerName(ctx, id)} is a fellow Alien`,
      role: ctx.originalCards.get(id) ?? "Alien",
    })),
  };
}

// === GROOB (12.1) ===
function resolveGroob(ctx: ResolutionCtx): ActionResult {
  const zerbEntry = [...ctx.originalCards.entries()].find(([, role]) => role === "Zerb");
  if (!zerbEntry) {
    return {
      type: "view",
      viewedCards: [{ label: "Zerb is not in this game — your partner is in the center", role: "Zerb" }],
    };
  }
  return {
    type: "view",
    viewedCards: [{ label: `${getPlayerName(ctx, zerbEntry[0])} is Zerb — your partner`, role: "Zerb" }],
  };
}

// === ZERB (12.2) ===
function resolveZerb(ctx: ResolutionCtx): ActionResult {
  const groobEntry = [...ctx.originalCards.entries()].find(([, role]) => role === "Groob");
  if (!groobEntry) {
    return {
      type: "view",
      viewedCards: [{ label: "Groob is not in this game — your partner is in the center", role: "Groob" }],
    };
  }
  return {
    type: "view",
    viewedCards: [{ label: `${getPlayerName(ctx, groobEntry[0])} is Groob — your partner`, role: "Groob" }],
  };
}

// === SYNTHETIC ALIEN (12.3) ===
function resolveSyntheticAlien(ctx: ResolutionCtx): ActionResult {
  const alienIds = [...ctx.originalCards.entries()]
    .filter(([, role]) => ALIEN_TEAM_ROLES.includes(role))
    .map(([id]) => id);

  if (alienIds.length === 0) {
    return {
      type: "view",
      viewedCards: [{ label: "No Aliens were dealt — you win only if you are eliminated", role: "Villager" }],
    };
  }

  return {
    type: "view",
    viewedCards: alienIds.map((id) => ({
      label: `${getPlayerName(ctx, id)} is an Alien (they cannot see you)`,
      role: ctx.originalCards.get(id) ?? "Alien",
    })),
  };
}

// === LEADER (13) ===
function resolveLeader(ctx: ResolutionCtx): ActionResult {
  const alienIds = [...ctx.originalCards.entries()]
    .filter(([, role]) => ALIEN_TEAM_ROLES.includes(role))
    .map(([id]) => id);

  if (alienIds.length === 0) {
    return {
      type: "view",
      viewedCards: [{ label: "No Aliens were dealt — lead the village to victory", role: "Villager" }],
    };
  }

  return {
    type: "view",
    viewedCards: alienIds.map((id) => ({
      label: `${getPlayerName(ctx, id)} is an Alien`,
      role: ctx.originalCards.get(id) ?? "Alien",
    })),
  };
}

// === COW (13.1) ===
function resolveCow(ctx: ResolutionCtx, playerId: string): ActionResult {
  const order = ctx.playerOrder;
  const idx = order.indexOf(playerId);
  const neighbors: string[] = [];
  if (order.length >= 2) {
    const left = order[(idx - 1 + order.length) % order.length]!;
    const right = order[(idx + 1) % order.length]!;
    if (left !== playerId) neighbors.push(left);
    if (right !== playerId && right !== left) neighbors.push(right);
  }

  const alienNeighbors = neighbors.filter((id) => {
    const role = ctx.originalCards.get(id);
    return role !== undefined && ALIEN_TEAM_ROLES.includes(role);
  });

  return {
    type: "view",
    viewedCards: alienNeighbors.length > 0
      ? alienNeighbors.map((id) => ({
          label: `${getPlayerName(ctx, id)} (your neighbor) is an Alien — they tapped your fist`,
          role: ctx.originalCards.get(id) ?? "Alien",
        }))
      : [{ label: "No neighboring Alien tapped your fist — your neighbors are not Aliens", role: "Villager" }],
  };
}

// === PSYCHIC (14) ===
function resolvePsychic(ctx: ResolutionCtx, action: NightAction): ActionResult {
  if (action.type === "view-center") {
    return {
      type: "view",
      viewedCards: [{ label: `Center card ${action.centerIndex + 1}`, role: ctx.centerCards[action.centerIndex] }],
    };
  }
  return { type: "no-action", reason: "No action taken." };
}

// === EXPOSER (15) ===
function resolveExposer(ctx: ResolutionCtx, action: NightAction): ActionResult {
  if (action.type === "exposer" && action.centerIndices.length > 0) {
    for (const idx of action.centerIndices) {
      ctx.revealedCenterIndices.add(idx);
    }
    return {
      type: "view",
      viewedCards: action.centerIndices.map((i) => ({
        label: `Center card ${i + 1} is now face-up for all players`,
        role: ctx.centerCards[i],
      })),
    };
  }
  return { type: "no-action", reason: "You chose not to expose any center cards." };
}

// === RASCAL (16) ===
function resolveRascal(ctx: ResolutionCtx, playerId: string): ActionResult {
  const eligible = [...ctx.players.keys()].filter(
    (id) => id !== playerId && !isShielded(ctx, id)
  );

  if (eligible.length < 2) {
    return { type: "no-action", reason: "Not enough players to confuse." };
  }

  const shuffled = [...eligible].sort(() => Math.random() - 0.5);
  const [a, b] = [shuffled[0]!, shuffled[1]!];
  const cardA = ctx.playerCards.get(a) ?? "Villager";
  const cardB = ctx.playerCards.get(b) ?? "Villager";
  ctx.playerCards.set(a, cardB);
  ctx.playerCards.set(b, cardA);
  ctx.movedPlayerIds.add(a);
  ctx.movedPlayerIds.add(b);

  return {
    type: "swap",
    yourNewRole: null,
    detail: `You secretly swapped ${getPlayerName(ctx, a)}'s and ${getPlayerName(ctx, b)}'s cards.`,
  };
}

// === BLOB (no wake order — computed passively) ===
function resolveBlob(ctx: ResolutionCtx, playerId: string): ActionResult {
  const order = ctx.playerOrder;
  const idx = order.indexOf(playerId);
  if (idx === -1 || order.length < 2) {
    return { type: "no-action", reason: "You spread silently." };
  }

  const left = order[(idx - 1 + order.length) % order.length]!;
  const right = order[(idx + 1) % order.length]!;
  const neighbors = left === right ? [left] : [left, right];

  return {
    type: "view",
    viewedCards: neighbors.map((id) => ({
      label: `${getPlayerName(ctx, id)} has been absorbed by the Blob (wins with you)`,
      role: ctx.playerCards.get(id) ?? "Villager",
    })),
  };
}

// === MORTICIAN (17) ===
function resolveMortician(ctx: ResolutionCtx, action: NightAction): ActionResult {
  if (action.type === "view-player") {
    const targetId = action.targetPlayerId;
    if (isShielded(ctx, targetId)) {
      return { type: "shielded", targetName: getPlayerName(ctx, targetId) };
    }
    const role = ctx.playerCards.get(targetId) ?? "Villager";
    return {
      type: "view",
      viewedCards: [{ label: `${getPlayerName(ctx, targetId)}'s card (your neighbor)`, role }],
    };
  }
  return { type: "no-action", reason: "No action taken." };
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
      // ── ONUA ──
      case "Oracle":
        result = resolveOracle(ctx, action);
        break;
      case "Alien":
      case "Groob":
      case "Zerb":
        if (originalRole === "Groob") result = resolveGroob(ctx);
        else if (originalRole === "Zerb") result = resolveZerb(ctx);
        else result = resolveAlienGroup(ctx, playerId);
        break;
      case "SyntheticAlien":
        result = resolveSyntheticAlien(ctx);
        break;
      case "Leader":
        result = resolveLeader(ctx);
        break;
      case "Cow":
        result = resolveCow(ctx, playerId);
        break;
      case "Psychic":
        result = resolvePsychic(ctx, action);
        break;
      case "Exposer":
        result = resolveExposer(ctx, action);
        break;
      case "Rascal":
        result = resolveRascal(ctx, playerId);
        break;
      case "Blob":
        result = resolveBlob(ctx, playerId);
        break;
      case "Mortician":
        result = resolveMortician(ctx, action);
        break;
      // ── Bonus Pack ──
      case "Squire":
        result = resolveSquire(ctx);
        break;
      case "ApprenticeTanner":
        result = resolveApprenticeTanner(ctx);
        break;
      case "AuraSeer":
        result = resolveAuraSeer(ctx);
        break;
      case "Beholder":
        result = resolveBeholder(ctx);
        break;
      case "BodySnatcher":
        result = resolveBodySnatcher(ctx, playerId, action);
        break;
      case "TheThing":
        result = resolveThing(ctx, playerId, action);
        break;
      case "Empath":
        result = resolveEmpath(ctx, playerId);
        break;
      case "Cursed":
        result = { type: "no-action", reason: "You sleep through the night. You are on the Village team unless a Werewolf votes for you." };
        break;
      case "Prince":
        result = { type: "no-action", reason: "You are the Prince. Votes against you do not count." };
        break;
      default:
        result = { type: "no-action", reason: "You slept peacefully." };
    }

    results.set(playerId, result);

    // Track players who viewed or moved a card (for AuraSeer)
    if (result.type === "view" || result.type === "swap" || result.type === "reveal") {
      ctx.viewedOrMovedIds.add(playerId);
    }
  }

  // Propagate The Thing's tap notifications to tapped players
  for (const tappedId of ctx.thingTappedPlayerIds) {
    const existing = results.get(tappedId);
    if (!existing) continue;
    if (existing.type === "no-action") {
      results.set(tappedId, { type: "no-action", reason: existing.reason + " Something tapped you in the night..." });
    } else if (existing.type === "view") {
      results.set(tappedId, {
        ...existing,
        viewedCards: [...existing.viewedCards, { label: "Something tapped you in the night — beware The Thing!", role: "Villager" as RoleType }],
      });
    }
  }

  // Commit mutations back to the room
  room.playerCards = ctx.playerCards;
  room.centerCards = ctx.centerCards;
  room.alphaCenterCard = ctx.alphaCenterCard;
  room.shieldedPlayerId = ctx.shieldedPlayerId;
  room.revealedPlayerIds = ctx.revealedPlayerIds;
  room.revealedCenterIndices = ctx.revealedCenterIndices;
  room.assignedArtifacts = ctx.assignedArtifacts;
  room.movedPlayerIds = [...ctx.movedPlayerIds];
  room.nightResults = results;
  room.phase = "night-result";

  return results;
}
