import type {
  ArtifactType,
  Card,
  Elimination,
  GameResult,
  PlayerOutcome,
  RoleType,
  TeamType,
} from "../store/types";
import { neighborsOf } from "./actions";
import { ownerOf } from "./places";
import { ARTIFACT_DEFINITIONS, getRoleDefinition, isAlien, isWerewolf } from "./roles";

export interface VoteInput {
  /** Player ids in seating order. */
  seats: string[];
  /** By place. */
  playerCards: Map<string, Card>;
  artifacts: Map<string, ArtifactType>;
  votes: Map<string, string | null>;
}

/** Which of two cards decides who you are: the more dangerous one. Equals go to the first. */
const DANGER: ((role: RoleType) => boolean)[] = [
  isWerewolf,
  isAlien,
  (r) => r === "SyntheticAlien",
  (r) => r === "Tanner",
  (r) => getRoleDefinition(r).team !== "village",
  // Every alien voting for the Leader ends the game, so that can't go unnoticed
  (r) => r === "Leader",
  () => true,
];

/**
 * What a player's cards make of them, main role first. A dangerous card is all
 * you are, but the powers of two village cards both work.
 */
export function rolesOf(cards: RoleType[]): RoleType[] {
  const main = DANGER.map((test) => cards.find(test)).find((r) => r)!;
  if (getRoleDefinition(main).team !== "village") return [main];
  const at = cards.indexOf(main);
  return [main, ...cards.filter((_, i) => i !== at)];
}

/** Everybody's roles once the votes are in. A werewolf's vote turns the Cursed into one of them. */
export function finalRoles({ seats, playerCards, artifacts, votes }: VoteInput): Map<string, RoleType[]> {
  const roles = new Map(
    seats.map((id) => {
      const artifact = artifacts.get(id);
      const becomes = artifact && ARTIFACT_DEFINITIONS[artifact].becomes;
      const cards = [...playerCards].filter(([place]) => ownerOf(place) === id).map(([, c]) => c.as ?? c.role);
      return [id, becomes ? [becomes] : rolesOf(cards)];
    })
  );
  const bitten = seats.filter(
    (id) =>
      roles.get(id)!.includes("Cursed") &&
      seats.some((voter) => isWerewolf(roles.get(voter)![0]!) && votes.get(voter) === id)
  );
  for (const id of bitten) roles.set(id, ["Werewolf"]);
  return roles;
}

/** Wolves, aliens and villagers all in play at once: the two biggest vote-getters die. */
function isThreeWay(roles: RoleType[]) {
  return (
    roles.some(isWerewolf) &&
    roles.some(isAlien) &&
    roles.some((r) => getRoleDefinition(r).team === "village")
  );
}

export function countVotes(input: VoteInput, roles = finalRoles(input)): Elimination[] {
  const { seats, artifacts, votes } = input;

  const guarded = new Set<string>();
  for (const id of seats) {
    if (artifacts.get(id) === "Shield") guarded.add(id);
    const vote = votes.get(id);
    if (roles.get(id)!.includes("Bodyguard") && vote) guarded.add(vote);
  }

  const tally = new Map<string, number>();
  for (const target of votes.values()) {
    if (!target || guarded.has(target) || roles.get(target)!.includes("Prince")) continue;
    tally.set(target, (tally.get(target) ?? 0) + 1);
  }

  const counts = [...new Set(tally.values())].sort((a, b) => b - a);
  const withVotes = (n: number) => seats.filter((id) => tally.get(id) === n);
  let doomed: string[] = [];
  if (counts[0] !== undefined && counts[0] >= 2) {
    doomed = withVotes(counts[0]);
    if (doomed.length === 1 && counts[1] !== undefined && isThreeWay([...roles.values()].flat())) {
      doomed.push(...withVotes(counts[1]));
    }
  }

  const dead: Elimination[] = doomed.map((playerId) => ({ playerId, cause: "vote" }));
  // A dying Hunter takes their pick along, who may be a Hunter too
  for (const { playerId } of dead) {
    if (!roles.get(playerId)!.includes("Hunter")) continue;
    const shot = votes.get(playerId);
    if (shot && !guarded.has(shot) && !dead.some((d) => d.playerId === shot)) {
      dead.push({ playerId: shot, cause: "hunter" });
    }
  }
  return dead;
}

