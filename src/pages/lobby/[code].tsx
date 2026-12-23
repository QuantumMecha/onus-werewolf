import type { NextPage } from "next";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect } from "react";
import type { GamePhase } from "~/server/store/types";
import { useGame } from "~/hooks/useGame";
import { Day, Vote } from "~/components/game/Day";
import { Morning } from "~/components/game/Morning";
import { Night } from "~/components/game/Night";
import { PhaseBanner } from "~/components/game/PhaseBanner";
import { Result } from "~/components/game/Result";
import { Lobby } from "~/components/lobby/Lobby";

const SCREENS: Record<GamePhase, React.ComponentType> = {
  lobby: Lobby,
  "night-action": Night,
  "night-result": Morning,
  day: Day,
  vote: Vote,
  result: Result,
};

const GamePage: NextPage = () => {
  const router = useRouter();
  const { session, connected, room, mine, joinError, join } = useGame();
  const code = typeof router.query.code === "string" ? router.query.code.toUpperCase() : null;
  const seated = room?.code === code;

  // Opened by link, or reloaded: take a seat. New here? Then ask for a name first
  useEffect(() => {
    if (!code || !connected || !session.playerId || seated || joinError) return;
    if (session.name) join(code, session.name);
    else void router.replace(`/?code=${code}`);
  }, [code, connected, session.playerId, seated, joinError]);

  if (!room || !mine || !seated) {
    return (
      <main className="on-sky grid min-h-dvh place-items-center p-6 text-center">
        {joinError ? (
          <div className="panel max-w-sm p-8">
            <h1 className="font-title text-4xl font-bold">{joinError}</h1>
            <Link href="/" className="mt-5 inline-block rounded-xl bg-lamp px-6 py-3 text-lg font-bold text-ink-950">
              Back to the start
            </Link>
          </div>
        ) : (
          <p className="font-title text-3xl">Finding your seat…</p>
        )}
      </main>
    );
  }

  const Screen = SCREENS[room.phase];
  return (
    <>
      <Screen />
      <PhaseBanner phase={room.phase} />
      {!connected && (
        <p className="fixed inset-x-0 top-0 z-50 bg-blood py-1.5 text-center font-bold text-white">
          Lost the connection. Trying again…
        </p>
      )}
    </>
  );
};

export default GamePage;
