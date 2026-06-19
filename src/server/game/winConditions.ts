import type { GameRoom, ArtifactType, RoleType, WinnerResult } from "../store/types";
import { WEREWOLF_ROLES, ALIEN_TEAM_ROLES } from "./roles";

// ─── Vote tallying ────────────────────────────────────────────────────────────

function tallyVotes(votes: Map<string, string | null>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const [, target] of votes) {
    if (target !== null) {
      counts.set(target, (counts.get(target) ?? 0) + 1);
    }
  }
  return counts;
}

// ─── Effective role accounting for artifacts ─────────────────────────────────

function getEffectiveRole(
  playerId: string,
  room: GameRoom
): RoleType {
  const artifact = room.assignedArtifacts.get(playerId);
  if (artifact === "ClawOfWerewolf") return "Werewolf";
  if (artifact === "BrandOfVillager") return "Villager";
  if (artifact === "BowOfHunter") return "Hunter";
  if (artifact === "CloakOfPrince") return "Prince";
  if (artifact === "SwordOfBodyguard") return "Bodyguard";
  if (artifact === "AlienArtifact") return "Alien";
  return room.playerCards.get(playerId) ?? "Villager";
}

function isCursedAsWerewolf(playerId: string, room: GameRoom): boolean {
  if (room.originalCards.get(playerId) !== "Cursed") return false;
  // Cursed becomes a Werewolf if at least one Werewolf voted for them
  return [...room.votes.entries()].some(([voterId, targetId]) => {
    if (targetId !== playerId) return false;
    return WEREWOLF_ROLES.includes(room.playerCards.get(voterId) ?? "Villager");
  });
}

function isEffectiveWerewolf(playerId: string, room: GameRoom): boolean {
  return WEREWOLF_ROLES.includes(getEffectiveRole(playerId, room)) || isCursedAsWerewolf(playerId, room);
}

// ─── Elimination resolution ───────────────────────────────────────────────────

export function resolveEliminations(room: GameRoom): string[] {
  const counts = tallyVotes(room.votes);
  if (counts.size === 0) return [];

  const maxVotes = Math.max(...counts.values());
  if (maxVotes <= 1) return []; // One Night rule: ties at 1 = no one dies

  let maxVoted = [...counts.entries()]
    .filter(([, v]) => v === maxVotes)
    .map(([id]) => id);

  // Shield artifact + Prince: remove protected players from elimination candidates.
  // If other tied players remain, they are eliminated instead.
  // If all top-voted are protected, fall through to second-highest.
  const protectedPlayers = maxVoted.filter(
    (id) =>
      room.assignedArtifacts.get(id) === "Shield" ||
      getEffectiveRole(id, room) === "Prince"
  );
  if (protectedPlayers.length > 0) {
    const unprotected = maxVoted.filter((id) => !protectedPlayers.includes(id));
    if (unprotected.length > 0) {
      maxVoted = unprotected;
    } else {
      // All top-voted are protected; use second-highest if ≥2 votes
      const secondMax = Math.max(
        0,
        ...[...counts.entries()]
          .filter(([id]) => !protectedPlayers.includes(id))
          .map(([, v]) => v)
      );
      if (secondMax >= 2) {
        maxVoted = [...counts.entries()]
          .filter(([id, v]) => !protectedPlayers.includes(id) && v === secondMax)
          .map(([id]) => id);
      } else {
        maxVoted = [];
      }
    }
  }

  // Hunter chain: eliminated Hunter also kills their target
  const eliminated = new Set(maxVoted);
  for (const id of maxVoted) {
    const effectiveRole = getEffectiveRole(id, room);
    if (effectiveRole === "Hunter") {
      const hunterTarget = room.votes.get(id);
      if (hunterTarget && hunterTarget !== id) {
        eliminated.add(hunterTarget);
      }
    }
  }

  return [...eliminated];
}

// ─── Win condition evaluation ─────────────────────────────────────────────────

