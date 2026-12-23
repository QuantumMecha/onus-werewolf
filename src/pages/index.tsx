import type { NextPage } from "next";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { useGame } from "~/hooks/useGame";
import { useDevSetup } from "~/hooks/useDevSetup";
import { Icon } from "~/components/Card";
import { Button } from "~/components/ui";

const Home: NextPage = () => {
  const router = useRouter();
  const { session, room, connected, joinError, create, join } = useGame();
  const [typedName, setTypedName] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const name = typedName ?? session.name;
  const invited = typeof router.query.code === "string" ? router.query.code.toUpperCase() : null;

  useDevSetup();

  useEffect(() => {
    if (!invited) return;
    setCode(invited);
    setJoining(true);
  }, [invited]);

  useEffect(() => setProblem(joinError), [joinError]);

  // Sitting at a table: go there
  useEffect(() => {
    if (!room) return;
    void router.replace({
      pathname: `/lobby/${room.code}`,
      query: session.devPlayer ? { devPlayer: session.devPlayer } : {},
    });
  }, [room?.code]);

  function go(action: (name: string) => void) {
    if (!name.trim()) return setProblem("What's your name?");
    setProblem(null);
    action(name.trim());
  }

  function submitCode(value: string) {
    if (value.length !== 5) return setProblem("A game code has 5 letters");
    go((n) => join(value, n));
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-5 py-10">
      <header className="on-sky animate-rise text-center">
        <Icon name="wolf" className="mx-auto h-24 w-24 text-bone drop-shadow-[0_4px_12px_rgb(7_10_23/0.8)]" />
        <h1 className="mt-2 font-title text-6xl font-bold leading-[0.85] sm:text-8xl">
          One Night
          <br />
          Werewolf
        </h1>
        <p className="mx-auto mt-4 max-w-xs text-xl leading-snug">
          Everybody acts at once. Nobody knows what happened until morning.
        </p>
      </header>

      <form
        className="panel w-full max-w-sm animate-rise p-5"
        style={{ animationDelay: "0.12s" }}
        onSubmit={(e) => {
          e.preventDefault();
          if (joining) submitCode(code);
          else go(create);
        }}
      >
        <label className="font-bold" htmlFor="name">
          Your name
        </label>
        <input
          id="name"
          value={name}
          onChange={(e) => {
            setTypedName(e.target.value);
            setProblem(null);
          }}
          maxLength={16}
          autoComplete="nickname"
          className="mt-1.5 w-full rounded-xl border border-white/20 bg-ink-950/70 px-4 py-3 text-xl font-bold focus:border-lamp-light focus:outline-none"
        />

        {joining && (
          <div className="mt-4 animate-rise">
            <label className="font-bold" htmlFor="code">
              Game code
            </label>
            <input
              id="code"
              value={code}
              onChange={(e) => {
                const value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5);
                setCode(value);
                setProblem(null);
              }}
              autoComplete="off"
              autoCapitalize="characters"
              autoFocus={!invited}
              className="mt-1.5 w-full rounded-xl border border-white/20 bg-ink-950/70 px-4 py-3 text-center text-3xl font-bold uppercase tracking-[0.3em] [font-variant-numeric:lining-nums] focus:border-lamp-light focus:outline-none"
            />
          </div>
        )}

        {problem && (
          <p role="alert" className="mt-3 animate-shake font-bold text-blood-light">
            {problem}
          </p>
        )}

        <div className="mt-5 grid gap-3">
          {joining ? (
            <>
              <Button type="submit" look="main" disabled={!connected}>
                Join game
              </Button>
              <Button onClick={() => { setJoining(false); setProblem(null); }}>Back</Button>
            </>
          ) : (
            <>
              <Button type="submit" look="main" disabled={!connected}>
                New game
              </Button>
              <Button onClick={() => { setJoining(true); setProblem(null); }}>Join a game</Button>
              {session.lastCode && (
                <Button disabled={!connected} onClick={() => go((n) => join(session.lastCode!, n))}>
                  Back to game {session.lastCode}
                </Button>
              )}
            </>
          )}
        </div>
        {!connected && <p className="mt-3 text-center text-bone-dim">Connecting…</p>}
      </form>

      <footer className="on-sky text-center text-sm">
        Icons from{" "}
        <a className="underline" href="https://game-icons.net">
          game-icons.net
        </a>{" "}
        (CC BY 3.0)
      </footer>
    </main>
  );
};

export default Home;
