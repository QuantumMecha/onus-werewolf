import type { NextPage } from "next";
import { useRouter } from "next/router";
import { useState, useEffect, useRef } from "react";
import { useSession } from "~/hooks/useSession";
import { useSocket } from "~/hooks/useSocket";

const Home: NextPage = () => {
  const router = useRouter();
  const { playerId, lastLobbyCode, playerName, setPlayerName, setLastLobbyCode } =
    useSession();
  const { emit, roomState, error, isConnected } = useSocket(playerId || null);

  const [name, setName] = useState(playerName ?? "");
  const [joinCode, setJoinCode] = useState("");
  const [mode, setMode] = useState<"start" | "join">("start");
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState("");

  const handledCode = useRef<string | null>(null);

  // Pre-fill from URL ?code=
  useEffect(() => {
    const code = router.query.code as string | undefined;
    if (code) {
      setJoinCode(code.toUpperCase());
      setMode("join");
    }
  }, [router.query.code]);

  // Navigate when room:joined received
  useEffect(() => {
    if (roomState && handledCode.current !== roomState.code) {
      handledCode.current = roomState.code;
      setLastLobbyCode(roomState.code);
      void router.push(`/lobby/${roomState.code}`);
    }
  }, [roomState, router, setLastLobbyCode]);

  // Show socket errors
  useEffect(() => {
    if (error) {
      setLocalError(error);
      setLoading(false);
    }
  }, [error]);

  function validateName(): boolean {
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      setLocalError("Enter your name to continue.");
      return false;
    }
    if (trimmed.length > 20) {
      setLocalError("Name must be 20 characters or less.");
      return false;
    }
    return true;
  }

  function handleStart() {
    if (!validateName()) return;
    setLocalError("");
    setLoading(true);
    setPlayerName(name.trim());
    emit("room:create", { playerId, name: name.trim() });
  }

  function handleJoin() {
    if (!validateName()) return;
    const code = joinCode.trim().toUpperCase();
    if (!code || code.length !== 5) {
      setLocalError("Enter a valid 5-character lobby code.");
      return;
    }
    setLocalError("");
    setLoading(true);
    setPlayerName(name.trim());
    emit("room:join", { playerId, name: name.trim(), roomCode: code });
  }

  function handleRejoin() {
    if (!validateName()) return;
    if (!lastLobbyCode) return;
    setLocalError("");
    setLoading(true);
    setPlayerName(name.trim());
    emit("room:join", { playerId, name: name.trim(), roomCode: lastLobbyCode });
  }

  return (
    <div className="min-h-screen bg-indigo-950 flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm">
        {/* Title */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-1">🐺 ONUS Werewolf</h1>
          <p className="text-indigo-300 text-sm">One Night · Simultaneous · Werewolf</p>
        </div>

        {/* Name input */}
        <div className="mb-6">
          <label className="block text-indigo-200 text-sm font-medium mb-2">
            Your name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setLocalError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                mode === "join" ? handleJoin() : handleStart();
              }
            }}
            placeholder="Enter your name..."
            maxLength={20}
            className="w-full bg-indigo-900 text-white border border-indigo-700 rounded-xl px-4 py-3 text-lg placeholder-indigo-500 focus:outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
          />
        </div>

        {/* Rejoin banner */}
        {lastLobbyCode && (
          <button
            onClick={handleRejoin}
            disabled={loading || !isConnected}
            className="w-full mb-4 bg-amber-600 hover:bg-amber-500 active:scale-95 transition-all text-white font-semibold py-3 rounded-xl text-base disabled:opacity-50"
          >
            Rejoin lobby {lastLobbyCode}
          </button>
        )}

        {/* Mode tabs */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => { setMode("start"); setLocalError(""); }}
            className={`flex-1 py-2 rounded-lg font-medium transition-colors ${
              mode === "start"
                ? "bg-indigo-600 text-white"
                : "bg-indigo-900 text-indigo-400 hover:bg-indigo-800"
            }`}
          >
            New Game
          </button>
          <button
            onClick={() => { setMode("join"); setLocalError(""); }}
            className={`flex-1 py-2 rounded-lg font-medium transition-colors ${
              mode === "join"
                ? "bg-indigo-600 text-white"
                : "bg-indigo-900 text-indigo-400 hover:bg-indigo-800"
            }`}
          >
            Join Game
          </button>
        </div>

        {mode === "start" ? (
          <button
            onClick={handleStart}
            disabled={loading || !isConnected}
            className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl text-lg disabled:opacity-50"
          >
            {loading ? "Creating..." : "Start New Game"}
          </button>
        ) : (
          <div className="space-y-3">
            <input
              type="text"
              value={joinCode}
              onChange={(e) =>
                setJoinCode(e.target.value.toUpperCase().slice(0, 5))
              }
              onKeyDown={(e) => e.key === "Enter" && handleJoin()}
              placeholder="Lobby code (e.g. ABC23)"
              className="w-full bg-indigo-900 text-white border border-indigo-700 rounded-xl px-4 py-3 text-lg text-center tracking-widest font-mono placeholder-indigo-500 focus:outline-none focus:border-indigo-400 uppercase"
              maxLength={5}
            />
            <button
              onClick={handleJoin}
              disabled={loading || !isConnected}
              className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl text-lg disabled:opacity-50"
            >
              {loading ? "Joining..." : "Join Game"}
            </button>
          </div>
        )}

        {/* Error */}
        {localError && (
          <p className="mt-4 text-red-400 text-sm text-center">{localError}</p>
        )}

        {!isConnected && (
          <p className="mt-4 text-indigo-400 text-xs text-center">Connecting to server...</p>
        )}
      </div>
    </div>
  );
};

export default Home;
