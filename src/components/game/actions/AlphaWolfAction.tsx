import { useState } from "react";
import type { SerializablePlayer, NightAction } from "~/server/store/types";

interface Props {
  players: SerializablePlayer[];
  myPlayerId: string;
  shieldedPlayerId?: string | null;
  prompt: string;
  onSubmit: (action: NightAction) => void;
}

export default function AlphaWolfAction({
  players,
  myPlayerId,
  shieldedPlayerId,
  prompt,
  onSubmit,
}: Props) {
  const [selected, setSelected] = useState<string | null>(null);

  const targets = players.filter(
    (p) => p.id !== myPlayerId && p.id !== shieldedPlayerId
  );

  function handleSubmit() {
    if (!selected) return;
    onSubmit({ type: "alpha-wolf", targetPlayerId: selected });
  }

  return (
    <div className="space-y-4">
      <p className="text-indigo-200 text-sm">{prompt}</p>
      <p className="text-indigo-400 text-xs">
        A secret Werewolf card from the center will replace the chosen player's card.
        They become a Werewolf without knowing it!
      </p>

      <div className="space-y-2">
        {targets.map((p) => (
          <button
            key={p.id}
            onClick={() => setSelected(p.id)}
            className={`w-full px-4 py-3 rounded-xl border-2 text-left transition-all active:scale-95 ${
              selected === p.id
                ? "border-red-500 bg-red-900/50"
                : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
            }`}
          >
            <span className="text-white font-medium">{p.name}</span>
          </button>
        ))}
        {shieldedPlayerId && (
          <div className="px-4 py-3 rounded-xl border border-indigo-800/50 bg-indigo-900/20 opacity-40">
            <span className="text-indigo-400 text-sm">🛡 Shielded player (cannot convert)</span>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <button
          onClick={handleSubmit}
          disabled={!selected}
          className="w-full bg-red-700 hover:bg-red-600 active:scale-95 transition-all text-white font-bold py-4 rounded-xl disabled:opacity-40"
        >
          Convert to Werewolf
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
