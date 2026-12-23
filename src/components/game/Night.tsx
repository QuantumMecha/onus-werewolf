import { ArrowBigLeft, ArrowBigRight } from "lucide-react";
import { useMemo, useState } from "react";
import {
  NO_ACTION,
  allowedTargets,
  isComplete,
  isSkip,
  teamFor,
  turnFor,
} from "~/server/game/actions";
import { getRoleDefinition } from "~/server/game/roles";
import type { NightAction, PrivateState, RoleType } from "~/server/store/types";
import { useTable } from "~/hooks/useGame";
import { cn } from "~/lib/cn";
import { centerSlot, playerSlot } from "~/lib/layout";
import { list } from "~/lib/list";
import { togglePick } from "~/lib/picks";
import { RoleToken, TEAM_BG } from "~/components/Card";
import { Table, faceDownCards } from "~/components/Table";
import { Button } from "~/components/ui";
import { RoleReveal } from "./RoleReveal";
import { Stage } from "./Stage";

export function Night() {
  const { room, mine, me, seats, nameOf } = useTable();
  const [seen, setSeen] = useState<RoleType[]>([]);

  const isCopy = !!mine.copied;
  const role = mine.copied?.role ?? mine.role!;
  // The card you were dealt first, then the one you copied
  const toShow = mine.copied && !seen.includes(mine.copied.role)
    ? mine.copied.role
    : !mine.copied && !mine.hasSubmitted && !seen.includes(mine.role!)
      ? mine.role!
      : null;

  const asleep = mine.hasSubmitted;
  const cards = useMemo(() => faceDownCards(seats, room.centerCount), [seats.join(), room.centerCount]);

  return (
    <>
      {asleep ? (
        <Stage
          title="Night"
          table={<Table players={room.players} me={me} centerCount={room.centerCount} cards={cards} notes={teamNotes(mine)} asleep />}
        >
          <Asleep />
        </Stage>
      ) : (
        // A new key for the Doppelganger's second pick, so the first one is cleared
        <Choose key={isCopy ? "copy" : "own"} role={role} isCopy={isCopy} cards={cards} />
      )}
      {toShow && !asleep && (
        <RoleReveal
          key={toShow + isCopy}
          role={toShow}
          heading={isCopy ? `You copied ${nameOf(mine.copied!.playerId)}` : "This is your card"}
          onDone={() => setSeen([...seen, toShow])}
        />
      )}
    </>
  );
}

function Choose({
  role,
  isCopy,
  cards,
}: {
  role: RoleType;
  isCopy: boolean;
  cards: ReturnType<typeof faceDownCards>;
}) {
  const { room, mine, me, seats, emit } = useTable();
  const [action, setAction] = useState<NightAction>(NO_ACTION);

  const { spec, ctx } = turnFor(role, mine.teammates, { playerId: me, seats, centerCount: room.centerCount });
  const def = getRoleDefinition(role);
  const canPick = (kind: "players" | "centers") => !!spec?.choices.some((c) => c[kind]);
  const pickable = spec
    ? [
        ...(canPick("players") ? allowedTargets(spec, ctx).map(playerSlot) : []),
        ...(canPick("centers") ? cards.map((c) => c.slot).filter((s) => s.startsWith("c:")) : []),
      ]
    : [];

  const send = (picked: NightAction) => emit("game:night-action", { action: picked });
  const ready = !!spec && isComplete(spec, action);

  return (
    <Stage
      title="Night"
      table={
        <Table
          players={room.players}
          me={me}
          centerCount={room.centerCount}
          cards={cards}
          notes={teamNotes(mine)}
          pickable={pickable}
          picked={[...action.players.map(playerSlot), ...action.centers.map(centerSlot)]}
          onPick={spec && !spec.direction ? (slot) => setAction(togglePick(spec, action, slot)) : undefined}
        />
      }
    >
      <div className="flex items-center gap-3">
        <RoleToken role={role} />
        <div>
          <p className="text-sm font-bold text-lamp-light">
            {isCopy ? `You copied the ${def.name}` : `You are the ${def.name}`}
          </p>
          <h2 className="text-xl font-bold leading-tight">
            {spec?.prompt ?? (def.wake ? "Nothing to pick" : "You sleep all night")}
          </h2>
        </div>
      </div>
      {mine.teammates && <TeamLine role={role} teammates={mine.teammates} />}
      <p className="mt-2 leading-snug text-bone-dim">
        {spec?.hint ?? restHint(role, mine.teammates)}
      </p>

      {spec?.direction && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {(["left", "right"] as const).map((direction) => (
            <Button
              key={direction}
              aria-pressed={action.direction === direction}
              onClick={() => setAction({ ...NO_ACTION, direction })}
              className={cn(action.direction === direction && "border-lamp-light bg-ink-600 ring-2 ring-lamp-light")}
            >
              {direction === "left" ? <ArrowBigLeft /> : null}
              To the {direction}
              {direction === "right" ? <ArrowBigRight /> : null}
            </Button>
          ))}
        </div>
      )}

      <div className="mt-4 flex gap-3">
        {spec?.skip && (
          <Button className="flex-1" onClick={() => send(NO_ACTION)}>
            {spec.skip}
          </Button>
        )}
        {spec ? (
          <Button look="main" className="flex-1" disabled={!ready || isSkip(action)} onClick={() => send(action)}>
            {role === "Doppelganger" ? "Copy them" : "Do it"}
          </Button>
        ) : (
          <Button look="main" className="flex-1" onClick={() => send(NO_ACTION)}>
            Go to sleep
          </Button>
        )}
      </div>
    </Stage>
  );
}

