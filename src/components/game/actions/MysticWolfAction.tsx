import { useState } from "react";
import type { SerializablePlayer, NightAction } from "~/server/store/types";

interface Props {
  players: SerializablePlayer[];
  myPlayerId: string;
  shieldedPlayerId?: string | null;
  fellowWolves: string[];
  prompt: string;
  onSubmit: (action: NightAction) => void;
}

export default function MysticWolfAction({
  players,
  myPlayerId,
  shieldedPlayerId,
  fellowWolves,
  prompt,
  onSubmit,
}: Props) {
  const [selected, setSelected] = useState<string | null>(null);

  const selectablePlayers = players.filter(
    (p) =>
      p.id !== myPlayerId &&
      p.id !== shieldedPlayerId &&
      !fellowWolves.includes(p.id)
  );

  function handleSubmit() {
    if (!selected) return;
    onSubmit({ type: "view-player", targetPlayerId: selected });
  }

  return (
    <div className="space-y-4">
      <p className="text-indigo-200 text-sm">{prompt}</p>

      {fellowWolves.length > 0 && (
        <div className="bg-red-900/40 border border-red-700 rounded-xl px-4 py-3">
          <p className="text-red-300 text-xs font-medium mb-1">Fellow Werewolves:</p>
          {fellowWolves.map((id) => {
            const p = players.find((pl) => pl.id === id);
            return (
              <p key={id} className="text-red-200 text-sm">
                🐺 {p?.name ?? id}
              </p>
            );
          })}
        </div>
      )}
      {fellowWolves.length === 0 && (
        <div className="bg-red-900/40 border border-red-700 rounded-xl px-4 py-3">
          <p className="text-red-300 text-sm">You are the lone wolf tonight.</p>
        </div>
      )}

      <p className="text-indigo-400 text-xs">
        Now pick a player to view their card:
      </p>

      <div className="space-y-2">
        {selectablePlayers.map((p) => (
          <button
            key={p.id}
            onClick={() => setSelected(p.id)}
            className={`w-full px-4 py-3 rounded-xl border-2 text-left transition-all active:scale-95 ${
              selected === p.id
                ? "border-indigo-400 bg-indigo-700"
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

      <div className="space-y-2">
        <button
          onClick={handleSubmit}
          disabled={!selected}
          className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl disabled:opacity-40"
        >
          View Card
        </button>
        <button
          onClick={() => onSubmit({ type: "no-action" })}
          className="w-full bg-transparent border border-indigo-700 text-indigo-400 py-3 rounded-xl hover:bg-indigo-900/50"
        >
          Skip viewing
        </button>
      </div>
    </div>
  );
}
