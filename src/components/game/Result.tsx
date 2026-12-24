import { ChevronLeft, ChevronRight, Pause, Play, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import { ARTIFACT_DEFINITIONS, getRoleDefinition } from "~/server/game/roles";
import { ownerOf } from "~/server/game/places";
import type { ResultState, RoleType } from "~/server/store/types";
import { useTable } from "~/hooks/useGame";
import { cn } from "~/lib/cn";
import { centerSlot, placeSlot } from "~/lib/layout";
import { list } from "~/lib/list";
import { Icon, RoleToken } from "~/components/Card";
import { Pages } from "~/components/Pages";
import { Table, type TableCard } from "~/components/Table";
import { Button } from "~/components/ui";
import { applyMoves } from "./Morning";
import { Stage } from "./Stage";

/** When each part of the ending shows, in ms. The sky changes along with the winners. */
export const REVEAL_CARDS_AT = 2600;
export const REVEAL_WINNERS_AT = 4400;

type Tab = "end" | "votes" | "night";

export function Result() {
  const { room } = useTable();
  const result = room.result!;
  const [stage, setStage] = useState<"votes" | "cards" | "done">("votes");
  const [tab, setTab] = useState<Tab>("end");

  useEffect(() => {
    const a = setTimeout(() => setStage("cards"), REVEAL_CARDS_AT);
    const b = setTimeout(() => setStage("done"), REVEAL_WINNERS_AT);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);

  if (stage === "done" && tab === "night") {
    return <Replay result={result} tabs={<Tabs tab={tab} setTab={setTab} />} />;
  }
  return <Ending result={result} stage={stage} tab={tab} setTab={setTab} />;
}

function Ending({
  result,
  stage,
  tab,
  setTab,
}: {
  result: ResultState;
  stage: "votes" | "cards" | "done";
  tab: Tab;
  setTab: (tab: Tab) => void;
}) {
  const { room, me, nameOf } = useTable();
  const mine = result.outcomes.find((o) => o.playerId === me);
  const dead = result.eliminated.map((e) => e.playerId);

  const cards: TableCard[] = [
    ...result.finalPlayers.map(({ place, card }) => ({ slot: placeSlot(place), card })),
    ...result.finalCenter.map((card, i) => ({ slot: centerSlot(i), card })),
  ].map(({ slot, card }) => ({
    key: card.id,
    slot,
    role: stage === "votes" ? null : card.role,
    as: card.as,
  }));

  const votesFor = (id: string) => result.votes.filter((v) => v.targetId === id).length;
  const showVotes = stage === "votes" || tab === "votes";
  const deaths = dead.length
    ? `${list(dead.map(nameOf))} ${dead.length === 1 && dead[0] !== me ? "is" : "are"} dead`
    : "Nobody died";

  return (
    <Stage
      title={stage === "votes" ? "The vote" : <span className={cn(stage === "done" && "low:hidden")}>The end</span>}
      aside={stage === "done" && <PlayAgainOnTop />}
      table={
        <Table
          cards={cards}
          dead={stage === "votes" ? [] : dead}
          shielded={room.shieldedPlaces}
          artifacts={room.artifactPlayerIds}
          arrows={
            showVotes
              ? result.votes.flatMap((v) => (v.targetId ? [{ from: v.voterId, to: v.targetId }] : []))
              : undefined
          }
          notes={
            showVotes
              ? Object.fromEntries(
                  room.players
                    .filter((p) => votesFor(p.id))
                    .map((p) => [
                      p.id,
                      <span key={p.id} className="animate-pop whitespace-nowrap rounded-full bg-blood px-2 text-sm font-bold text-white" style={{ animationDelay: "1.2s" }}>
                        {votesFor(p.id)} vote{votesFor(p.id) === 1 ? "" : "s"}
                      </span>,
                    ])
                )
              : {}
          }
        />
      }
    >
      {stage === "votes" && <p className="py-6 text-center font-title text-3xl">Everybody points…</p>}
      {stage === "cards" && <p className="animate-pop py-6 text-center font-title text-3xl font-bold">{deaths}</p>}
      {stage === "done" && (
        <>
          <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
            {mine && (
              <p
                className={cn(
                  "flex animate-pop items-center gap-2 whitespace-nowrap rounded-full px-4 py-0.5 text-lg font-bold low:px-3 low:text-base",
                  mine.won ? "bg-lamp-light text-ink-950" : "bg-ink-600 text-bone"
                )}
              >
                {mine.won && <Trophy size={18} />}
                {mine.won ? "You win!" : "You lose"}
              </p>
            )}
            <h2 className="animate-rise font-title text-3xl font-bold leading-none low:text-2xl">{result.headline}</h2>
          </div>
          <Tabs tab={tab} setTab={setTab} />
          {tab === "votes" ? (
            <VoteList result={result} />
          ) : (
            <Outcomes result={result} summary={`${deaths}. ${result.detail}`} />
          )}
          <PlayAgain />
        </>
      )}
    </Stage>
  );
}

function Tabs({ tab, setTab }: { tab: Tab; setTab: (tab: Tab) => void }) {
  const names: Record<Tab, string> = { end: "Who won", votes: "Votes", night: "The night" };
  return (
    <div role="tablist" className="mb-3 mt-2.5 grid shrink-0 grid-cols-3 gap-1 first:mt-0 low:mb-2 low:mt-2 rounded-xl bg-ink-950/70 p-1">
      {(Object.keys(names) as Tab[]).map((t) => (
        <button
          key={t}
          type="button"
          role="tab"
          aria-selected={t === tab}
          onClick={() => setTab(t)}
          className={cn("min-h-10 rounded-lg font-bold transition low:min-h-9", t === tab ? "bg-ink-600 text-bone" : "text-bone-dim hover:text-bone")}
        >
          {names[t]}
        </button>
      ))}
    </div>
  );
}

function Outcomes({ result, summary }: { result: ResultState; summary: string }) {
  const { nameOf } = useTable();
  const outcomes = [...result.outcomes].sort((a, b) => Number(b.won) - Number(a.won));
  const names = (roles: RoleType[]) => roles.map((r) => getRoleDefinition(r).name);
  const cardsOf = (from: ResultState["finalPlayers"], id: string) =>
    from.filter((c) => ownerOf(c.place) === id).map(({ card }) => card);

  return (
    <Pages>
      <p className="leading-snug text-bone-dim">{summary}</p>
      {outcomes.map((o) => {
        const dealt = cardsOf(result.dealtPlayers, o.playerId).map((c) => c.role);
        const final = cardsOf(result.finalPlayers, o.playerId).map((c) => c.as ?? c.role);
        // The bitten and the ones with a strong artifact aren't what their cards say
        const now = final.includes(o.role) ? final : [o.role];
        const artifact = result.artifacts.find((a) => a.playerId === o.playerId)?.artifact;
        const died = result.eliminated.find((e) => e.playerId === o.playerId);
        return (
          <div key={o.playerId} className="flex items-center gap-3">
            <RoleToken role={o.role} />
            <div className="min-w-0 flex-1 leading-snug">
              <p className="font-bold">
                {nameOf(o.playerId)}
                {died && <Icon name="skull" className="ml-1.5 inline h-4 w-4 align-[-2px] text-blood-light" />}
                <span className="font-medium text-bone-dim"> {names(now).join(" and ")}</span>
              </p>
              <p className="text-bone-dim">
                {died?.cause === "hunter" && "Shot by the Hunter. "}
                {o.reason}.
                {[...dealt].sort().join() !== [...now].sort().join() && ` Dealt the ${names(dealt).join(" and the ")}.`}
                {artifact && ` Had the ${ARTIFACT_DEFINITIONS[artifact].name}.`}
              </p>
            </div>
            {o.won && <Trophy size={22} className="shrink-0 text-lamp-light" aria-label="won" />}
          </div>
        );
      })}
    </Pages>
  );
}

function VoteList({ result }: { result: ResultState }) {
  const { nameOf } = useTable();
  return (
    <Pages className="gap-1.5">
      {result.votes.map((v) => (
        <p key={v.voterId}>
          <b>{nameOf(v.voterId)}</b>{" "}
          <span className="text-bone-dim">{v.targetId ? "voted for" : "didn't vote in time"}</span>{" "}
          <b>{v.targetId && nameOf(v.targetId).replace(/^You$/, "you")}</b>
        </p>
      ))}
    </Pages>
  );
}

function PlayAgain() {
  const { isHost, emit } = useTable();
  return isHost ? (
    <Button look="main" className="mt-3 w-full shrink-0 low:hidden" onClick={() => emit("game:reset")}>
      Play again
    </Button>
  ) : (
    <p className="mt-3 text-center text-bone-dim low:hidden">The host can start another game.</p>
  );
}

/** On a low screen the button goes next to the title, so the panel has more room. */
function PlayAgainOnTop() {
  const { isHost, emit } = useTable();
  if (!isHost) return null;
  return (
    <Button
      look="main"
      className="hidden min-h-11 whitespace-nowrap px-4 py-1 text-base low:inline-flex"
      onClick={() => emit("game:reset")}
    >
      Play again
    </Button>
  );
}

/** The whole night, one role after another, with every card face up. */
function Replay({ result, tabs }: { result: ResultState; tabs: React.ReactNode }) {
  const log = result.nightLog;
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const event = step > 0 ? log[step - 1] : undefined;

  useEffect(() => {
    if (!playing) return;
    if (step >= log.length) return setPlaying(false);
    const t = setTimeout(() => setStep(step + 1), step === 0 ? 1200 : 2600);
    return () => clearTimeout(t);
  }, [playing, step, log.length]);

  const dealt: TableCard[] = [
    ...result.dealtPlayers.map(({ place, card }) => ({ key: card.id, slot: placeSlot(place), role: card.role })),
    ...result.dealtCenter.map((card, i) => ({ key: card.id, slot: centerSlot(i), role: card.role })),
  ];
  const cards = log.slice(0, step).reduce((c, e) => applyMoves(c, e.moves), dealt);
  const go = (to: number) => {
    setPlaying(false);
    setStep(Math.max(0, Math.min(log.length, to)));
  };

  return (
    <Stage
      title={<span className="low:hidden">The night</span>}
      aside={<PlayAgainOnTop />}
      table={
        <Table
          cards={cards}
          lit={event ? [...event.looked, ...event.moves.map((m) => m.to)] : []}
          notes={
            event
              ? {
                  [event.actorId]: (
                    <span key={step} className="animate-pop whitespace-nowrap rounded-full bg-moss px-2 text-sm font-bold text-ink-950">
                      {getRoleDefinition(event.role).name}
                    </span>
                  ),
                }
              : {}
          }
        />
      }
    >
      {tabs}
      <div className="flex min-h-[4rem] items-center gap-3" key={step}>
        {event && <RoleToken role={event.role} />}
        <p className={cn("animate-rise text-lg font-bold leading-snug", event?.blocked && "text-blood-light")}>
          {event ? `${event.text}.` : "This is how the cards were dealt."}
        </p>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <Button aria-label="Back" className="px-4" disabled={step === 0} onClick={() => go(step - 1)}>
          <ChevronLeft />
        </Button>
        <Button
          className="flex-1"
          onClick={() => {
            if (step >= log.length) setStep(0);
            setPlaying(!playing);
          }}
        >
          {playing ? <Pause size={18} /> : <Play size={18} />}
          {playing ? "Pause" : step >= log.length ? "Watch again" : "Play"}
        </Button>
        <Button aria-label="Forward" className="px-4" disabled={step >= log.length} onClick={() => go(step + 1)}>
          <ChevronRight />
        </Button>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink-950">
        <div className="h-full bg-lamp transition-[width] duration-500" style={{ width: `${(step / Math.max(1, log.length)) * 100}%` }} />
      </div>
      <PlayAgain />
    </Stage>
  );
}
