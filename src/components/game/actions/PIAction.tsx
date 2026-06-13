import { useState } from "react";
import type { SerializablePlayer, NightAction } from "~/server/store/types";

interface Props {
  players: SerializablePlayer[];
  myPlayerId: string;
  shieldedPlayerId?: string | null;
  prompt: string;
  onSubmit: (action: NightAction) => void;
}

export default function PIAction({
  players,
  myPlayerId,
  shieldedPlayerId,
  prompt,
  onSubmit,
}: Props) {
  const [selected, setSelected] = useState<string[]>([]);

  const targets = players.filter(
    (p) => p.id !== myPlayerId && p.id !== shieldedPlayerId
  );

  function toggle(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length < 2) return [...prev, id];
      return prev;
    });
  }

  function handleSubmit() {
    if (selected.length === 0) return;
    const ids = selected as [string] | [string, string];
    onSubmit({ type: "pi", targetPlayerIds: ids });
  }

  return (
    <div className="space-y-4">
      <p className="text-indigo-200 text-sm">{prompt}</p>
      <p className="text-indigo-400 text-xs">
        View 1 or 2 players. You stop when you see a Werewolf or Tanner and become that role.
        ({selected.length}/2 selected)
      </p>

      <div className="space-y-2">
        {targets.map((p) => (
          <button
            key={p.id}
            onClick={() => toggle(p.id)}
            className={`w-full px-4 py-3 rounded-xl border-2 text-left transition-all active:scale-95 ${
              selected.includes(p.id)
                ? "border-indigo-400 bg-indigo-700"
                : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-white font-medium">{p.name}</span>
              {selected.includes(p.id) && (
                <span className="text-indigo-200 text-xs">
                  #{selected.indexOf(p.id) + 1}
                </span>
              )}
            </div>
          </button>
        ))}
        {shieldedPlayerId && (
          <div className="px-4 py-3 rounded-xl border border-indigo-800/50 bg-indigo-900/20 opacity-40">
            <span className="text-indigo-400 text-sm">🛡 Shielded player (cannot investigate)</span>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <button
          onClick={handleSubmit}
          disabled={selected.length === 0}
          className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl disabled:opacity-40"
        >
          Investigate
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
