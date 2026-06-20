import { useEffect, useRef, useState } from "react";
import type {
  SerializableGameRoom,
  SerializablePlayer,
  RoleType,
  NightAction,
  ArtifactType,
} from "~/server/store/types";
import { ROLE_DEFINITIONS, ALL_ARTIFACTS, ARTIFACT_DEFINITIONS } from "~/server/game/roles";
import { TEAM_CARD_THEMES } from "./NightTable";
import NightTable from "./NightTable";
import RoleRevealOverlay from "./RoleRevealOverlay";

// Doppelganger sub-actions that require further interaction
const DOPPLE_SUB_ROLES: RoleType[] = [
  "Seer", "ApprenticeSeer", "ParanormalInvestigator", "Robber", "Troublemaker",
  "Drunk", "Revealer", "Curator", "AlphaWolf", "MysticWolf", "Sentinel", "VillageIdiot",
];

const TEAM_LABEL: Record<string, string> = {
  village: "Village", werewolf: "Werewolf", tanner: "Tanner",
  alien: "Alien", blob: "Blob", independent: "Independent", none: "—",
};

interface Props {
  roomState:              SerializableGameRoom;
  myPlayerId:             string;
  myRole:                 RoleType | null;
  submissionsCount:       { submitted: number; total: number } | null;
  doppelgangerViewedRole: RoleType | null;
  witchCenterCard:        RoleType | null;
  onNightAction:          (action: NightAction) => void;
  onDoppelgangerSubAction: (action: NightAction) => void;
  onWitchPeek:            (centerIndex: 0 | 1 | 2) => void;
}

