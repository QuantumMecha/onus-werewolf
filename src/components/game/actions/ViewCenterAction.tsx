import { useState } from "react";
import type { NightAction } from "~/server/store/types";

interface Props {
  prompt: string;
  count?: 1 | 2;
  onSubmit: (action: NightAction) => void;
}

export default function ViewCenterAction({ prompt, count = 1, onSubmit }: Props) {
  const [selected, setSelected] = useState<Set<0 | 1 | 2>>(new Set());

  const labels = ["Center Left", "Center Middle", "Center Right"];

  function toggle(idx: 0 | 1 | 2) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        if (next.size < count) next.add(idx);
      }
      return next;
    });
  }

  function handleSubmit() {
    const arr = Array.from(selected) as (0 | 1 | 2)[];
    if (arr.length === 0) return;
    if (count === 2 && arr.length === 2) {
      onSubmit({ type: "view-two-center", indices: [arr[0]!, arr[1]!] });
    } else {
      onSubmit({ type: "view-center", centerIndex: arr[0]! });
    }
  }

  const isReady = count === 1 ? selected.size === 1 : selected.size === 2;

  return (
    <div className="space-y-4">
      <p className="text-indigo-200 text-sm">{prompt}</p>
      {count === 2 && (
        <p className="text-indigo-400 text-xs">Select 2 cards ({selected.size}/2)</p>
      )}

      <div className="space-y-2">
        {([0, 1, 2] as const).map((idx) => (
          <button
            key={idx}
            onClick={() => toggle(idx)}
            className={`w-full px-4 py-4 rounded-xl border-2 text-left transition-all active:scale-95 ${
              selected.has(idx)
                ? "border-indigo-400 bg-indigo-700"
                : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
            }`}
          >
            <span className="text-white font-medium">{labels[idx]}</span>
            <span className="text-indigo-400 text-sm ml-2">[face-down]</span>
          </button>
        ))}
      </div>

      <button
        onClick={handleSubmit}
        disabled={!isReady}
        className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl disabled:opacity-40"
      >
        Confirm
      </button>
    </div>
  );
}
