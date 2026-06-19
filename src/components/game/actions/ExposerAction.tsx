import { useState } from "react";
import type { NightAction } from "~/server/store/types";

interface Props {
  prompt: string;
  onSubmit: (action: NightAction) => void;
}

export default function ExposerAction({ prompt, onSubmit }: Props) {
  const [selected, setSelected] = useState<Set<0 | 1 | 2>>(new Set());

  function toggle(idx: 0 | 1 | 2) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  }

  function handleSubmit() {
    const indices = [...selected] as (0 | 1 | 2)[];
    onSubmit({ type: "exposer", centerIndices: indices });
  }

  return (
    <div className="space-y-4">
      <p className="text-indigo-200 text-sm text-center">{prompt}</p>
      <p className="text-indigo-400 text-xs text-center">
        Select 1–3 center cards to flip face-up for all players
      </p>

      <div className="flex gap-3 justify-center">
        {([0, 1, 2] as const).map((idx) => (
          <button
            key={idx}
            onClick={() => toggle(idx)}
            className={`flex-1 py-4 rounded-xl border-2 font-semibold transition-all ${
              selected.has(idx)
                ? "border-green-400 bg-green-500/20 text-green-300"
                : "border-indigo-600 bg-indigo-800/40 text-indigo-300"
            }`}
          >
            Card {idx + 1}
          </button>
        ))}
      </div>

      <button
        onClick={handleSubmit}
        className="w-full py-3 rounded-xl bg-green-600 hover:bg-green-500 text-white font-bold transition-all active:scale-95 disabled:opacity-40"
      >
        {selected.size === 0 ? "Skip (expose nothing)" : `Expose ${selected.size} card${selected.size !== 1 ? "s" : ""}`}
      </button>
    </div>
  );
}
