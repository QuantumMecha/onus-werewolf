import { useState } from "react";
import type { SerializablePlayer, NightAction, RoleType } from "~/server/store/types";

interface Props {
  players: SerializablePlayer[];
  myPlayerId: string;
  prompt: string;
  peekedCard: RoleType | null;
  onSubmit: (action: NightAction) => void;
  onPeek: (centerIndex: 0 | 1 | 2) => void;
}

type Step = "peek" | "swap";

export default function WitchAction({
  players,
  myPlayerId,
  prompt,
  peekedCard,
  onSubmit,
  onPeek,
}: Props) {
  const [step, setStep] = useState<Step>(peekedCard ? "swap" : "peek");
  const [centerIndex, setCenterIndex] = useState<0 | 1 | 2 | null>(null);
  const [targetPlayer, setTargetPlayer] = useState<string | null>(null);

  const centerLabels = ["Center Left", "Center Middle", "Center Right"];
  const others = players.filter((p) => p.id !== myPlayerId);

  function handlePeek() {
    if (centerIndex === null) return;
    onPeek(centerIndex);
    setStep("swap");
  }

  function handleSwap() {
    if (centerIndex === null || !targetPlayer) return;
    onSubmit({ type: "witch", centerIndex, giveToPlayerId: targetPlayer });
  }

  if (step === "peek" || peekedCard === null) {
    return (
      <div className="space-y-4">
        <p className="text-indigo-200 text-sm">{prompt}</p>
        <p className="text-indigo-400 text-xs">
          Step 1 of 2: Choose a center card to peek at.
        </p>

        <div className="space-y-2">
          {([0, 1, 2] as const).map((idx) => (
            <button
              key={idx}
              onClick={() => setCenterIndex(idx)}
              className={`w-full px-4 py-4 rounded-xl border-2 text-left transition-all active:scale-95 ${
                centerIndex === idx
                  ? "border-indigo-400 bg-indigo-700"
                  : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
              }`}
            >
              <span className="text-white font-medium">{centerLabels[idx]}</span>
            </button>
          ))}
        </div>

        <button
          onClick={handlePeek}
          disabled={centerIndex === null}
          className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl disabled:opacity-40"
        >
          Peek at Card
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-indigo-200 text-sm">{prompt}</p>

      <div className="bg-indigo-800/60 border border-indigo-600 rounded-xl px-4 py-4 text-center">
        <p className="text-indigo-400 text-xs mb-1">Center {centerLabels[centerIndex!]} contains:</p>
        <p className="text-white font-bold text-xl">{peekedCard}</p>
      </div>

      <p className="text-indigo-400 text-xs">
        Step 2 of 2: Give this card to a player. They will not know.
      </p>

      <div className="space-y-2">
        {others.map((p) => (
          <button
            key={p.id}
            onClick={() => setTargetPlayer(p.id)}
            className={`w-full px-4 py-3 rounded-xl border-2 text-left transition-all active:scale-95 ${
              targetPlayer === p.id
                ? "border-indigo-400 bg-indigo-700"
                : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
            }`}
          >
            <span className="text-white font-medium">{p.name}</span>
          </button>
        ))}
        <button
          onClick={() => setTargetPlayer(myPlayerId)}
          className={`w-full px-4 py-3 rounded-xl border-2 text-left transition-all active:scale-95 ${
            targetPlayer === myPlayerId
              ? "border-indigo-400 bg-indigo-700"
              : "border-indigo-800 bg-indigo-900/50 hover:border-indigo-600"
          }`}
        >
          <span className="text-white font-medium">Myself</span>
        </button>
      </div>

      <button
        onClick={handleSwap}
        disabled={!targetPlayer}
        className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl disabled:opacity-40"
      >
        Give Card
      </button>
    </div>
  );
}
