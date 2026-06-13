import { useState } from "react";
import type { SerializablePlayer, NightAction } from "~/server/store/types";

interface Props {
  players: SerializablePlayer[];
  shieldedPlayerId?: string | null;
  prompt: string;
  onSubmit: (action: NightAction) => void;
}

type Mode = "player" | "center";

export default function ViewPlayerOrCenterAction({
  players,
  shieldedPlayerId,
  prompt,
  onSubmit,
}: Props) {
  const [mode, setMode] = useState<Mode>("player");
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
  const [selectedCenters, setSelectedCenters] = useState<Set<0 | 1 | 2>>(new Set());

  const centerLabels = ["Center Left", "Center Middle", "Center Right"];
  const selectablePlayers = players.filter((p) => p.id !== shieldedPlayerId);

  function toggleCenter(idx: 0 | 1 | 2) {
    setSelectedCenters((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else if (next.size < 2) {
        next.add(idx);
      }
      return next;
    });
  }

  function handleSubmit() {
    if (mode === "player" && selectedPlayer) {
      onSubmit({ type: "view-player", targetPlayerId: selectedPlayer });
    } else if (mode === "center" && selectedCenters.size === 2) {
      const arr = Array.from(selectedCenters) as [0 | 1 | 2, 0 | 1 | 2];
      onSubmit({ type: "view-two-center", indices: arr });
    }
  }

  const canSubmit =
    (mode === "player" && selectedPlayer !== null) ||
    (mode === "center" && selectedCenters.size === 2);

  return (
    <div className="space-y-4">
      <p className="text-indigo-200 text-sm">{prompt}</p>

      {/* Mode toggle */}
      <div className="flex gap-2">
        <button
          onClick={() => setMode("player")}
          className={`flex-1 py-2 rounded-xl font-medium transition-all ${
            mode === "player"
              ? "bg-indigo-600 text-white"
              : "bg-indigo-900/40 text-indigo-300 border border-indigo-700"
          }`}
        >
          1 Player
        </button>
        <button
          onClick={() => setMode("center")}
          className={`flex-1 py-2 rounded-xl font-medium transition-all ${
            mode === "center"
              ? "bg-indigo-600 text-white"
              : "bg-indigo-900/40 text-indigo-300 border border-indigo-700"
          }`}
        >
          2 Center Cards
        </button>
      </div>

      {mode === "player" && (
        <div className="space-y-2">
          {selectablePlayers.map((p) => (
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
      )}

      {mode === "center" && (
        <div className="space-y-2">
          <p className="text-indigo-400 text-xs">Select 2 center cards ({selectedCenters.size}/2)</p>
          {([0, 1, 2] as const).map((idx) => (
            <button
              key={idx}
              onClick={() => toggleCenter(idx)}
              className={`w-full px-4 py-4 rounded-xl border-2 text-left transition-all active:scale-95 ${
                selectedCenters.has(idx)
                  ? "border-indigo-400 bg-indigo-700"
                  : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
              }`}
            >
              <span className="text-white font-medium">{centerLabels[idx]}</span>
            </button>
          ))}
        </div>
      )}

      <button
        onClick={handleSubmit}
        disabled={!canSubmit}
        className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl disabled:opacity-40"
      >
        Confirm
      </button>
    </div>
  );
}