/** What to say to somebody with nothing to pick. */
function restHint(role: RoleType, teammates: string[] | null) {
  if (role === "Squire" && teammates?.length) return "You'll see their cards in the morning.";
  if (role === "Groob" || role === "Zerb") {
    return `In the morning you'll find out if anybody was dealt ${role === "Groob" ? "Zerb" : "Groob"}.`;
  }
  if (role === "Blob") return "The players next to you are part of the Blob.";
  if (teammates?.length === 0) return teamFor(role)!.noneDetail ?? "That's all for you tonight.";
  if (teammates) return "That's all for you tonight.";
  return getRoleDefinition(role).wake
    ? "You'll find out what you saw in the morning."
    : "Close your eyes and wait for morning.";
}

/** Marks the players you were told about on the table. */
function teamNotes({ role, copied, teammates }: PrivateState) {
  const team = teamFor(copied?.role ?? role!);
  if (!team || !teammates) return {};
  return Object.fromEntries(
    teammates.map((id) => [
      id,
      <span key={id} className={cn("animate-pop rounded-full px-2 text-xs font-bold", TEAM_BG[team.color])}>
        {team.tag}
      </span>,
    ])
  );
}

/** Who else was dealt your team. */
function TeamLine({ role, teammates }: { role: RoleType; teammates: string[] }) {
  const { nameOf } = useTable();
  const team = teamFor(role)!;
  return (
    <p className={cn("mt-3 rounded-xl px-3 py-2 font-bold leading-snug", TEAM_BG[team.color])}>
      {teammates.length === 0
        ? team.none
        : `${teammates.length === 1 ? team.one : team.many}: ${list(teammates.map(nameOf))}`}
    </p>
  );
}

function Asleep() {
  const { room, isHost, emit } = useTable();
  const offline = room.players.filter((p) => !p.isConnected).map((p) => p.name);

  return (
    <div className="text-center">
      <h2 className="font-title text-3xl font-bold">You're fast asleep</h2>
      <p className="mt-1 text-bone-dim">Morning comes when everybody is done.</p>
      {room.nightStalled && (
        <div className="mt-4 animate-rise">
          <p>Only waiting for {list(offline)}, who lost their connection.</p>
          {isHost ? (
            <Button className="mt-3 w-full" onClick={() => emit("game:continue-night")}>
              Carry on without them
            </Button>
          ) : (
            <p className="text-bone-dim">The host can carry on without them.</p>
          )}
        </div>
      )}
    </div>
  );
}
