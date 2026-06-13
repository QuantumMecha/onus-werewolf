import { useState } from "react";
import type { SerializablePlayer, NightAction } from "~/server/store/types";

interface Props {
  players: SerializablePlayer[];
  myPlayerId: string;
  prompt: string;
  onSubmit: (action: NightAction) => void;
}

export default function SentinelAction({ players, myPlayerId, prompt, onSubmit }: Props) {
  const [selected, setSelected] = useState<string | null | undefined>(undefined);

  const others = players.filter((p) => p.id !== myPlayerId);

  function handleSubmit() {
    if (selected === undefined) return;
    onSubmit({ type: "sentinel", targetPlayerId: selected });
  }

  return (
    <div className="space-y-4">
      <p className="text-indigo-200 text-sm">{prompt}</p>
      <p className="text-indigo-400 text-xs">
        Shield prevents their card from being moved or viewed by anyone else tonight.
      </p>

      <div className="space-y-2">
        {others.map((p) => (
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
      </div>

      <div className="space-y-2">
        <button
          onClick={handleSubmit}
          disabled={selected === undefined}
          className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl disabled:opacity-40"
        >
          Place Shield
        </button>
        <button
          onClick={() => onSubmit({ type: "sentinel", targetPlayerId: null })}
          className="w-full bg-transparent border border-indigo-700 text-indigo-400 py-3 rounded-xl hover:bg-indigo-900/50"
        >
          Skip (no shield)
        </button>
      </div>
    </div>
  );
}