export function judge(
  input: VoteInput,
  eliminated: Elimination[],
  roles = finalRoles(input)
): GameResult {
  const { seats, artifacts, votes } = input;
  const dead = new Set(eliminated.map((e) => e.playerId));
  const has = (test: (r: RoleType) => boolean) => seats.filter((id) => roles.get(id)!.some(test));
  const died = (ids: string[]) => ids.some((id) => dead.has(id));
  const is = (role: RoleType) => (r: RoleType) => r === role;

  const wolves = has(isWerewolf);
  const aliens = has(isAlien);
  const groobs = has(is("Groob"));
  const zerbs = has(is("Zerb"));
  const tanners = has(is("Tanner"));
  const leaders = has(is("Leader"));

  const feud = groobs.length > 0 && zerbs.length > 0;
  const threeWay = isThreeWay([...roles.values()].flat());
  const wolfDied = died(wolves);
  const alienDied = died(aliens);
  const tannerDied = died(tanners);
  const syntheticDied = died(has(is("SyntheticAlien")));
  const allPointAtLeader =
    aliens.length > 0 &&
    leaders.some((leader) => aliens.every((id) => votes.get(id) === leader));

  // ── The three big teams ──────────────────────────────────────────────────────

  let village: [boolean, string];
  if (syntheticDied) village = [false, "The Synthetic Alien died"];
  else if (allPointAtLeader) village = [false, "Every alien voted for the Leader"];
  else if (threeWay) {
    village =
      wolfDied && alienDied
        ? [true, "A werewolf and an alien both died"]
        : [false, "It takes a dead werewolf and a dead alien"];
  } else if (wolves.length + aliens.length > 0) {
    if (wolfDied) village = [true, "A werewolf died"];
    else if (alienDied) village = [true, "An alien died"];
    else village = [false, wolves.length ? "No werewolf died" : "No alien died"];
  } else {
    village = dead.size
      ? [false, "There was nobody to hunt, but somebody died"]
      : [true, "There was nobody to hunt, and nobody died"];
  }

  let pack: [boolean, string];
  if (wolves.length === 0) pack = [false, "Nobody was a werewolf"];
  else if (wolfDied) pack = [false, "A werewolf died"];
  else if (tannerDied) pack = [false, "The Tanner died"];
  else if (threeWay && !alienDied) pack = [false, "No alien died"];
  else pack = [true, threeWay ? "An alien died and every werewolf survived" : "Every werewolf survived"];

  let ufo: [boolean, string];
  if (aliens.length === 0) ufo = [false, "Nobody was an alien"];
  else if (syntheticDied) ufo = [false, "The Synthetic Alien died"];
  else if (allPointAtLeader) ufo = [true, "Every alien voted for the Leader"];
  else if (alienDied) ufo = [false, "An alien died"];
  else if (tannerDied) ufo = [false, "The Tanner died"];
  else if (threeWay && !wolfDied) ufo = [false, "No werewolf died"];
  else ufo = [true, threeWay ? "A werewolf died and every alien survived" : "Every alien survived"];

  // ── Each player ──────────────────────────────────────────────────────────────

  const verdict = (id: string): { team: TeamType; won: boolean; reason: string } => {
    const role = roles.get(id)![0]!;
    const team = getRoleDefinition(role).team;
    const own = (won: boolean, yes: string, no: string, t: TeamType = team) => ({
      team: t,
      won,
      reason: won ? yes : no,
    });
    const alive = !dead.has(id);

    switch (role) {
      case "Minion":
      case "Squire":
        if (wolves.length === 0) {
          return own(
            [...dead].some((d) => d !== id),
            "Nobody was a werewolf, and somebody else died",
            "Nobody was a werewolf, and nobody else died"
          );
        }
        break;
      case "Tanner":
        return own(!alive, "Got what they wanted: they died", "Still alive");
      case "ApprenticeTanner":
        return tanners.length
          ? own(tannerDied, "The Tanner died", "The Tanner is still alive")
          : own(!alive, "Took over from the Tanner, and died", "Still alive");
      case "SyntheticAlien":
        return own(!alive, "Got what they wanted: they died", "Still alive");
      case "Mortician":
        return own(died(neighborsOf(id, seats)), "A neighbour died", "Neither neighbour died");
      case "Blob":
        return own(
          !died([id, ...neighborsOf(id, seats)]),
          "Every part of the Blob survived",
          "Part of the Blob died"
        );
      case "Groob":
      case "Zerb": {
        if (!feud) break;
        const rival = role === "Groob" ? "Zerb" : "Groob";
        const won = alive && died(role === "Groob" ? zerbs : groobs);
        // Every alien pointing at the Leader wins it for all of them
        if (allPointAtLeader) return own(true, ufo[1], "");
        return own(won, `${rival} died`, alive ? `${rival} is still alive` : "Died", "independent");
      }
      case "Leader":
        if (feud) {
          return own(
            !allPointAtLeader && !died([...groobs, ...zerbs]),
            "Groob and Zerb both survived",
            allPointAtLeader ? village[1] : "Groob or Zerb died",
            "independent"
          );
        }
        break;
    }

    const [won, reason] = team === "werewolf" ? pack : team === "alien" ? ufo : village;
    return { team, won, reason };
  };

  const base = new Map(seats.map((id) => [id, verdict(id)]));
  const outcomes: PlayerOutcome[] = seats.map((id) => {
    const v = base.get(id)!;
    if (artifacts.get(id) === "DaggerOfTraitor") {
      const betrayed = seats.some((o) => o !== id && base.get(o)!.team === v.team && dead.has(o));
      return {
        playerId: id,
        role: roles.get(id)![0]!,
        team: v.team,
        won: betrayed,
        reason: betrayed ? "Betrayed their team: a teammate died" : "No teammate died to betray",
      };
    }
    return { playerId: id, role: roles.get(id)![0]!, ...v };
  });

  // ── The headline ─────────────────────────────────────────────────────────────

  const winners = outcomes.filter((o) => o.won);
  const names: string[] = [];
  const reasons: string[] = [];
  const add = (name: string, reason: string) => {
    names.push(name);
    if (!reasons.includes(reason)) reasons.push(reason);
  };
  const onTeam = (team: TeamType) => winners.some((o) => o.team === team);
  if (village[0] && onTeam("village")) add("Village", village[1]);
  if (pack[0] && onTeam("werewolf")) add("Werewolves", pack[1]);
  if (ufo[0] && onTeam("alien")) add("Aliens", ufo[1]);
  for (const o of winners) {
    const big = o.team === "village" ? village[0] : o.team === "werewolf" ? pack[0] : o.team === "alien" && ufo[0];
    if (big) continue;
    const name = getRoleDefinition(o.role).name;
    if (!names.includes(name)) add(name, o.reason);
  }

  const joined =
    names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  const plural = names.length > 1 || names[0] === "Werewolves" || names[0] === "Aliens";
  const losing = [village, pack, ufo].find(([won]) => !won)!;

  return {
    headline: names.length ? `${joined} win${plural ? "" : "s"}` : "Nobody wins",
    detail: names.length ? `${reasons.join(". ")}.` : `${losing[1]}.`,
    winningTeams: [...new Set(winners.map((o) => o.team))],
    outcomes,
  };
}
