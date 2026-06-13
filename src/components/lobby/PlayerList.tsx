import type { SerializablePlayer } from "~/server/store/types";

interface Props {
  players: SerializablePlayer[];
  myPlayerId: string;
  onKick?: (id: string) => void;
  isHost: boolean;
}

export default function PlayerList({ players, myPlayerId, onKick, isHost }: Props) {
  return (
    <div className="space-y-2">
      {players.map((p) => (
        <div
          key={p.id}
          className="flex items-center justify-between bg-indigo-900/50 border border-indigo-800 rounded-xl px-4 py-3"
        >
          <div className="flex items-center gap-3">
            <span
              className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                p.isConnected ? "bg-green-400" : "bg-gray-500"
              }`}
            />
            <span className="text-white font-medium">
              {p.name}
              {p.id === myPlayerId && (
                <span className="text-indigo-400 text-sm ml-1">(you)</span>
              )}
            </span>
            {p.isHost && (
              <span className="text-xs bg-amber-600/20 text-amber-400 border border-amber-600/30 px-2 py-0.5 rounded-full">
                host
              </span>
            )}
          </div>

          {isHost && p.id !== myPlayerId && onKick && (
            <button
              onClick={() => onKick(p.id)}
              className="text-red-500 hover:text-red-400 text-sm px-2 py-1 rounded active:scale-90 transition-all min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              ✕
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
