import type { GameRoom, ArtifactType, RoleType, WinnerResult } from "../store/types";
import { WEREWOLF_ROLES } from "./roles";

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
  return room.playerCards.get(playerId) ?? "Villager";
}

function isEffectiveWerewolf(playerId: string, room: GameRoom): boolean {
  return WEREWOLF_ROLES.includes(getEffectiveRole(playerId, room));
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

  // Shield artifact: remove Shield holders from elimination candidates.
  // If other tied players remain, they are eliminated instead.
  // If all top-voted have Shield, fall through to second-highest.
  const shieldHolders = maxVoted.filter(
    (id) => room.assignedArtifacts.get(id) === "Shield"
  );
  if (shieldHolders.length > 0) {
    const withoutShielded = maxVoted.filter((id) => !shieldHolders.includes(id));
    if (withoutShielded.length > 0) {
      maxVoted = withoutShielded;
    } else {
      // All top-voted are shielded; use second-highest if ≥2 votes
      const secondMax = Math.max(
        0,
        ...[...counts.entries()]
          .filter(([id]) => !shieldHolders.includes(id))
          .map(([, v]) => v)
      );
      if (secondMax >= 2) {
        maxVoted = [...counts.entries()]
          .filter(([id, v]) => !shieldHolders.includes(id) && v === secondMax)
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

  const results: WinnerResult[] = [];

  // 1. Tanner win
  if (eliminatedTanners.length > 0) {
    results.push({
      team: "tanner",
      playerIds: eliminatedTanners,
      message: `${eliminatedTanners.map((id) => room.players.get(id)?.name).join(", ")} got their wish — Tanner wins!`,
    });
  }

  // Check if any actual wolf player (not just cards in center) was eliminated
  const anyWolfEliminated = eliminatedWolves.length > 0;

  if (anyWolfEliminated) {
    // 2. Village wins (wolf eliminated)
    const villageTeam = playerIds.filter(
      (id) =>
        !isEffectiveWerewolf(id, room) &&
        getEffectiveRole(id, room) !== "Tanner"
    );
    results.push({
      team: "village",
      playerIds: villageTeam,
      message: "A werewolf was found — Village wins!",
    });
  } else if (eliminated.length > 0) {
    // 3. No wolf eliminated but someone died
    // Check special Tanner case: Tanner died + all wolves in center → village loses
    const tannerDied = eliminatedTanners.length > 0;
    const allWolvesInCenter =
      wolfPlayerIds.length === 0 &&
      room.centerCards.some((r) => WEREWOLF_ROLES.includes(r));

    if (tannerDied && allWolvesInCenter) {
      // Village loses (tanner was the only one standing)
      const wolfTeam: string[] = []; // no wolf players
      results.push({
        team: "werewolf",
        playerIds: wolfTeam,
        message: "The Tanner died but all werewolves were in the center — Village loses anyway!",
      });
    } else if (!tannerDied || wolfPlayerIds.length > 0 || results.length === 0) {
      // Minion edge case: no wolves dealt, minion alive, non-minion died
      if (!wolfDealt && minionIds.length > 0) {
        const nonMinionDied = eliminated.some(
          (id) => !minionIds.includes(id)
        );
        if (nonMinionDied) {
          results.push({
            team: "werewolf",
            playerIds: [...wolfPlayerIds, ...minionIds],
            message: "No werewolves were dealt and a villager died — Werewolf team wins!",
          });
        } else {
          // Minion died — village wins
          const villageTeam = playerIds.filter(
            (id) => !isEffectiveWerewolf(id, room) && getEffectiveRole(id, room) !== "Tanner"
          );
          results.push({
            team: "village",
            playerIds: villageTeam,
            message: "The Minion was found — Village wins!",
          });
        }
      } else {
        // Normal: werewolf team wins
        results.push({
          team: "werewolf",
          playerIds: [...wolfPlayerIds, ...minionIds],
          message: "No werewolves were eliminated — Werewolf team wins!",
        });
      }
    }
  } else {
    // 4. No eliminations
    if (wolfPlayerIds.length > 0) {
      results.push({
        team: "werewolf",
        playerIds: [...wolfPlayerIds, ...minionIds],
        message: "No one died — Werewolf team wins!",
      });
    } else {
      const villageTeam = playerIds.filter(
        (id) => getEffectiveRole(id, room) !== "Tanner"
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
