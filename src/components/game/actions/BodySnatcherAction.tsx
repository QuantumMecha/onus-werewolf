import { useState } from "react";
import type { SerializablePlayer, NightAction } from "~/server/store/types";

interface Props {
  players: SerializablePlayer[];
  myPlayerId: string;
  shieldedPlayerId?: string | null;
  prompt: string;
  onSubmit: (action: NightAction) => void;
}

export default function BodySnatcherAction({
  players,
  myPlayerId,
  shieldedPlayerId,
  prompt,
  onSubmit,
}: Props) {
  const [targetId, setTargetId] = useState<string | null>(null);

  const targets = players.filter(
    (p) => p.id !== myPlayerId && p.id !== shieldedPlayerId
  );

  function handleSubmit() {
    if (!targetId) return;
    onSubmit({ type: "body-snatcher", targetPlayerId: targetId });
  }

  return (
    <div className="space-y-5">
      <p className="text-indigo-200 text-sm text-center">{prompt}</p>

      <div>
        <p className="text-indigo-400 text-xs uppercase tracking-wider mb-2">
          Choose a non-Alien player to steal from
        </p>
        <div className="space-y-2">
          {targets.map((p) => (
            <button
              key={p.id}
              onClick={() => setTargetId(p.id)}
              className={`w-full px-4 py-3 rounded-xl border-2 text-left transition-all active:scale-95 ${
                targetId === p.id
                  ? "border-indigo-400 bg-indigo-700"
                  : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
              }`}
            >
              <span className="text-white font-medium">{p.name}</span>
            </button>
          ))}
          {shieldedPlayerId && (
            <div className="px-4 py-3 rounded-xl border border-indigo-800/50 bg-indigo-900/20 opacity-40">
              <span className="text-indigo-400 text-sm">🛡 Shielded player (cannot target)</span>
            </div>
          )}
        </div>
      </div>

      <button
        onClick={handleSubmit}
        disabled={!targetId}
        className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition-all active:scale-95 disabled:opacity-40"
      >
        Steal Card
      </button>
    </div>
  );
}
