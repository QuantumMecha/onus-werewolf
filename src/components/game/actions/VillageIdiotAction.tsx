import { useState } from "react";
import type { NightAction } from "~/server/store/types";

interface Props {
  prompt: string;
  onSubmit: (action: NightAction) => void;
}

export default function VillageIdiotAction({ prompt, onSubmit }: Props) {
  const [selected, setSelected] = useState<"left" | "right" | "skip" | null>(null);

  const options = [
    {
      value: "left" as const,
      label: "Rotate Left",
      desc: "Cards shift: A→B→C→D→A (left)",
      emoji: "←",
    },
    {
      value: "right" as const,
      label: "Rotate Right",
      desc: "Cards shift: D→C→B→A→D (right)",
      emoji: "→",
    },
    {
      value: "skip" as const,
      label: "No rotation",
      desc: "Do nothing",
      emoji: "—",
    },
  ];

  function handleSubmit() {
    if (!selected) return;
    onSubmit({ type: "village-idiot", direction: selected });
  }

  return (
    <div className="space-y-4">
      <p className="text-indigo-200 text-sm">{prompt}</p>
      <p className="text-indigo-400 text-xs">
        Rotate all other players' cards. Shielded players are skipped.
      </p>

      <div className="space-y-2">
        {options.map((opt) => (
          <button
            key={opt.value}
            onClick={() => setSelected(opt.value)}
            className={`w-full px-4 py-4 rounded-xl border-2 text-left transition-all active:scale-95 ${
              selected === opt.value
                ? "border-indigo-400 bg-indigo-700"
                : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="text-2xl">{opt.emoji}</span>
              <div>
                <div className="text-white font-medium">{opt.label}</div>
                <div className="text-indigo-300 text-xs">{opt.desc}</div>
              </div>
            </div>
          </button>
        ))}
      </div>

      <button
        onClick={handleSubmit}
        disabled={!selected}
        className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl disabled:opacity-40"
      >
        Confirm
      </button>
    </div>
  );
}
