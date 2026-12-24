import { useState } from "react";
import { ownerOf } from "~/server/game/places";
import { isAlien, isWerewolf } from "~/server/game/roles";
import { useTable } from "~/hooks/useGame";
import { clock, useCountdown } from "~/hooks/useCountdown";
import { cn } from "~/lib/cn";
import { centerSlot, placeSlot, slotsOf } from "~/lib/layout";
import { Table, faceDownCards } from "~/components/Table";
import { Button } from "~/components/ui";
import { Knowledge } from "./Knowledge";
import { Stage } from "./Stage";

function Timer({ end }: { end: number | null }) {
  const { clockOffset } = useTable();
  const left = useCountdown(end, clockOffset);
  if (left === null) return null;
  return (
    <span
      role="timer"
      className={cn(
        "inline-block font-title text-3xl font-bold tabular-nums leading-none sm:text-4xl",
        left <= 15 ? "animate-breathe text-blood-light" : "text-lamp-light"
      )}
    >
      {clock(left)}
    </span>
  );
}

/** What everybody can see on the table during the day: turned cards, shields, artifacts. */
function usePublicTable() {
  const { room } = useTable();
  return {
    shielded: room.shieldedPlaces,
    artifacts: room.artifactPlayerIds,
    cards: faceDownCards(room).map((c) => ({
      ...c,
      role:
        room.revealedPlaces.find((r) => placeSlot(r.place) === c.slot)?.role ??
        room.revealedCenter.find((r) => centerSlot(r.index) === c.slot)?.role,
    })),
  };
}

export function Day() {
  const { room, isHost, emit } = useTable();
  return (
    <Stage title="Day" aside={<Timer end={room.discussionEndTime} />} table={<Table {...usePublicTable()} />}>
      <Knowledge>
        <p className="leading-snug text-bone-dim">
          Talk it over. Say what you did, or lie about it. When the time is up, everybody votes.
        </p>
      </Knowledge>
      {isHost && (
        <Button look="main" className="mt-3 w-full" onClick={() => emit("game:end-discussion")}>
          Vote now
        </Button>
      )}
    </Stage>
  );
}

export function Vote() {
  const { room, mine, me, nameOf, emit } = useTable();
  const [target, setTarget] = useState<string | null>(null);
  const table = usePublicTable();
  const voted = mine.hasVoted;
  const twoDie = room.selectedRoles.some(isWerewolf) && room.selectedRoles.some(isAlien);

  return (
    <Stage
      title="Vote"
      aside={<Timer end={room.voteEndTime} />}
      table={
        <Table
          {...table}
          pickable={room.players.filter((p) => p.id !== me).flatMap((p) => slotsOf(p.id, room.cardsEach))}
          picked={target ? slotsOf(target, room.cardsEach) : []}
          onPick={voted ? undefined : (slot) => setTarget(ownerOf(slot.slice(2)) === target ? null : ownerOf(slot.slice(2)))}
        />
      }
    >
      {voted ? (
        <div className="text-center">
          <h2 className="font-title text-3xl font-bold">
            {target ? `You voted for ${nameOf(target)}` : "Your vote is in"}
          </h2>
          <p className="mt-1 text-bone-dim">
            {room.votesSubmittedCount} of {room.players.length} votes are in.
          </p>
        </div>
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between gap-3 border-b border-white/10 pb-3">
            <h2 className="text-xl font-bold leading-tight">Who should die?</h2>
            <Button
              look="danger"
              className="min-w-[55%]"
              disabled={!target}
              onClick={() => emit("game:vote", { targetId: target })}
            >
              {target ? `Vote for ${nameOf(target)}` : "Tap a player"}
            </Button>
          </div>
          <Knowledge>
            <p className="leading-snug text-bone-dim">
              The most votes dies, and so does everybody tied with them. If nobody gets more than one
              vote, nobody dies.
              {twoDie && " If werewolves and aliens are both among you, second place dies too."}
            </p>
          </Knowledge>
        </>
      )}
    </Stage>
  );
}
