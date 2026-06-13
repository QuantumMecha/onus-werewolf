import { useState } from "react";
import type { SerializablePlayer, NightAction, ArtifactType } from "~/server/store/types";
import { ALL_ARTIFACTS, ARTIFACT_DEFINITIONS } from "~/server/game/roles";

interface Props {
  players: SerializablePlayer[];
  myPlayerId: string;
  prompt: string;
  onSubmit: (action: NightAction) => void;
}

export default function CuratorAction({ players, myPlayerId, prompt, onSubmit }: Props) {
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
  const [selectedArtifact, setSelectedArtifact] = useState<ArtifactType | null>(null);

  const others = players.filter((p) => p.id !== myPlayerId);

  function handleSubmit() {
    if (!selectedPlayer || !selectedArtifact) return;
    onSubmit({ type: "curator", targetPlayerId: selectedPlayer, artifact: selectedArtifact });
  }

  const canSubmit = selectedPlayer !== null && selectedArtifact !== null;

  return (
    <div className="space-y-5">
      <p className="text-indigo-200 text-sm">{prompt}</p>

      {/* Pick player */}
      <div className="space-y-2">
        <p className="text-indigo-400 text-xs uppercase tracking-wider">Choose a player</p>
        {others.map((p) => (
          <button
            key={p.id}
            onClick={() => setSelectedPlayer(p.id)}
            className={`w-full px-4 py-3 rounded-xl border-2 text-left transition-all active:scale-95 ${
              selectedPlayer === p.id
                ? "border-indigo-400 bg-indigo-700"
                : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
            }`}
          >
            <span className="text-white font-medium">{p.name}</span>
          </button>
        ))}
      </div>

      {/* Pick artifact */}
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

      <button
        onClick={handleSubmit}
        disabled={!canSubmit}
        className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl disabled:opacity-40"
      >
        Give Artifact
      </button>
    </div>
  );
}
