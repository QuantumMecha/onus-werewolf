import { useState, useEffect } from "react";
import type { SerializableGameRoom } from "~/server/store/types";
import { ARTIFACT_DEFINITIONS } from "~/server/game/roles";

interface Props {
  roomState: SerializableGameRoom;
  myPlayerId: string;
  isHost: boolean;
  myRole: string | null;
  onEndDiscussion: () => void;
}

export default function DayPhase({
  roomState,
  myPlayerId,
  isHost,
  myRole,
  onEndDiscussion,
}: Props) {
  const [remaining, setRemaining] = useState<number>(0);

  useEffect(() => {
    if (!roomState.discussionEndTime) return;
    const tick = () => {
      const rem = Math.max(0, roomState.discussionEndTime! - Date.now());
      setRemaining(rem);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [roomState.discussionEndTime]);

  const totalSecs = Math.ceil(remaining / 1000);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  const timerStr = `${mins}:${String(secs).padStart(2, "0")}`;

  const isSilenced =
    roomState.assignedArtifacts?.some(
      (a) => a.playerId === myPlayerId && a.artifact === "ShroudOfShame"
    ) ?? false;

  const myArtifact = roomState.assignedArtifacts?.find(
    (a) => a.playerId === myPlayerId
  );

  return (
    <div className="min-h-screen bg-amber-50 flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <div className="text-5xl mb-3">☀️</div>
          <h2 className="text-2xl font-bold text-gray-900">Day Phase</h2>
          <p className="text-gray-600 text-sm mt-1">
            Discuss, debate, and find the werewolves!
          </p>
        </div>

        {/* Timer */}
        <div
          className={`text-center rounded-2xl p-6 mb-6 ${
            totalSecs <= 30 ? "bg-red-100 border-2 border-red-400" : "bg-white border border-gray-200"
          }`}
        >
          <div
            className={`text-6xl font-mono font-bold ${
              totalSecs <= 30 ? "text-red-600" : "text-gray-900"
            }`}
          >
            {timerStr}
          </div>
          {totalSecs <= 30 && (
            <p className="text-red-600 text-sm mt-2 font-medium">Hurry up!</p>
          )}
        </div>

        {/* My role reminder */}
        {myRole && (
          <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 mb-4 text-center">
            <span className="text-gray-500 text-sm">Your role: </span>
            <span className="text-gray-900 font-semibold">{myRole}</span>
          </div>
        )}

        {/* Revealed players */}
        {roomState.revealedPlayerIds.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 mb-4">
            <p className="text-gray-700 text-sm font-medium mb-2">
              👁 Revealed cards:
            </p>
            {roomState.revealedPlayerIds.map((pid) => {
              const player = roomState.players.find((p) => p.id === pid);
              const card = roomState.finalCards?.find((c) => c.playerId === pid);
              return (
                <div key={pid} className="text-sm text-gray-600">
                  <strong>{player?.name}</strong>: {card?.role ?? "?"}
                </div>
              );
            })}
          </div>
        )}

        {/* Silenced notice */}
        {isSilenced && (
          <div className="bg-red-100 border border-red-300 rounded-xl px-4 py-3 mb-4 text-center">
            <p className="text-red-700 font-semibold text-sm">
              🤐 Shroud of Shame — you are silenced this round.
            </p>
          </div>
        )}

        {/* Non-silenced artifact notice */}
        {myArtifact && myArtifact.artifact !== "ShroudOfShame" && (
          <div className="bg-amber-100 border border-amber-300 rounded-xl px-4 py-3 mb-4">
            <p className="text-amber-800 font-semibold text-sm">
              🎭 Your artifact: {ARTIFACT_DEFINITIONS[myArtifact.artifact]?.name}
            </p>
            <p className="text-amber-700 text-xs mt-1">
              {ARTIFACT_DEFINITIONS[myArtifact.artifact]?.description}
            </p>
          </div>
        )}

        {isHost && (
          <button
            onClick={onEndDiscussion}
            className="w-full bg-gray-800 hover:bg-gray-700 active:scale-95 transition-all text-white font-bold py-4 rounded-xl text-lg mt-4"
          >
            End Discussion →
          </button>
        )}
      </div>
    </div>
  );
}
