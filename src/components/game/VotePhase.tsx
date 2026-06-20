import { useState, useEffect, useRef } from "react";
import type { SerializableGameRoom } from "~/server/store/types";

interface Props {
  roomState: SerializableGameRoom;
  myPlayerId: string;
  onVote: (targetId: string | null) => void;
}

export default function VotePhase({ roomState, myPlayerId, onVote }: Props) {
  const [selected, setSelected] = useState<string | null | undefined>(undefined);
  const [submitted, setSubmitted] = useState(false);
  const [remaining, setRemaining] = useState<number>(0);
  const submittedRef = useRef(false);

  const otherPlayers = roomState.players.filter((p) => p.id !== myPlayerId);

  // Countdown timer
  useEffect(() => {
    if (!roomState.voteEndTime) return;
    const tick = () => {
      const rem = Math.max(0, roomState.voteEndTime! - Date.now());
      setRemaining(rem);
      // Auto-submit No kill when time runs out
      if (rem === 0 && !submittedRef.current) {
        submittedRef.current = true;
        setSubmitted(true);
        onVote(null);
      }
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [roomState.voteEndTime, onVote]);

  const totalSecs = Math.ceil(remaining / 1000);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  const timerStr = `${mins}:${String(secs).padStart(2, "0")}`;
  const isUrgent = totalSecs <= 10;

  function handleSubmit() {
    if (selected === undefined) return;
    submittedRef.current = true;
    setSubmitted(true);
    onVote(selected);
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-red-50 flex flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-sm text-center">
          <div className="text-5xl mb-4">🗳</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Vote Cast</h2>
          <p className="text-gray-600 mb-6">
            Waiting for all players to vote...
          </p>
          <div className="bg-white border border-gray-200 rounded-xl px-4 py-3">
            <p className="text-gray-500 text-sm">
              {roomState.votesSubmittedCount} / {roomState.players.length} voted
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-red-50 flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="text-center mb-4">
          <div className="text-5xl mb-3">☠️</div>
          <h2 className="text-2xl font-bold text-gray-900">Vote</h2>
          <p className="text-gray-600 text-sm mt-1">
            Who do you think is a werewolf?
          </p>
        </div>

        {/* Voting timer */}
        {roomState.voteEndTime && (
          <div
            className={`rounded-2xl p-4 mb-4 text-center transition-colors ${
              isUrgent
                ? "bg-red-200 border-2 border-red-500"
                : "bg-white border border-gray-200"
            }`}
          >
            <div className={`text-4xl font-mono font-bold ${isUrgent ? "text-red-700" : "text-gray-800"}`}>
              {timerStr}
            </div>
            {isUrgent && (
              <p className="text-red-600 text-xs font-medium mt-1">
                Vote or "No kill" is submitted automatically!
              </p>
            )}
            {!isUrgent && (
              <p className="text-gray-500 text-xs mt-1">Time to vote</p>
            )}
          </div>
        )}

        <div className="space-y-2 mb-6">
          {otherPlayers.map((p) => (
            <button
              key={p.id}
              onClick={() => setSelected(p.id)}
              className={`w-full flex items-center justify-between px-4 py-4 rounded-xl border-2 transition-all active:scale-95 ${
                selected === p.id
                  ? "border-red-500 bg-red-100"
                  : "border-gray-200 bg-white hover:border-gray-300"
              }`}
            >
              <span className="font-medium text-gray-900">{p.name}</span>
              {selected === p.id && (
                <span className="text-red-500 text-xl">☠️</span>
              )}
            </button>
          ))}

          {/* No kill option */}
          <button
            onClick={() => setSelected(null)}
            className={`w-full flex items-center justify-between px-4 py-4 rounded-xl border-2 transition-all active:scale-95 ${
              selected === null
                ? "border-gray-600 bg-gray-100"
                : "border-gray-200 bg-white hover:border-gray-300"
            }`}
          >
            <span className="font-medium text-gray-600">No kill</span>
            {selected === null && <span className="text-gray-600">✓</span>}
          </button>
        </div>

        <button
          onClick={handleSubmit}
          disabled={selected === undefined}
          className="w-full bg-red-600 hover:bg-red-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl text-lg disabled:opacity-40"
        >
          Submit Vote
        </button>
      </div>
    </div>
  );
}