export function evaluateWinners(
  room: GameRoom,
  eliminated: string[]
): WinnerResult[] {
  const eliminatedSet = new Set(eliminated);
  const playerIds = [...room.players.keys()];

  const eliminatedWolves = eliminated.filter((id) => isEffectiveWerewolf(id, room));
  const eliminatedTanners = eliminated.filter(
    (id) => getEffectiveRole(id, room) === "Tanner"
  );

  const wolfPlayerIds = playerIds.filter((id) => isEffectiveWerewolf(id, room));
  const wolfDealt = wolfPlayerIds.length > 0 ||
    room.centerCards.some((r) => WEREWOLF_ROLES.includes(r));

  const minionIds = playerIds.filter(
    (id) => room.playerCards.get(id) === "Minion"
  );
  const squireIds = playerIds.filter(
    (id) => room.originalCards.get(id) === "Squire"
  );
  const apprenticeTannerIds = playerIds.filter(
    (id) => room.originalCards.get(id) === "ApprenticeTanner"
  );

  // ONUA helpers — BodySnatcher card holder (playerCards) is also on alien team
  const alienPlayerIds = playerIds.filter(
    (id) =>
      ALIEN_TEAM_ROLES.includes(room.originalCards.get(id) ?? "Villager") ||
      room.playerCards.get(id) === "BodySnatcher"
  );
  const alienDealt = alienPlayerIds.length > 0 ||
    room.centerCards.some((r) => ALIEN_TEAM_ROLES.includes(r));

  const results: WinnerResult[] = [];

  // ── SyntheticAlien: if eliminated, wins alone and everyone else loses ─────────
  const syntheticAlienIds = playerIds.filter(
    (id) => room.originalCards.get(id) === "SyntheticAlien"
  );
  const syntheticAlienEliminated = syntheticAlienIds.some((id) => eliminatedSet.has(id));
  if (syntheticAlienEliminated) {
    results.push({
      team: "independent",
      playerIds: syntheticAlienIds.filter((id) => eliminatedSet.has(id)),
      message: "The Synthetic Alien was eliminated — they win and all other players lose!",
    });
    return results;
  }

  // ── Tanner ────────────────────────────────────────────────────────────────────
  if (eliminatedTanners.length > 0) {
    results.push({
      team: "tanner",
      playerIds: eliminatedTanners,
      message: `${eliminatedTanners.map((id) => room.players.get(id)?.name).join(", ")} got their wish — Tanner wins!`,
    });
  }

  // ── Apprentice Tanner: wins if Tanner is eliminated; if no Tanner, wins only if self eliminated ──
  const tannerInGame = playerIds.some((id) => room.originalCards.get(id) === "Tanner");
  const apprenticeTannerWinners = apprenticeTannerIds.filter((id) => {
    if (tannerInGame) {
      return eliminatedTanners.length > 0;
    } else {
      return eliminatedSet.has(id);
    }
  });
  if (apprenticeTannerWinners.length > 0) {
    results.push({
      team: "tanner",
      playerIds: apprenticeTannerWinners,
      message: tannerInGame
        ? `${apprenticeTannerWinners.map((id) => room.players.get(id)?.name).join(", ")} (Apprentice Tanner) wins — the Tanner was eliminated!`
        : `${apprenticeTannerWinners.map((id) => room.players.get(id)?.name).join(", ")} (Apprentice Tanner) wins — they were eliminated (no Tanner in game)!`,
    });
  }

  // ── Mortician: wins if a neighbor was eliminated and they survived ─────────────
  const morticianIds = playerIds.filter(
    (id) => room.originalCards.get(id) === "Mortician"
  );
  for (const morticianId of morticianIds) {
    if (eliminatedSet.has(morticianId)) continue;
    const idx = playerIds.indexOf(morticianId);
    const left = playerIds[(idx - 1 + playerIds.length) % playerIds.length]!;
    const right = playerIds[(idx + 1) % playerIds.length]!;
    const neighbors = left === right ? [left] : [left, right];
    const neighborDied = neighbors.some(
      (id) => id !== morticianId && eliminatedSet.has(id)
    );
    if (neighborDied) {
      results.push({
        team: "independent",
        playerIds: [morticianId],
        message: `${room.players.get(morticianId)?.name ?? "Mortician"}'s neighbor was eliminated — Mortician wins!`,
      });
    }
  }

  // ── Blob: wins if Blob and both neighbors all survive ─────────────────────────
  const blobIds = playerIds.filter(
    (id) => room.originalCards.get(id) === "Blob"
  );
  for (const blobId of blobIds) {
    const idx = playerIds.indexOf(blobId);
    const left = playerIds[(idx - 1 + playerIds.length) % playerIds.length]!;
    const right = playerIds[(idx + 1) % playerIds.length]!;
    const blobTeam = Array.from(new Set([blobId, left, right]));
    if (blobTeam.every((id) => !eliminatedSet.has(id))) {
      results.push({
        team: "blob",
        playerIds: blobTeam,
        message: "The Blob survived with its absorbed neighbors — Blob wins!",
      });
    }
  }

  // ── Groob wins if Zerb is eliminated and Groob survives ──────────────────────
  const groobId = playerIds.find((id) => room.originalCards.get(id) === "Groob");
  const zerbId = playerIds.find((id) => room.originalCards.get(id) === "Zerb");
  if (groobId && zerbId) {
    if (eliminatedSet.has(zerbId) && !eliminatedSet.has(groobId)) {
      results.push({
        team: "alien",
        playerIds: [groobId],
        message: "Zerb was eliminated and Groob survived — Groob wins!",
      });
    }
    if (eliminatedSet.has(groobId) && !eliminatedSet.has(zerbId)) {
      results.push({
        team: "alien",
        playerIds: [zerbId],
        message: "Groob was eliminated and Zerb survived — Zerb wins!",
      });
    }
  }

  // ── Alien team (plain Alien only): wins if no Alien is eliminated ─────────────
  const plainAlienIds = playerIds.filter(
    (id) => room.originalCards.get(id) === "Alien"
  );
  const alienTeamAlive = alienDealt && alienPlayerIds.every((id) => !eliminatedSet.has(id));
  if (plainAlienIds.length > 0 && alienTeamAlive) {
    results.push({
      team: "alien",
      playerIds: alienPlayerIds,
      message: "No Aliens were eliminated — Alien team wins!",
    });
  }

  // ── Squire no-wolf-player win: if no players are Werewolves, Squire wins if any other player dies ──
  if (wolfPlayerIds.length === 0 && squireIds.length > 0 && eliminated.length > 0) {
    const nonSquireDied = eliminated.some((id) => !squireIds.includes(id));
    if (nonSquireDied) {
      results.push({
        team: "werewolf",
        playerIds: squireIds,
        message: "No Werewolves were in play — the Squire wins because another player was eliminated!",
      });
    }
  }

  // ── Village + Werewolf conditions ─────────────────────────────────────────────
  const anyWolfEliminated = eliminatedWolves.length > 0;
  const anyAlienEliminated = alienPlayerIds.some((id) => eliminatedSet.has(id));
  const villageWins = anyWolfEliminated || anyAlienEliminated;

  if (villageWins) {
    const villageTeam = playerIds.filter(
      (id) =>
        !isEffectiveWerewolf(id, room) &&
        room.playerCards.get(id) !== "Minion" &&
        room.originalCards.get(id) !== "Squire" &&
        getEffectiveRole(id, room) !== "Tanner" &&
        room.originalCards.get(id) !== "ApprenticeTanner" &&
        !ALIEN_TEAM_ROLES.includes(room.originalCards.get(id) ?? "Villager") &&
        room.playerCards.get(id) !== "BodySnatcher"
    );
    results.push({
      team: "village",
      playerIds: villageTeam,
      message: anyWolfEliminated
        ? "A werewolf was found — Village wins!"
        : "An Alien was eliminated — Village wins!",
    });
  } else if (eliminated.length > 0) {
    // Someone died but no wolf/alien eliminated
    const tannerDied = eliminatedTanners.length > 0;
    const allWolvesInCenter =
      wolfPlayerIds.length === 0 &&
      room.centerCards.some((r) => WEREWOLF_ROLES.includes(r));

    if (tannerDied && allWolvesInCenter) {
      results.push({
        team: "werewolf",
        playerIds: [],
        message: "The Tanner died but all werewolves were in the center — Village loses anyway!",
      });
    } else if (!tannerDied || wolfPlayerIds.length > 0 || results.length === 0) {
      if (!wolfDealt && minionIds.length > 0) {
        const nonMinionDied = eliminated.some((id) => !minionIds.includes(id));
        if (nonMinionDied) {
          results.push({
            team: "werewolf",
            playerIds: [...wolfPlayerIds, ...minionIds, ...squireIds],
            message: "No werewolves were dealt and a villager died — Werewolf team wins!",
          });
        } else {
          const villageTeam = playerIds.filter(
            (id) =>
              !isEffectiveWerewolf(id, room) &&
              room.playerCards.get(id) !== "Minion" &&
              room.originalCards.get(id) !== "Squire" &&
              getEffectiveRole(id, room) !== "Tanner" &&
              room.originalCards.get(id) !== "ApprenticeTanner" &&
              !ALIEN_TEAM_ROLES.includes(room.originalCards.get(id) ?? "Villager") &&
              room.playerCards.get(id) !== "BodySnatcher"
          );
          results.push({
            team: "village",
            playerIds: villageTeam,
            message: "The Minion was found — Village wins!",
          });
        }
      } else if (wolfPlayerIds.length > 0 || minionIds.length > 0) {
        results.push({
          team: "werewolf",
          playerIds: [...wolfPlayerIds, ...minionIds, ...squireIds],
          message: "No werewolves were eliminated — Werewolf team wins!",
        });
      } else if (!alienDealt && results.length === 0) {
        // Pure village game, non-tanner died — village wins
        const villageTeam = playerIds.filter(
          (id) =>
            !isEffectiveWerewolf(id, room) &&
            room.playerCards.get(id) !== "Minion" &&
            room.originalCards.get(id) !== "Squire" &&
            getEffectiveRole(id, room) !== "Tanner" &&
            room.originalCards.get(id) !== "ApprenticeTanner" &&
            room.playerCards.get(id) !== "BodySnatcher"
        );
        results.push({
          team: "village",
          playerIds: villageTeam,
          message: "Someone was eliminated — Village wins!",
        });
      }
    }
  } else {
    // No eliminations
    if (wolfPlayerIds.length > 0) {
      results.push({
        team: "werewolf",
        playerIds: [...wolfPlayerIds, ...minionIds, ...squireIds],
        message: "No one died — Werewolf team wins!",
      });
    } else if (!alienDealt) {
      const villageTeam = playerIds.filter(
        (id) =>
          !isEffectiveWerewolf(id, room) &&
          room.playerCards.get(id) !== "Minion" &&
          room.originalCards.get(id) !== "Squire" &&
          getEffectiveRole(id, room) !== "Tanner" &&
          room.originalCards.get(id) !== "ApprenticeTanner" &&
          room.playerCards.get(id) !== "BodySnatcher"
      );
      results.push({
        team: "village",
        playerIds: villageTeam,
        message: "No one died and there were no werewolves — Village wins!",
      });
    }
  }

  return results;
}
