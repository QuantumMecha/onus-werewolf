import { useEffect, useCallback } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import type { NextPage } from "next";
import type { NightAction } from "~/server/store/types";

import { useSession } from "~/hooks/useSession";
import { useSocket } from "~/hooks/useSocket";

import PlayerList from "~/components/lobby/PlayerList";
import RoleSelector from "~/components/lobby/RoleSelector";
import NightPhase from "~/components/game/NightPhase";
import NightResult from "~/components/game/NightResult";
import DayPhase from "~/components/game/DayPhase";
import VotePhase from "~/components/game/VotePhase";
import ResultPhase from "~/components/game/ResultPhase";
import RolesModal from "~/components/game/RolesModal";

const LobbyPage: NextPage = () => {
  const router = useRouter();
  const { code } = router.query;
  const roomCode = typeof code === "string" ? code.toUpperCase() : null;

  const { playerId, playerName, setLastLobbyCode } = useSession();

  const {
    roomState,
    nightResult,
    myRole,
    doppelgangerViewedRole,
    witchCenterCard,
    submissionsCount,

    error,
    wasKicked,
    emit,
  } = useSocket(playerId ?? null);

  // Join room once we have playerId + code
  useEffect(() => {
    if (!playerId || !roomCode || !playerName) return;
    emit("room:join", { playerId, name: playerName, roomCode });
  }, [playerId, roomCode, playerName, emit]);

  // Persist lobby code for rejoin
  useEffect(() => {
    if (roomCode) setLastLobbyCode(roomCode);
  }, [roomCode, setLastLobbyCode]);

  const isHost = roomState?.hostId === playerId;

  const handleKick = useCallback(
    (targetId: string) => emit("room:kick", { targetPlayerId: targetId }),
    [emit]
  );
  const handleSetRoles = useCallback(
    (roles: string[]) => emit("room:set-roles", { roles }),
    [emit]
  );
  const handleSetTimer = useCallback(
    (minutes: number) => emit("game:set-timer", { minutes }),
    [emit]
  );
  const handleStartGame = useCallback(() => emit("room:start-game", {}), [emit]);
  const handleNightAction = useCallback(
    (action: NightAction) => emit("game:night-action", { action }),
    [emit]
  );
  const handleDoppelgangerSubAction = useCallback(
    (action: NightAction) => emit("game:doppelganger-sub-action", { action }),
    [emit]
  );
  const handleWitchPeek = useCallback(
    (centerIndex: 0 | 1 | 2) => emit("game:night-action", { action: { type: "view-center", centerIndex } }),
    [emit]
  );
  const handleStartDay = useCallback(() => emit("game:start-day", {}), [emit]);
  const handleEndDiscussion = useCallback(() => emit("game:end-discussion", {}), [emit]);
  const handleVote = useCallback(
    (targetId: string | null) => emit("game:vote", { targetId }),
    [emit]
  );
  const handlePlayAgain = useCallback(() => emit("game:reset", {}), [emit]);

  // --- Kick screen ---
  if (wasKicked) {
    return (
      <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center px-4 text-center">
        <div className="text-5xl mb-4">🚪</div>
        <h2 className="text-2xl font-bold text-white mb-2">You were kicked</h2>
        <p className="text-gray-400 mb-8">The host removed you from this game.</p>
        <button
          onClick={() => router.push("/")}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 px-8 rounded-xl"
        >
          Back to Home
        </button>
      </div>
    );
  }

  // --- Error screen ---
  if (error) {
    return (
      <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center px-4 text-center">
        <div className="text-5xl mb-4">⚠️</div>
        <h2 className="text-2xl font-bold text-white mb-2">Error</h2>
        <p className="text-gray-400 mb-8">{error}</p>
        <button
          onClick={() => router.push("/")}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 px-8 rounded-xl"
        >
          Back to Home
        </button>
      </div>
    );
  }

  // --- Missing name: redirect home ---
  if (!playerName && !roomState) {
    return (
      <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center px-4 text-center">
        <div className="text-5xl mb-4">🔄</div>
        <p className="text-indigo-300 mb-6">Loading session...</p>
        <button
          onClick={() => router.push(`/?code=${roomCode ?? ""}`)}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 px-8 rounded-xl"
        >
          Enter Your Name
        </button>
      </div>
    );
  }

  // --- Connecting screen ---
  if (!roomState) {
    return (
      <div className="min-h-screen bg-indigo-950 flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">🌙</div>
          <p className="text-indigo-300">Connecting...</p>
        </div>
      </div>
    );
  }

  const phase = roomState.phase;

  const showRolesButton = phase !== "vote" && roomState.selectedRoles.length > 0;

  return (
    <>
      <Head>
        <title>ONUS Werewolf — {roomCode}</title>
      </Head>

      {/* ── Floating Roles button (all phases except vote) ── */}
      {showRolesButton && (
        <div className="fixed top-4 right-4 z-40">
          <RolesModal selectedRoles={roomState.selectedRoles} />
        </div>
      )}

      {/* ── LOBBY ── */}
      {phase === "lobby" && (
        <div className="min-h-screen bg-gray-900 px-4 py-6">
          <div className="w-full max-w-sm mx-auto space-y-6">
            {/* Header */}
            <div className="text-center">
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-1">Room Code</p>
              <h1 className="text-4xl font-bold text-white tracking-widest">{roomCode}</h1>
              <p className="text-gray-500 text-xs mt-1">Share this code to invite players</p>
            </div>

            {/* Share link */}
            <button
              onClick={() => {
                const url = `${window.location.origin}/?code=${roomCode}`;
                void navigator.clipboard.writeText(url);
              }}
              className="w-full border border-gray-700 bg-gray-800 text-gray-400 text-sm py-3 rounded-xl hover:bg-gray-750 active:scale-95 transition-all"
            >
              📋 Copy invite link
            </button>

            {/* Players */}
            <div>
              <p className="text-gray-400 text-xs uppercase tracking-wider mb-2">
                Players ({roomState.players.length})
              </p>
              <PlayerList
                players={roomState.players}
                myPlayerId={playerId ?? ""}
                isHost={isHost}
                onKick={handleKick}
              />
            </div>

            {/* Role Selector */}
            <RoleSelector
              selectedRoles={roomState.selectedRoles}
              playerCount={roomState.players.length}
              isHost={isHost}
              discussionMinutes={roomState.discussionMinutes ?? 5}
              onSetRoles={handleSetRoles}
              onSetTimer={handleSetTimer}
            />

            {/* Start Game */}
            {isHost && (() => {
              const sel = roomState.selectedRoles;
              const required = roomState.players.length + 3;
              const masonCount = sel.filter((r) => r === "Mason").length;
              const hasWerewolf = sel.some((r) =>
                ["Werewolf", "AlphaWolf", "MysticWolf", "DreamWolf"].includes(r)
              );
              const groobCount = sel.filter((r) => r === "Groob").length;
              const zerbCount = sel.filter((r) => r === "Zerb").length;
              const syntheticAlienCount = sel.filter((r) => r === "SyntheticAlien").length;
              const alienCount = sel.filter((r) => r === "Alien").length;
              const canStart =
                sel.length === required &&
                hasWerewolf &&
                masonCount !== 1 &&
                groobCount === zerbCount &&
                (syntheticAlienCount === 0 || alienCount > 0);
              return (
                <button
                  onClick={handleStartGame}
                  disabled={!canStart}
                  className="w-full bg-green-600 hover:bg-green-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl text-lg disabled:opacity-40"
                >
                  Start Game
                </button>
              );
            })()}
            {!isHost && (
              <p className="text-center text-gray-500 text-sm">
                Waiting for host to start the game...
              </p>
            )}
          </div>
        </div>
      )}

      {/* ── NIGHT ACTION ── */}
      {phase === "night-action" && (
        <NightPhase
          roomState={roomState}
          myPlayerId={playerId ?? ""}
          myRole={myRole}
          submissionsCount={submissionsCount}
          doppelgangerViewedRole={doppelgangerViewedRole}
          witchCenterCard={witchCenterCard}
          onNightAction={handleNightAction}
          onDoppelgangerSubAction={handleDoppelgangerSubAction}
          onWitchPeek={handleWitchPeek}
        />
      )}

      {/* ── NIGHT RESULT ── */}
      {phase === "night-result" && nightResult && (
        <NightResult
          result={nightResult}
          isHost={isHost}
          players={roomState.players}
          myPlayerId={playerId ?? ""}
          onContinue={handleStartDay}
        />
      )}
      {phase === "night-result" && !nightResult && (
        <div className="min-h-screen bg-indigo-950 flex items-center justify-center">
          <p className="text-indigo-300">Waiting for night results...</p>
        </div>
      )}

      {/* ── DAY ── */}
      {phase === "day" && (
        <DayPhase
          roomState={roomState}
          myPlayerId={playerId ?? ""}
          isHost={isHost}
          myRole={myRole}
          onEndDiscussion={handleEndDiscussion}
        />
      )}

      {/* ── VOTE ── */}
      {phase === "vote" && (
        <VotePhase
          roomState={roomState}
          myPlayerId={playerId ?? ""}
          onVote={handleVote}
        />
      )}

      {/* ── RESULT ── */}
      {phase === "result" && (
        <ResultPhase
          roomState={roomState}
          myPlayerId={playerId ?? ""}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
        />
      )}
    </>
  );
};

export default LobbyPage;
