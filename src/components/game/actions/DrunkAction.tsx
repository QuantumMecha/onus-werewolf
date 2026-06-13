import { useState } from "react";
import type { NightAction } from "~/server/store/types";

interface Props {
  prompt: string;
  onSubmit: (action: NightAction) => void;
}

export default function DrunkAction({ prompt, onSubmit }: Props) {
  const [selected, setSelected] = useState<0 | 1 | 2 | null>(null);

  const labels = ["Center Left", "Center Middle", "Center Right"];

  function handleSubmit() {
    if (selected === null) return;
    onSubmit({ type: "drunk", centerIndex: selected });
  }

  return (
    <div className="space-y-4">
      <p className="text-indigo-200 text-sm">{prompt}</p>
      <p className="text-indigo-400 text-xs">
        You blindly swap your card with a center card. You won't know what you became!
      </p>

      <div className="space-y-2">
        {([0, 1, 2] as const).map((idx) => (
          <button
            key={idx}
            onClick={() => setSelected(idx)}
            className={`w-full px-4 py-4 rounded-xl border-2 text-left transition-all active:scale-95 ${
              selected === idx
                ? "border-indigo-400 bg-indigo-700"
                : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
            }`}
          >
            <span className="text-white font-medium">{labels[idx]}</span>
            <span className="text-indigo-400 text-sm ml-2">[mystery card]</span>
          </button>
        ))}
      </div>

      <button
        onClick={handleSubmit}
        disabled={selected === null}
        className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl disabled:opacity-40"
      >
        Take the Card
      </button>
    </div>
  );
}