export default function NightPhase({
  roomState,
  myPlayerId,
  myRole,
  submissionsCount,
  doppelgangerViewedRole,
  witchCenterCard,
  onNightAction,
  onDoppelgangerSubAction,
  onWitchPeek,
}: Props) {
  const players = roomState.players;
  const shielded = roomState.shieldedPlayerId ?? null;
  const def = myRole ? ROLE_DEFINITIONS.find((d) => d.type === myRole) : null;
  const roleName = def?.name ?? myRole ?? "Unknown";

  // ── Role reveal overlays ─────────────────────────────────────────────────
  const [showInitialReveal, setShowInitialReveal] = useState(!!myRole);
  const prevDoppleRole = useRef<RoleType | null>(null);
  const [showDoppleReveal, setShowDoppleReveal] = useState(false);

  useEffect(() => {
    if (
      doppelgangerViewedRole !== null &&
      doppelgangerViewedRole !== prevDoppleRole.current
    ) {
      prevDoppleRole.current = doppelgangerViewedRole;
      setShowDoppleReveal(true);
    }
  }, [doppelgangerViewedRole]);

  // ── Selection state ───────────────────────────────────────────────────────
  const [selectedPlayers, setSelectedPlayers] = useState<Set<string>>(new Set());
  const [selectedCenter,  setSelectedCenter]  = useState<Set<0 | 1 | 2>>(new Set());

  // Per-role extras
  const [seerMode,         setSeerMode]         = useState<"player" | "center">("player");
  const [direction,        setDirection]        = useState<"left" | "right" | "skip" | null>(null);
  const [curatorArtifact,  setCuratorArtifact]  = useState<ArtifactType | null>(null);
  const [witchPeekedCenterIdx, setWitchPeekedCenterIdx] = useState<0 | 1 | 2 | null>(null);

  const [submitted, setSubmitted] = useState(false);

  // Reset selections when doppelganger moves to sub-action phase
  useEffect(() => {
    if (doppelgangerViewedRole !== null) {
      setSelectedPlayers(new Set());
      setSelectedCenter(new Set());
      setDirection(null);
    }
  }, [doppelgangerViewedRole]);

  // Auto-submit for no-action roles
  useEffect(() => {
    if (!myRole || submitted) return;
    const noActionRoles: RoleType[] = [
      "Villager", "Tanner", "Hunter", "Bodyguard", "Insomniac", "Minion", "Mason",
      "Werewolf", "DreamWolf", "Alien", "Groob", "Zerb", "SyntheticAlien", "Leader",
      "Cow", "Rascal", "Blob", "Squire", "ApprenticeTanner", "AuraSeer", "Beholder",
      "Empath", "Cursed", "Prince",
    ];
    if (noActionRoles.includes(myRole)) {
      setSubmitted(true);
      onNightAction({ type: "no-action" });
    }
    if (
      myRole === "Doppelganger" &&
      doppelgangerViewedRole !== null &&
      !DOPPLE_SUB_ROLES.includes(doppelgangerViewedRole)
    ) {
      setSubmitted(true);
      onDoppelgangerSubAction({ type: "no-action" });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myRole, doppelgangerViewedRole]);

  // Active role for selection config
  const isDoppelSubPhase =
    myRole === "Doppelganger" && doppelgangerViewedRole !== null;
  const activeRole: RoleType | null = isDoppelSubPhase ? doppelgangerViewedRole : myRole;

  // ── Which cards are selectable ────────────────────────────────────────────
  const others         = players.filter((p) => p.id !== myPlayerId);
  const unshieldedOthers = others.filter((p) => p.id !== shielded);
  const allOtherIds    = new Set(others.map((p) => p.id));
  const unshieldedIds  = new Set(unshieldedOthers.map((p) => p.id));
  const allCenter: Set<0 | 1 | 2> = new Set([0, 1, 2]);
  const noSet      = new Set<string>();
  const noCenterSet = new Set<0 | 1 | 2>();

  function getSelectablePlayers(): Set<string> {
    if (!activeRole || submitted) return noSet;
    switch (activeRole) {
      case "Seer": return seerMode === "player" ? unshieldedIds : noSet;
      case "Oracle": case "Revealer": case "AlphaWolf": case "BodySnatcher":
      case "MysticWolf": case "Robber": return unshieldedIds;
      case "Doppelganger": return unshieldedIds;
      case "Troublemaker": case "ParanormalInvestigator": return unshieldedIds;
      case "Sentinel": return allOtherIds;
      case "Curator":  return allOtherIds;
      case "Witch": {
        if (witchCenterCard === null) return noSet;
        return new Set(players.map((p) => p.id));
      }
      case "Mortician": {
        const idx = players.findIndex((p) => p.id === myPlayerId);
        const n = players.length;
        const left  = players[(idx - 1 + n) % n];
        const right = players[(idx + 1) % n];
        return [left, right]
          .filter((p) => p.id !== myPlayerId && p.id !== shielded)
          .reduce((s, p) => (s.add(p.id), s), new Set<string>());
      }
      default: return noSet;
    }
  }

  function getSelectableCenter(): Set<0 | 1 | 2> {
    if (!activeRole || submitted) return noCenterSet;
    switch (activeRole) {
      case "Seer":          return seerMode === "center" ? allCenter : noCenterSet;
      case "ApprenticeSeer": case "Drunk": case "Psychic": return allCenter;
      case "Exposer":       return allCenter;
      case "Witch":         return witchCenterCard === null ? allCenter : noCenterSet;
      default:              return noCenterSet;
    }
  }

  const selectablePlayers = getSelectablePlayers();
  const selectableCenter  = getSelectableCenter();

  // ── Selection handlers ────────────────────────────────────────────────────
  function handleClickPlayer(id: string) {
    if (!activeRole) return;
    const isMulti = ["Troublemaker", "ParanormalInvestigator"].includes(activeRole);
    const max     = activeRole === "Troublemaker" ? 2 : activeRole === "ParanormalInvestigator" ? 2 : 1;
    setSelectedPlayers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (!isMulti || next.size < max) {
        if (!isMulti) next.clear();
        next.add(id);
      }
      return next;
    });
  }

  function handleClickCenter(idx: 0 | 1 | 2) {
    if (!activeRole) return;
    const isMulti = ["Seer", "Exposer"].includes(activeRole);
    const max     = activeRole === "Seer" && seerMode === "center" ? 2 : 1;
    if (activeRole === "Witch" && witchCenterCard === null) {
      setSelectedCenter(new Set([idx]));
      return;
    }
    setSelectedCenter((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else if (!isMulti || next.size < max) {
        if (!isMulti) next.clear();
        next.add(idx);
      }
      return next;
    });
  }

  // ── Action building ───────────────────────────────────────────────────────
  function buildAction(): NightAction | null {
    const p1 = [...selectedPlayers][0];
    const p2 = [...selectedPlayers][1];
    const c1 = [...selectedCenter][0];
    const c2 = [...selectedCenter][1];
    if (!activeRole) return null;
    switch (activeRole) {
      case "Seer":
        if (seerMode === "player" && p1) return { type: "view-player", targetPlayerId: p1 };
        if (seerMode === "center" && c1 !== undefined && c2 !== undefined)
          return { type: "view-two-center", indices: [c1, c2] };
        return null;
      case "Oracle": case "MysticWolf": case "Doppelganger": case "Mortician":
        return p1 ? { type: "view-player", targetPlayerId: p1 } : null;
      case "Robber":        return p1 ? { type: "rob",           targetPlayerId: p1 } : null;
      case "Troublemaker":  return p1 && p2 ? { type: "swap-players", playerA: p1, playerB: p2 } : null;
      case "ApprenticeSeer": case "Psychic":
        return c1 !== undefined ? { type: "view-center", centerIndex: c1 } : null;
      case "Drunk":         return c1 !== undefined ? { type: "drunk", centerIndex: c1 } : null;
      case "Sentinel":      return { type: "sentinel",    targetPlayerId: p1 ?? null };
      case "Revealer":      return p1 ? { type: "revealer",    targetPlayerId: p1 } : null;
      case "AlphaWolf":     return p1 ? { type: "alpha-wolf",  targetPlayerId: p1 } : null;
      case "BodySnatcher":  return p1 ? { type: "body-snatcher", targetPlayerId: p1 } : null;
      case "ParanormalInvestigator":
        if (!p1) return null;
        return { type: "pi", targetPlayerIds: p2 ? [p1, p2] : [p1] };
      case "Exposer":
        return { type: "exposer", centerIndices: [...selectedCenter] as (0 | 1 | 2)[] };
      case "VillageIdiot":
        return direction ? { type: "village-idiot", direction } : null;
      case "Curator":
        return p1 && curatorArtifact
          ? { type: "curator", targetPlayerId: p1, artifact: curatorArtifact }
          : null;
      case "Witch":
        if (witchCenterCard !== null && witchPeekedCenterIdx !== null && p1)
          return { type: "witch", centerIndex: witchPeekedCenterIdx, giveToPlayerId: p1 };
        return null;
      default: return null;
    }
  }

  function canConfirm(): boolean {
    if (!activeRole) return false;
    const c1 = [...selectedCenter][0];
    switch (activeRole) {
      case "Seer":
        return (seerMode === "player" && selectedPlayers.size === 1) ||
               (seerMode === "center" && selectedCenter.size === 2);
      case "Troublemaker":          return selectedPlayers.size === 2;
      case "ParanormalInvestigator": return selectedPlayers.size >= 1;
      case "Exposer":   return true;
      case "Sentinel":  return true;
      case "Witch":
        if (witchCenterCard === null) return selectedCenter.size === 1;
        return selectedPlayers.size === 1;
      case "VillageIdiot": return direction !== null;
      case "Curator":   return selectedPlayers.size === 1 && curatorArtifact !== null;
      case "Revealer": case "AlphaWolf": case "BodySnatcher": case "MysticWolf":
      case "Oracle": case "Mortician": case "Doppelganger": return selectedPlayers.size === 1;
      case "Robber":    return selectedPlayers.size === 1;
      case "ApprenticeSeer": case "Psychic": case "Drunk": return c1 !== undefined;
      default: return false;
    }
  }

  function handleConfirm() {
    if (activeRole === "Witch" && witchCenterCard === null) {
      const idx = [...selectedCenter][0];
      if (idx === undefined) return;
      setWitchPeekedCenterIdx(idx);
      setSelectedCenter(new Set());
      onWitchPeek(idx);
      return;
    }
    const action = buildAction();
    if (!action) return;
    if (myRole === "Doppelganger" && doppelgangerViewedRole === null) {
      onNightAction(action);
    } else if (isDoppelSubPhase) {
      setSubmitted(true);
      onDoppelgangerSubAction(action);
    } else {
      setSubmitted(true);
      onNightAction(action);
    }
  }

  function confirmLabel(): string {
    if (!activeRole) return "Confirm";
    if (activeRole === "Witch" && witchCenterCard === null) return "Peek at Card";
    if (activeRole === "Witch")    return "Give Card";
    if (activeRole === "Robber")   return "Rob";
    if (activeRole === "Drunk")    return "Take Card";
    if (activeRole === "Revealer") return "Reveal";
    if (activeRole === "AlphaWolf") return "Move to Center";
    if (activeRole === "BodySnatcher") return "Snatch";
    if (activeRole === "Exposer") {
      return selectedCenter.size === 0 ? "Skip (expose none)" : `Expose ${selectedCenter.size}`;
    }
    if (activeRole === "ParanormalInvestigator") {
      return selectedPlayers.size === 2 ? "Investigate Both" : "Investigate";
    }
    if (activeRole === "Troublemaker") return "Swap Cards";
    if (activeRole === "Sentinel")     return selectedPlayers.size === 0 ? "Skip (no shield)" : "Shield Player";
    if (activeRole === "Curator")      return "Give Artifact";
    if (activeRole === "Doppelganger") return "View & Copy";
    return "Confirm";
  }

  function canSkipRole(): boolean {
    if (!activeRole) return false;
    return ["Robber", "Revealer", "AlphaWolf", "MysticWolf", "BodySnatcher", "ParanormalInvestigator"].includes(activeRole);
  }

  // ── Display helpers ───────────────────────────────────────────────────────
  const seerToggle = myRole === "Seer" || (isDoppelSubPhase && activeRole === "Seer");
  const isDirectionRole = activeRole === "VillageIdiot" || activeRole === "TheThing";
  const isCurator       = activeRole === "Curator";
  const isWitch         = myRole === "Witch";

  const myIdx       = players.findIndex((p) => p.id === myPlayerId);
  const leftNeighbor  = myIdx >= 0 ? players[(myIdx - 1 + players.length) % players.length] : null;
  const rightNeighbor = myIdx >= 0 ? players[(myIdx + 1) % players.length] : null;

  const def2  = activeRole ? ROLE_DEFINITIONS.find((d) => d.type === activeRole) : null;
  const prompt = def2?.actionPrompt ?? def?.actionPrompt ?? "You have no action tonight.";

  const doppelSubNoAction =
    myRole === "Doppelganger" && doppelgangerViewedRole !== null &&
    !DOPPLE_SUB_ROLES.includes(doppelgangerViewedRole);

  // Active role theme for the header badge
  const displayRole    = isDoppelSubPhase ? doppelgangerViewedRole : myRole;
  const displayDef     = displayRole ? ROLE_DEFINITIONS.find((d) => d.type === displayRole) : null;
  const displayTheme   = displayDef ? (TEAM_CARD_THEMES[displayDef.team] ?? TEAM_CARD_THEMES.village) : null;
  const displayTeamLbl = displayDef ? (TEAM_LABEL[displayDef.team] ?? "") : "";

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      {/* ── Role reveal overlays ── */}
      {showInitialReveal && myRole && (
        <RoleRevealOverlay
          role={myRole}
          title="Your Starting Role"
          onDismiss={() => setShowInitialReveal(false)}
        />
      )}
      {showDoppleReveal && doppelgangerViewedRole && (
        <RoleRevealOverlay
          role={doppelgangerViewedRole}
          title="You Are Now…"
          contextNote="You viewed another player's card and became this role. Act accordingly during the day!"
          onDismiss={() => setShowDoppleReveal(false)}
        />
      )}

      <div className="min-h-screen bg-indigo-950 flex flex-col items-center pb-6 pt-3 px-3">
        {/* ── Header ── */}
        <div className="w-full max-w-sm mb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="text-2xl">🌙</span>
              <div>
                <p className="text-white font-bold text-sm leading-tight">Night Phase</p>
                {displayDef && displayTheme ? (
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <img
                      src={displayDef.iconUrl}
                      alt={displayDef.name}
                      style={{ width: 14, height: 14, opacity: 0.9 }}
                    />
                    <span className="text-xs font-semibold" style={{ color: displayTheme.textColor }}>
                      {isDoppelSubPhase
                        ? `Doppelganger → ${displayDef.name}`
                        : displayDef.name}
                    </span>
                    <span
                      className="text-xs px-1.5 py-0.5 rounded font-semibold"
                      style={{
                        background: `${displayTheme.headerColor}55`,
                        color:      displayTheme.textColor,
                        border:     `1px solid ${displayTheme.borderColor}55`,
                        fontSize:   9,
                      }}
                    >
                      {displayTeamLbl}
                    </span>
                  </div>
                ) : (
                  <p className="text-indigo-400 text-xs leading-tight">Awaiting role…</p>
                )}
              </div>
            </div>
            {submissionsCount && (
              <div className="text-right">
                <p className="text-indigo-500 text-xs">
                  {submissionsCount.submitted}/{submissionsCount.total}
                </p>
                <p className="text-indigo-600 text-xs">ready</p>
              </div>
            )}
          </div>
        </div>

        {/* ── Table ── */}
        <div className="w-full max-w-sm">
          <NightTable
            players={players}
            myPlayerId={myPlayerId}
            myRole={myRole}
            shieldedPlayerId={shielded}
            selectablePlayers={submitted ? new Set() : selectablePlayers}
            selectableCenter={submitted ? new Set() : selectableCenter}
            selectedPlayers={selectedPlayers}
            selectedCenter={selectedCenter}
            onClickPlayer={handleClickPlayer}
            onClickCenter={handleClickCenter}
          />
        </div>

        {/* ── Action panel ── */}
        <div className="w-full max-w-sm mt-3 space-y-3">

          {submitted ? (
            <div className="bg-indigo-900/50 border border-indigo-700/40 rounded-2xl p-4 text-center animate-fade-in-up">
              <div className="text-2xl mb-1">✓</div>
              <p className="text-indigo-200 font-medium text-sm">Action locked in</p>
              {submissionsCount && (
                <p className="text-indigo-400 text-xs mt-1">
                  {submissionsCount.submitted} / {submissionsCount.total} players ready
                </p>
              )}
            </div>
          ) : doppelSubNoAction ? (
            <div className="bg-violet-900/40 border border-violet-700/40 rounded-2xl p-4 text-center">
              <p className="text-violet-200 text-sm">
                You became <strong>{ROLE_DEFINITIONS.find(d => d.type === doppelgangerViewedRole)?.name ?? doppelgangerViewedRole}</strong> — no night action.
              </p>
            </div>
          ) : (
            <>
              {/* Prompt */}
              <div className="bg-indigo-900/40 border border-indigo-700/30 rounded-xl px-4 py-2.5">
                <p className="text-indigo-200 text-xs leading-snug">{prompt}</p>
              </div>

              {/* Seer mode toggle */}
              {seerToggle && (
                <div className="flex gap-2">
                  {(["player", "center"] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => {
                        setSeerMode(m);
                        setSelectedPlayers(new Set());
                        setSelectedCenter(new Set());
                      }}
                      className={`flex-1 py-2 rounded-xl text-sm font-medium transition-all ${
                        seerMode === m
                          ? "bg-indigo-600 text-white"
                          : "bg-indigo-900/40 text-indigo-300 border border-indigo-700"
                      }`}
                    >
                      {m === "player" ? "1 Player" : "2 Center Cards"}
                    </button>
                  ))}
                </div>
              )}

              {/* Witch peeked card display */}
              {isWitch && witchCenterCard && (
                <div className="bg-indigo-800/60 border border-indigo-600 rounded-xl px-4 py-3 text-center">
                  <p className="text-indigo-400 text-xs mb-1">Card you peeked:</p>
                  <p className="text-white font-bold text-lg">{witchCenterCard}</p>
                  <p className="text-indigo-400 text-xs mt-1">Now tap a player to give it to them</p>
                </div>
              )}

              {/* Doppelganger: viewed role display */}
              {isDoppelSubPhase && doppelgangerViewedRole && displayDef && displayTheme && (
                <div
                  className="rounded-xl px-4 py-3 text-center"
                  style={{
                    background: `${displayTheme.headerColor}22`,
                    border:     `1px solid ${displayTheme.borderColor}55`,
                  }}
                >
                  <p className="text-xs mb-1" style={{ color: displayTheme.textColor, opacity: 0.7 }}>
                    You are now:
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <img src={displayDef.iconUrl} alt={displayDef.name} style={{ width: 20, height: 20 }} />
                    <p className="text-white font-bold text-xl">{displayDef.name}</p>
                  </div>
                </div>
              )}

              {/* Direction buttons (VillageIdiot / TheThing) */}
              {isDirectionRole && (
                <div className="space-y-2">
                  {activeRole === "TheThing" && (
                    <p className="text-indigo-400 text-xs text-center">Tap a neighbor to infect them</p>
                  )}
                  <div className="flex gap-2">
                    {(["left", "right"] as const).map((d) => {
                      const neighbor = d === "left" ? leftNeighbor : rightNeighbor;
                      const isOther  = neighbor?.id !== myPlayerId ? neighbor : null;
                      return (
                        <button
                          key={d}
                          onClick={() => setDirection(d)}
                          className={`flex-1 py-3 rounded-xl font-medium transition-all ${
                            direction === d
                              ? "bg-indigo-600 text-white border-2 border-indigo-400"
                              : "bg-indigo-900/40 text-indigo-300 border border-indigo-700"
                          }`}
                        >
                          <div className="text-sm">{d === "left" ? "←" : "→"} {d.charAt(0).toUpperCase() + d.slice(1)}</div>
                          {isOther && <div className="text-xs opacity-70 mt-0.5">{isOther.name}</div>}
                        </button>
                      );
                    })}
                    <button
                      onClick={() => setDirection("skip")}
                      className={`flex-1 py-3 rounded-xl font-medium transition-all text-sm ${
                        direction === "skip"
                          ? "bg-indigo-600 text-white border-2 border-indigo-400"
                          : "bg-indigo-900/40 text-indigo-300 border border-indigo-700"
                      }`}
                    >
                      Skip
                    </button>
                  </div>
                </div>
              )}

              {/* Curator artifact picker */}
              {isCurator && (
                <div>
                  <p className="text-indigo-400 text-xs mb-1.5 uppercase tracking-wider">Choose an Artifact</p>
                  <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto">
                    {ALL_ARTIFACTS.map((art) => {
                      const artDef = ARTIFACT_DEFINITIONS[art as ArtifactType];
                      return (
                        <button
                          key={art}
                          onClick={() => setCuratorArtifact(art as ArtifactType)}
                          className={`px-2 py-2 rounded-lg border text-left transition-all ${
                            curatorArtifact === art
                              ? "border-amber-400 bg-amber-900/40"
                              : "border-indigo-700 bg-indigo-900/30 hover:border-indigo-500"
                          }`}
                        >
                          <div className="text-white text-xs font-medium leading-tight">{artDef?.name}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Confirm / action buttons */}
              {!isDirectionRole || direction !== null ? (
                <div className="space-y-2">
                  <button
                    onClick={handleConfirm}
                    disabled={!canConfirm()}
                    className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl disabled:opacity-35 text-sm"
                  >
                    {confirmLabel()}
                  </button>
                  {canSkipRole() && (
                    <button
                      onClick={() => {
                        setSubmitted(true);
                        if (isDoppelSubPhase) onDoppelgangerSubAction({ type: "no-action" });
                        else onNightAction({ type: "no-action" });
                      }}
                      className="w-full bg-transparent border border-indigo-700/60 text-indigo-400 py-3 rounded-xl hover:bg-indigo-900/30 text-sm"
                    >
                      Skip
                    </button>
                  )}
                </div>
              ) : (
                <button
                  onClick={handleConfirm}
                  disabled={!canConfirm()}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl disabled:opacity-35 text-sm"
                >
                  {confirmLabel()}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
