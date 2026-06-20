import { useState } from "react";
import type { SerializablePlayer, NightAction, RoleType, ArtifactType } from "~/server/store/types";
import { ROLE_DEFINITIONS, ALL_ARTIFACTS, ARTIFACT_DEFINITIONS } from "~/server/game/roles";

// Roles that have sub-actions the Doppelganger can copy
const ROLES_WITH_SUBACTION: RoleType[] = [
  "Seer",
  "ApprenticeSeer",
  "ParanormalInvestigator",
  "Robber",
  "Troublemaker",
  "Drunk",
  "Insomniac",
  "Revealer",
  "Curator",
  "AlphaWolf",
  "MysticWolf",
  "Sentinel",
  "VillageIdiot",
  "Oracle",
  "Psychic",
  "Exposer",
  "Mortician",
  "BodySnatcher",
];

interface Props {
  players: SerializablePlayer[];
  myPlayerId: string;
  shieldedPlayerId?: string | null;
  prompt: string;
  viewedRole: RoleType | null;
  onSubmit: (action: NightAction) => void;
  onSubActionSubmit: (action: NightAction) => void;
}

export default function DoppelgangerAction({
  players,
  myPlayerId,
  shieldedPlayerId,
  prompt,
  viewedRole,
  onSubmit,
  onSubActionSubmit,
}: Props) {
  const [selected, setSelected] = useState<string | null>(null);

  const others = players.filter((p) => p.id !== myPlayerId);
  const selectableTargets = others.filter((p) => p.id !== shieldedPlayerId);

  function handleViewPlayer() {
    if (!selected) return;
    onSubmit({ type: "view-player", targetPlayerId: selected });
  }

  // After viewing, if copied role has an action, show sub-action prompt
  if (viewedRole !== null) {
    const hasSubAction = ROLES_WITH_SUBACTION.includes(viewedRole);
    const def = ROLE_DEFINITIONS.find((d) => d.type === viewedRole);

    if (!hasSubAction) {
      return (
        <div className="text-center space-y-4">
          <div className="bg-violet-900/50 border border-violet-600 rounded-xl px-4 py-5">
            <p className="text-violet-200 text-sm mb-1">You are now:</p>
            <p className="text-white font-bold text-2xl">{viewedRole}</p>
          </div>
          <p className="text-indigo-300 text-sm">
            {viewedRole} has no night action. You sleep through the rest of the night.
          </p>
        </div>
      );
    }

    return (
      <DoppelgangerSubAction
        role={viewedRole}
        actionPrompt={def?.actionPrompt ?? `As ${viewedRole}, what do you do?`}
        players={players}
        myPlayerId={myPlayerId}
        shieldedPlayerId={shieldedPlayerId}
        onSubActionSubmit={onSubActionSubmit}
      />
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-indigo-200 text-sm">{prompt}</p>
      <p className="text-indigo-400 text-xs">
        You will become a copy of whatever role you see.
      </p>

      <div className="space-y-2">
        {selectableTargets.map((p) => (
          <button
            key={p.id}
            onClick={() => setSelected(p.id)}
            className={`w-full px-4 py-3 rounded-xl border-2 text-left transition-all active:scale-95 ${
              selected === p.id
                ? "border-violet-400 bg-violet-800"
                : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
            }`}
          >
            <span className="text-white font-medium">{p.name}</span>
          </button>
        ))}
        {shieldedPlayerId && (
          <div className="px-4 py-3 rounded-xl border border-indigo-800/50 bg-indigo-900/20 opacity-40">
            <span className="text-indigo-400 text-sm">🛡 Shielded player (cannot view)</span>
          </div>
        )}
      </div>

      <button
        onClick={handleViewPlayer}
        disabled={!selected}
        className="w-full bg-violet-700 hover:bg-violet-600 active:scale-95 transition-all text-white font-bold py-4 rounded-xl disabled:opacity-40"
      >
        View & Copy
      </button>
    </div>
  );
}

// Sub-action router — simplified for most roles
function DoppelgangerSubAction({
  role,
  actionPrompt,
  players,
  myPlayerId,
  shieldedPlayerId,
  onSubActionSubmit,
}: {
  role: RoleType;
  actionPrompt: string;
  players: SerializablePlayer[];
  myPlayerId: string;
  shieldedPlayerId?: string | null;
  onSubActionSubmit: (action: NightAction) => void;
}) {
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
  const [selectedPlayer2, setSelectedPlayer2] = useState<string | null>(null);
  const [centerIndex, setCenterIndex] = useState<0 | 1 | 2 | null>(null);
  const [direction, setDirection] = useState<"left" | "right" | "skip" | null>(null);
  const [selectedArtifact, setSelectedArtifact] = useState<ArtifactType | null>(null);
  const [exposerIndices, setExposerIndices] = useState<Set<0 | 1 | 2>>(new Set());

  const others = players.filter((p) => p.id !== myPlayerId);
  const targets = others.filter((p) => p.id !== shieldedPlayerId);
  const centerLabels = ["Center Left", "Center Middle", "Center Right"];

  function buildAction(): NightAction | null {
    switch (role) {
      case "Seer":
        if (selectedPlayer) return { type: "view-player", targetPlayerId: selectedPlayer };
        return null;
      case "ApprenticeSeer":
        if (centerIndex !== null) return { type: "view-center", centerIndex };
        return null;
      case "ParanormalInvestigator":
        if (selectedPlayer) {
          const ids: [string] | [string, string] = selectedPlayer2
            ? [selectedPlayer, selectedPlayer2]
            : [selectedPlayer];
          return { type: "pi", targetPlayerIds: ids };
        }
        return null;
      case "Robber":
        if (selectedPlayer) return { type: "rob", targetPlayerId: selectedPlayer };
        return null;
      case "Troublemaker":
        if (selectedPlayer && selectedPlayer2)
          return { type: "swap-players", playerA: selectedPlayer, playerB: selectedPlayer2 };
        return null;
      case "Drunk":
        if (centerIndex !== null) return { type: "drunk", centerIndex };
        return null;
      case "Insomniac":
        return { type: "no-action" };
      case "Revealer":
        if (selectedPlayer) return { type: "revealer", targetPlayerId: selectedPlayer };
        return null;
      case "Sentinel":
        return { type: "sentinel", targetPlayerId: selectedPlayer };
      case "VillageIdiot":
        if (direction) return { type: "village-idiot", direction };
        return null;
      case "AlphaWolf":
        if (selectedPlayer) return { type: "alpha-wolf", targetPlayerId: selectedPlayer };
        return null;
      case "MysticWolf":
        if (selectedPlayer) return { type: "view-player", targetPlayerId: selectedPlayer };
        return null;
      case "Curator":
        if (selectedPlayer && selectedArtifact)
          return { type: "curator", targetPlayerId: selectedPlayer, artifact: selectedArtifact };
        return null;
      case "Oracle":
      case "Mortician":
        if (selectedPlayer) return { type: "view-player", targetPlayerId: selectedPlayer };
        return null;
      case "Psychic":
        if (centerIndex !== null) return { type: "view-center", centerIndex };
        return null;
      case "Exposer":
        if (exposerIndices.size > 0)
          return { type: "exposer", centerIndices: [...exposerIndices] as (0 | 1 | 2)[] };
        return null;
      case "BodySnatcher":
        if (selectedPlayer) return { type: "body-snatcher", targetPlayerId: selectedPlayer };
        return null;
      default:
        return null;
    }
  }

  const action = buildAction();

  const needsSecondPlayer = ["Troublemaker", "ParanormalInvestigator"].includes(role);
  const needsCenter = ["ApprenticeSeer", "Drunk", "Psychic"].includes(role);
  const needsDirection = role === "VillageIdiot";
  const needsArtifact = role === "Curator";
  const needsExposer = role === "Exposer";

  return (
    <div className="space-y-4">
      <div className="bg-violet-900/50 border border-violet-600 rounded-xl px-4 py-3 text-center">
        <p className="text-violet-200 text-xs mb-1">You are now:</p>
        <p className="text-white font-bold text-xl">{role}</p>
      </div>
      <p className="text-indigo-200 text-sm">{actionPrompt}</p>

      {/* Player selector(s) */}
      {!needsCenter && !needsDirection && !needsExposer && (
        <div className="space-y-2">
          {targets.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                if (!needsSecondPlayer) {
                  setSelectedPlayer(p.id);
                } else if (!selectedPlayer || selectedPlayer === p.id) {
                  setSelectedPlayer(selectedPlayer === p.id ? null : p.id);
                } else if (!selectedPlayer2 || selectedPlayer2 === p.id) {
                  setSelectedPlayer2(selectedPlayer2 === p.id ? null : p.id);
                }
              }}
              className={`w-full px-4 py-3 rounded-xl border-2 text-left transition-all active:scale-95 ${
                selectedPlayer === p.id || selectedPlayer2 === p.id
                  ? "border-violet-400 bg-violet-800"
                  : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
              }`}
            >
              <span className="text-white font-medium">{p.name}</span>
            </button>
          ))}
        </div>
      )}

      {/* Center card selector */}
      {needsCenter && (
        <div className="space-y-2">
          {([0, 1, 2] as const).map((idx) => (
            <button
              key={idx}
              onClick={() => setCenterIndex(idx)}
              className={`w-full px-4 py-4 rounded-xl border-2 text-left transition-all active:scale-95 ${
                centerIndex === idx
                  ? "border-indigo-400 bg-indigo-700"
                  : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
              }`}
            >
              <span className="text-white font-medium">{centerLabels[idx]}</span>
            </button>
          ))}
        </div>
      )}

      {/* Artifact selector (Curator) */}
      {needsArtifact && (
        <div className="space-y-2">
          <p className="text-indigo-400 text-xs uppercase tracking-wider">Choose an artifact</p>
          {ALL_ARTIFACTS.map((art) => {
            const def = ARTIFACT_DEFINITIONS[art];
            return (
              <button
                key={art}
                onClick={() => setSelectedArtifact(art as ArtifactType)}
                className={`w-full px-4 py-3 rounded-xl border-2 text-left transition-all active:scale-95 ${
                  selectedArtifact === art
                    ? "border-amber-400 bg-amber-900/50"
                    : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
                }`}
              >
                <div className="text-white font-medium text-sm">{def?.name}</div>
                <div className="text-indigo-300 text-xs mt-0.5">{def?.description}</div>
              </button>
            );
          })}
        </div>
      )}

      {/* Exposer center card multi-select */}
      {needsExposer && (
        <div className="space-y-2">
          {([0, 1, 2] as const).map((idx) => {
            const label = ["Center Left", "Center Middle", "Center Right"][idx];
            const sel = exposerIndices.has(idx);
            return (
              <button
                key={idx}
                onClick={() => {
                  const next = new Set(exposerIndices);
                  if (sel) next.delete(idx); else next.add(idx);
                  setExposerIndices(next);
                }}
                className={`w-full px-4 py-4 rounded-xl border-2 text-left transition-all active:scale-95 ${
                  sel
                    ? "border-indigo-400 bg-indigo-700"
                    : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
                }`}
              >
                <span className="text-white font-medium">{label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Direction selector */}
      {needsDirection && (
        <div className="space-y-2">
          {(["left", "right", "skip"] as const).map((d) => (
            <button
              key={d}
              onClick={() => setDirection(d)}
              className={`w-full px-4 py-4 rounded-xl border-2 text-left transition-all active:scale-95 ${
                direction === d
                  ? "border-indigo-400 bg-indigo-700"
                  : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
              }`}
            >
              <span className="text-white font-medium capitalize">{d}</span>
            </button>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <button
          onClick={() => action && onSubActionSubmit(action)}
          disabled={!action}
          className="w-full bg-violet-700 hover:bg-violet-600 active:scale-95 transition-all text-white font-bold py-4 rounded-xl disabled:opacity-40"
        >
          Confirm Action
        </button>
        {["Revealer", "Sentinel", "ParanormalInvestigator", "MysticWolf", "AlphaWolf", "Oracle", "Mortician", "BodySnatcher"].includes(
          role
        ) && (
          <button
            onClick={() => onSubActionSubmit({ type: "no-action" })}
            className="w-full bg-transparent border border-indigo-700 text-indigo-400 py-3 rounded-xl hover:bg-indigo-900/50"
          >
            Skip
          </button>
        )}
      </div>
    </div>
  );
}
