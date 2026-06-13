import { useState } from "react";
import type { SerializablePlayer, NightAction } from "~/server/store/types";

interface Props {
  players: SerializablePlayer[];
  myPlayerId: string;
  shieldedPlayerId?: string | null;
  prompt: string;
  onSubmit: (action: NightAction) => void;
}

export default function SwapTwoPlayersAction({
  players,
  myPlayerId,
  shieldedPlayerId,
  prompt,
  onSubmit,
}: Props) {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const selectablePlayers = players.filter(
    (p) => p.id !== myPlayerId && p.id !== shieldedPlayerId
  );

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < 2) {
        next.add(id);
      }
      return next;
    });
  }

  function handleSubmit() {
    const arr = Array.from(selected);
    if (arr.length !== 2) return;
    onSubmit({ type: "swap-players", playerA: arr[0]!, playerB: arr[1]! });
  }

  return (
    <div className="space-y-4">
      <p className="text-indigo-200 text-sm">{prompt}</p>
      <p className="text-indigo-400 text-xs">Select 2 other players ({selected.size}/2)</p>

      <div className="space-y-2">
        {selectablePlayers.map((p) => (
          <button
            key={p.id}
            onClick={() => toggle(p.id)}
            className={`w-full px-4 py-3 rounded-xl border-2 text-left transition-all active:scale-95 ${
              selected.has(p.id)
                ? "border-indigo-400 bg-indigo-700"
                : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
            }`}
          >
            <span className="text-white font-medium">{p.name}</span>
          </button>
        ))}
        {shieldedPlayerId && (
          <div className="px-4 py-3 rounded-xl border border-indigo-800/50 bg-indigo-900/20 opacity-40">
            <span className="text-indigo-400 text-sm">🛡 Shielded player (cannot swap)</span>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <button
          onClick={handleSubmit}
          disabled={selected.size !== 2}
          className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl disabled:opacity-40"
        >
          Swap Cards
        </button>
        <button
          onClick={() => onSubmit({ type: "no-action" })}
          className="w-full bg-transparent border border-indigo-700 text-indigo-400 py-3 rounded-xl hover:bg-indigo-900/50"
        >
          Skip
        </button>
      </div>
    </div>
  );
}
