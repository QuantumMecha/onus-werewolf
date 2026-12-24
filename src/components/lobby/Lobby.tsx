import { Check, Copy, Crown, LogOut, Minus, Plus, UserX, WifiOff } from "lucide-react";
import { useRouter } from "next/router";
import { useState } from "react";
import { MAX_PLAYERS, deckProblems } from "~/server/game/roles";
import { cn } from "~/lib/cn";
import { useTable } from "~/hooks/useGame";
import { Button } from "~/components/ui";
import { DeckPicker } from "./DeckPicker";

export function Lobby() {
  const router = useRouter();
  const { room, me, isHost, emit, leave, say } = useTable();
  const [copied, setCopied] = useState(false);
  const { players } = room;

  const offline = players.find((p) => !p.isConnected);
  const problem =
    deckProblems(room.selectedRoles, players.length, room.cardsEach)[0] ??
    (offline ? `${offline.name} is offline. Wait, or remove them` : null);

  async function invite() {
    const link = `${window.location.origin}/?code=${room.code}`;
    try {
      // Phones get their own share sheet
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: "One Night Werewolf", url: link });
        return;
      }
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      if ((e as Error).name !== "AbortError") say(`Share this code: ${room.code}`);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-32 pt-6 lg:pt-10">
      <header className="mb-5 flex items-center justify-between gap-3">
        <div className="on-sky">
          <p className="font-bold text-lamp-light">Game code</p>
          <h1 className="text-5xl font-extrabold leading-none tracking-[0.12em] [font-variant-numeric:lining-nums]" data-testid="code">{room.code}</h1>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => void invite()}>
            {copied ? <Check size={18} /> : <Copy size={18} />}
            {copied ? "Copied" : "Invite"}
          </Button>
          <Button
            aria-label="Leave"
            className="px-4"
            onClick={() => {
              leave();
              void router.push("/");
            }}
          >
            <LogOut size={18} />
          </Button>
        </div>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[340px_1fr]">
        <section className="panel p-4 sm:p-6">
          <h2 className="font-title text-3xl font-bold leading-none">Players</h2>
          <p className="mt-1 text-bone-dim">
            {players.length} here, room for {MAX_PLAYERS}. This is also the order you sit in.
          </p>
          <ul className="mt-4 space-y-2" data-testid="players">
            {players.map((p) => (
              <li key={p.id} className="flex min-h-12 animate-rise items-center gap-2 rounded-xl bg-ink-950/50 pl-4 pr-1">
                <span className="truncate text-lg font-bold">{p.name}</span>
                {p.id === me && <span className="text-bone-dim">you</span>}
                {p.isHost && <Crown size={16} className="text-lamp-light" aria-label="host" />}
                {!p.isConnected && (
                  <span className="flex items-center gap-1 text-sm text-blood-light">
                    <WifiOff size={14} /> offline
                  </span>
                )}
                {isHost && p.id !== me && (
                  <button
                    type="button"
                    aria-label={`Remove ${p.name}`}
                    onClick={() => emit("room:kick", { targetPlayerId: p.id })}
                    className="ml-auto grid h-11 w-11 place-items-center rounded-lg text-bone-dim hover:text-blood-light"
                  >
                    <UserX size={18} />
                  </button>
                )}
              </li>
            ))}
          </ul>

          <div className="mt-6 flex items-center justify-between">
            <p>
              <b>Time to talk</b>
              <br />
              <span className="text-bone-dim">
                {room.discussionMinutes} minute{room.discussionMinutes === 1 ? "" : "s"}
              </span>
            </p>
            {isHost && (
              <div className="flex gap-2">
                {([[-1, Minus, "Less time"], [1, Plus, "More time"]] as const).map(([by, Sign, label]) => (
                  <Button
                    key={by}
                    aria-label={label}
                    className="px-3.5"
                    disabled={room.discussionMinutes + by < 1 || room.discussionMinutes + by > 10}
                    onClick={() => emit("game:set-timer", { minutes: room.discussionMinutes + by })}
                  >
                    <Sign size={18} />
                  </Button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            <p>
              <b>Cards each</b>
              <br />
              <span className="leading-snug text-bone-dim">
                {room.cardsEach === 2 ? "Two each, four in the center" : "One each, three in the center"}
              </span>
            </p>
            {isHost && (
              <div className="flex gap-2">
                {([1, 2] as const).map((cards) => (
                  <Button
                    key={cards}
                    aria-label={cards === 1 ? "One card each" : "Two cards each"}
                    aria-pressed={room.cardsEach === cards}
                    className={cn("px-4", room.cardsEach === cards && "border-lamp-light bg-ink-600 ring-2 ring-lamp-light")}
                    onClick={() => emit("game:set-cards", { cards })}
                  >
                    {cards}
                  </Button>
                ))}
              </div>
            )}
          </div>
        </section>

        <DeckPicker />
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-ink-950 via-ink-950/85 to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-8">
        <div className="mx-auto max-w-md text-center">
          {isHost ? (
            <Button look="main" className="w-full disabled:opacity-100 disabled:brightness-[0.6]" disabled={!!problem} onClick={() => emit("room:start-game")}>
              {problem ?? "Deal the cards"}
            </Button>
          ) : (
            <p className="on-sky py-3 text-lg font-bold">Waiting for the host to start…</p>
          )}
        </div>
      </div>
    </div>
  );
}
