import type { NextPage } from "next";
import { useRouter } from "next/router";
import { useState, useEffect, useRef } from "react";
import { useSession } from "~/hooks/useSession";
import { useSocket } from "~/hooks/useSocket";

const Home: NextPage = () => {
  const router = useRouter();
  const { playerId, lastLobbyCode, playerName, devNum, setPlayerName, setLastLobbyCode } =
    useSession();
  const { emit, roomState, error, isConnected } = useSocket(playerId || null);

  const [name, setName] = useState(playerName ?? "");
  const [joinCode, setJoinCode] = useState("");
  const [mode, setMode] = useState<"start" | "join">("start");
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState("");

  const handledCode = useRef<string | null>(null);
  const devSetupDone = useRef(false);

  // devNum comes from useSession (set client-side after hydration).
  // Using it here avoids re-reading window.location.search independently.
  const devPlayer = devNum;

  // ── Dev auto-setup ──────────────────────────────────────────────────────────
  // Pre-fill the name field when devNum is known (after client mount).
  useEffect(() => {
    if (!devPlayer) return;
    setName(`Player ${devPlayer}`);
  }, [devPlayer]);

  // Once the socket is connected and we have a real playerId, fire once.
  useEffect(() => {
    if (!devPlayer || !isConnected || !playerId || devSetupDone.current) return;
    devSetupDone.current = true;

    const autoName = `Player ${devPlayer}`;
    setPlayerName(autoName);

    if (devPlayer === "1") {
      // Wait briefly so players 2+ can start listening on BroadcastChannel
      // before we create the room and broadcast the code.
      const t = setTimeout(() => {
        setLoading(true);
        emit("room:create", { playerId, name: autoName });
      }, 500);
      return () => clearTimeout(t);
    } else {
      // Check localStorage first — player 1 may have already created the room
      // (e.g. if this panel loaded slightly later).
      const existing = localStorage.getItem("dev_room_code");
      if (existing) {
        setLoading(true);
        emit("room:join", { playerId, name: autoName, roomCode: existing });
        return;
      }
      // Otherwise wait for player 1 to broadcast the code.
      const ch = new BroadcastChannel("onus_dev");
      ch.onmessage = (e: MessageEvent<{ type: string; code: string }>) => {
        if (e.data.type === "room_code") {
          setLoading(true);
          emit("room:join", { playerId, name: autoName, roomCode: e.data.code });
          ch.close();
        }
      };
      return () => ch.close();
    }
  }, [isConnected, playerId, devPlayer, emit, setPlayerName]);
  // ── End dev auto-setup ─────────────────────────────────────────────────────

  // Pre-fill from URL ?code=
  useEffect(() => {
    const code = router.query.code as string | undefined;
    if (code) {
      setJoinCode(code.toUpperCase());
      setMode("join");
    }
  }, [router.query.code]);

  // Navigate when room state received
  useEffect(() => {
    if (!roomState || handledCode.current === roomState.code) return;
    handledCode.current = roomState.code;
    setLastLobbyCode(roomState.code);

    // Dev player 1 shares the room code with the other panels.
    if (devPlayer === "1") {
      localStorage.setItem("dev_room_code", roomState.code);
      const ch = new BroadcastChannel("onus_dev");
      ch.postMessage({ type: "room_code", code: roomState.code });
      ch.close();
    }

    void router.push(
      devPlayer
        ? `/lobby/${roomState.code}?devPlayer=${devPlayer}`
        : `/lobby/${roomState.code}`
    );
  }, [roomState, router, setLastLobbyCode, devPlayer]);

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

  function handleJoin(code?: string) {
    if (!validateName()) return;
    const c = (code ?? joinCode).trim().toUpperCase();
    if (!c || c.length !== 5) {
      setLocalError("Enter a valid 5-character lobby code.");
      return;
    }
    setLocalError("");
    setLoading(true);
    setPlayerName(name.trim());
    emit("room:join", { playerId, name: name.trim(), roomCode: c });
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
        {lastLobbyCode && !devPlayer && (
          <button
            onClick={handleRejoin}
            disabled={loading || !isConnected}
            className="w-full mb-4 bg-amber-600 hover:bg-amber-500 active:scale-95 transition-all text-white font-semibold py-3 rounded-xl text-base disabled:opacity-50"
          >
            Rejoin lobby {lastLobbyCode}
          </button>
        )}

        {/* Action buttons */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={handleStart}
            disabled={loading || !isConnected}
            className={`flex-1 py-3 rounded-xl font-bold transition-all active:scale-95 disabled:opacity-50 ${
              mode === "start"
                ? "bg-indigo-600 text-white"
                : "bg-indigo-900 text-indigo-400 hover:bg-indigo-800"
            }`}
          >
            {loading && mode === "start" ? "Creating..." : "New Game"}
          </button>
          <button
            onClick={() => { setMode(mode === "join" ? "start" : "join"); setLocalError(""); }}
            disabled={loading}
            className={`flex-1 py-3 rounded-xl font-bold transition-all active:scale-95 disabled:opacity-50 ${
              mode === "join"
                ? "bg-indigo-600 text-white"
                : "bg-indigo-900 text-indigo-400 hover:bg-indigo-800"
            }`}
          >
            Join Game
          </button>
        </div>

        {/* Join code input — auto-submits on 5 chars or Enter */}
        {mode === "join" && !devPlayer && (
          <input
            type="text"
            value={joinCode}
            onChange={(e) => {
              const val = e.target.value.toUpperCase().slice(0, 5);
              setJoinCode(val);
              setLocalError("");
              if (val.length === 5) handleJoin(val);
            }}
            onKeyDown={(e) => e.key === "Enter" && handleJoin()}
            placeholder="Lobby code (e.g. ABC23)"
            disabled={loading}
            autoFocus
            className="w-full bg-indigo-900 text-white border border-indigo-700 rounded-xl px-4 py-3 text-lg text-center tracking-widest font-mono placeholder-indigo-500 focus:outline-none focus:border-indigo-400 uppercase disabled:opacity-50"
            maxLength={5}
          />
        )}

        {/* Loading indicator for dev auto-setup */}
        {devPlayer && loading && (
          <p className="mt-4 text-indigo-400 text-sm text-center">
            {devPlayer === "1" ? "Creating room..." : "Waiting for room..."}
          </p>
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
