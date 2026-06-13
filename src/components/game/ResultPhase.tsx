import type { SerializableGameRoom, RoleType } from "~/server/store/types";
import { ROLE_DEFINITIONS, ARTIFACT_DEFINITIONS } from "~/server/game/roles";

const TEAM_COLOR: Record<string, string> = {
  village: "text-blue-400",
  werewolf: "text-red-400",
  tanner: "text-amber-400",
  none: "text-violet-400",
};

const WIN_BANNER: Record<string, { bg: string; text: string; emoji: string }> = {
  village: { bg: "bg-blue-600", text: "Village Wins!", emoji: "🏘" },
  werewolf: { bg: "bg-red-700", text: "Werewolves Win!", emoji: "🐺" },
  tanner: { bg: "bg-amber-600", text: "Tanner Wins!", emoji: "🪚" },
};

interface Props {
  roomState: SerializableGameRoom;
  myPlayerId: string;
  isHost: boolean;
  onPlayAgain: () => void;
}

export default function ResultPhase({ roomState, myPlayerId, isHost, onPlayAgain }: Props) {
  const winners = roomState.winners ?? [];
  const eliminated = roomState.eliminatedPlayerIds ?? [];

  return (
    <div className="min-h-screen bg-gray-900 px-4 py-8">
      <div className="w-full max-w-sm mx-auto space-y-5">
        {/* Winner banners */}
        {winners.map((w, i) => {
          const banner = WIN_BANNER[w.team] ?? { bg: "bg-gray-700", text: "Game Over", emoji: "🎭" };
          return (
            <div key={i} className={`${banner.bg} rounded-2xl px-4 py-5 text-center`}>
              <div className="text-4xl mb-2">{banner.emoji}</div>
              <h2 className="text-2xl font-bold text-white">{banner.text}</h2>
              <p className="text-white/80 text-sm mt-1">{w.message}</p>
            </div>
          );
        })}

        {/* Eliminations */}
        {eliminated.length > 0 ? (
          <div className="bg-gray-800 rounded-xl p-4">
            <p className="text-gray-400 text-xs uppercase tracking-wider mb-3">Eliminated</p>
            {eliminated.map((id) => {
              const p = roomState.players.find((pl) => pl.id === id);
              return (
                <div key={id} className="flex items-center gap-2 py-1">
                  <span className="text-red-500">☠</span>
                  <span className="text-white">{p?.name ?? id}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-gray-400 text-sm">No one was eliminated.</p>
          </div>
        )}

        {/* Final role reveal */}
        <div className="bg-gray-800 rounded-xl p-4">
          <p className="text-gray-400 text-xs uppercase tracking-wider mb-3">Final Roles</p>
          <div className="space-y-2">
            {roomState.players.map((p) => {
              const card = roomState.finalCards?.find((c) => c.playerId === p.id);
              const originalCard = card?.originalRole;
              const finalCard = card?.role;
              const isEliminated = eliminated.includes(p.id);
              const isMe = p.id === myPlayerId;
              const def = ROLE_DEFINITIONS.find((d) => d.type === finalCard);

              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between py-2 px-1 rounded-lg ${
                    isEliminated ? "opacity-50" : ""
                  } ${isMe ? "bg-gray-700/50" : ""}`}
                >
                  <div>
                    <span className="text-white font-medium">
                      {p.name}
                      {isMe && <span className="text-gray-400 text-xs ml-1">(you)</span>}
                    </span>
                    {isEliminated && (
                      <span className="text-red-500 text-xs ml-1">☠</span>
                    )}
                    {originalCard && originalCard !== finalCard && (
                      <div className="text-gray-500 text-xs">
                        started as: {originalCard}
                      </div>
                    )}
                  </div>
                  <span className={`font-semibold ${TEAM_COLOR[def?.team ?? "village"]}`}>
                    {finalCard}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Artifacts */}
        {roomState.assignedArtifacts && roomState.assignedArtifacts.length > 0 && (
          <div className="bg-gray-800 rounded-xl p-4">
            <p className="text-gray-400 text-xs uppercase tracking-wider mb-3">Artifacts</p>
            {roomState.assignedArtifacts.map(({ playerId, artifact }) => {
              const player = roomState.players.find((p) => p.id === playerId);
              const def = ARTIFACT_DEFINITIONS[artifact];
              return (
                <div key={playerId} className="py-1">
                  <span className="text-white font-medium">{player?.name}</span>
                  <span className="text-amber-400 text-sm ml-2">
                    {def?.name}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Play again */}
        {isHost && (
          <button
            onClick={onPlayAgain}
            className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl text-lg"
          >
            Play Again
          </button>
        )}
        {!isHost && (
          <p className="text-center text-gray-500 text-sm">
            Waiting for host to start another game...
          </p>
        )}
      </div>
    </div>
  );
}
