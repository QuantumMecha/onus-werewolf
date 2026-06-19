import { useState } from "react";
import type { NightAction } from "~/server/store/types";

interface Props {
  leftNeighborName: string;
  rightNeighborName: string;
  prompt: string;
  onSubmit: (action: NightAction) => void;
}

export default function TheThingAction({
  leftNeighborName,
  rightNeighborName,
  prompt,
  onSubmit,
}: Props) {
  const [chosen, setChosen] = useState<"left" | "right" | "skip" | null>(null);

  function handleSubmit() {
    if (!chosen) return;
    onSubmit({ type: "the-thing", direction: chosen });
  }

  const options: { dir: "left" | "right" | "skip"; label: string }[] = [
    { dir: "left", label: `Tap Left — ${leftNeighborName}` },
    { dir: "right", label: `Tap Right — ${rightNeighborName}` },
    { dir: "skip", label: "Skip (do not tap)" },
  ];

  return (
    <div className="space-y-5">
      <p className="text-indigo-200 text-sm text-center">{prompt}</p>

      <div className="space-y-2">
        {options.map(({ dir, label }) => (
          <button
            key={dir}
            onClick={() => setChosen(dir)}
            className={`w-full px-4 py-3 rounded-xl border-2 text-left transition-all active:scale-95 ${
              chosen === dir
                ? "border-indigo-400 bg-indigo-700"
                : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
            }`}
          >
            <span className="text-white font-medium">{label}</span>
          </button>
        ))}
      </div>

      <button
        onClick={handleSubmit}
        disabled={!chosen}
        className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition-all active:scale-95 disabled:opacity-40"
      >
        Confirm
      </button>
    </div>
  );
}
