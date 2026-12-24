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
import { ownerOf, sideOf } from "~/server/game/places";
import { getRoleDefinition } from "~/server/game/roles";
import { rolesOf } from "~/server/game/winConditions";
import type { HandCard, NightAction, RoleType } from "~/server/store/types";
import { useTable } from "~/hooks/useGame";
import { cn } from "~/lib/cn";
import { centerSlot, placeSlot, slotsOf } from "~/lib/layout";
import { list } from "~/lib/list";
import { togglePick } from "~/lib/picks";
import { RoleToken, TEAM_BG } from "~/components/Card";
import { Table, faceDownCards } from "~/components/Table";
import { Button } from "~/components/ui";
import { RoleReveal } from "./RoleReveal";
import { Stage } from "./Stage";

/** What a card in your hand is now: its own role, or the one it copied. */
const roleOf = (card: HandCard) => card.copied?.role ?? card.role;
const faceOf = (card: HandCard) => card.place + (card.copied ? "+copy" : "");

export function Night() {
  const { room, mine, me, nameOf } = useTable();
  const [seen, setSeen] = useState<string[]>([]);
  const { hand } = mine;

  // The cards you were dealt first, then the one you copied
  const toShow = hand.find((c) => !c.done && !seen.includes(faceOf(c)));
  // One card at a time, starting on the left
  const acting = hand.find((c) => !c.done);
  const cards = useMemo(() => faceDownCards(room), [room.players.length, room.cardsEach, room.centerCount]);

  const heading = ({ place, copied }: HandCard) => {
    if (copied) {
      const whose = nameOf(ownerOf(copied.place));
      return hand.length > 1 ? `You copied ${whose}'s ${sideOf(copied.place)} card` : `You copied ${whose}`;
    }
    return hand.length > 1 ? `Your ${sideOf(place)} card` : "This is your card";
  };

  return (
    <>
      {acting ? (
        // A new key for every pick, so the last one is cleared
        <Choose key={faceOf(acting)} card={acting} cards={cards} />
      ) : (
        <Stage title="Night" table={<Table cards={cards} notes={teamNotes(hand)} asleep />}>
          <Asleep />
        </Stage>
      )}
      {toShow && (
        <RoleReveal
          key={faceOf(toShow)}
          role={roleOf(toShow)}
          heading={heading(toShow)}
          note={toShow.copied || toShow.place !== me ? teamNote(hand) : null}
          onDone={() => setSeen([...seen, faceOf(toShow)])}
        />
      )}
    </>
  );
}

/** With two cards: which one decides what team you're on. */
function teamNote(hand: HandCard[]) {
  const roles = hand.map(roleOf);
  if (hand.length < 2 || roles.includes("Doppelganger")) return null;
  const [main, both] = rolesOf(roles);
  if (both) return "Both your cards are village, so both count.";
  if (roles[0] === roles[1]) return null;
  return `Your ${getRoleDefinition(main!).name} is the most dangerous, so it decides your team, unless your cards change tonight.`;
}

function Choose({ card, cards }: { card: HandCard; cards: ReturnType<typeof faceDownCards> }) {
  const { room, mine, me, seats, emit } = useTable();
  const [action, setAction] = useState<NightAction>(NO_ACTION);
  const { cardsEach, centerCount } = room;

  const role = roleOf(card);
  const { spec, ctx } = turnFor(role, card.teammates, { playerId: me, seats, centerCount, cardsEach });
  const def = getRoleDefinition(role);
  const canPick = (kind: "players" | "centers") => !!spec?.choices.some((c) => c[kind]);
  // Some roles pick a player, whichever of their cards you tap
  const slots = (targets: string[]) =>
    targets.flatMap((t) => (spec?.whole ? slotsOf(t, cardsEach) : [placeSlot(t)]));
  const pickable = spec
    ? [
        ...(canPick("players") ? slots(allowedTargets(spec, ctx)) : []),
        ...(canPick("centers") ? cards.map((c) => c.slot).filter((s) => s.startsWith("c:")) : []),
      ]
    : [];

  const send = (picked: NightAction) => emit("game:night-action", { action: picked, turn: mine.turn });
  const ready = !!spec && isComplete(spec, action);
  const isLast = mine.hand.at(-1) === card;
  const which = cardsEach > 1 ? `${sideOf(card.place) === "left" ? "Left" : "Right"} card: ` : "";

  return (
    <Stage
      title="Night"
      table={
        <Table
          cards={cards}
          notes={teamNotes(mine.hand)}
          lit={cardsEach > 1 ? [placeSlot(card.place)] : []}
          pickable={pickable}
          picked={[...slots(action.players), ...action.centers.map(centerSlot)]}
          numbered={role === "ParanormalInvestigator"}
          onPick={spec && !spec.direction ? (slot) => setAction(togglePick(spec, action, slot)) : undefined}
        />
      }
    >
      <div className="flex items-center gap-3">
        <RoleToken role={role} />
        <div>
          <p className="text-sm font-bold text-lamp-light">
            {which}
            {card.copied ? `You copied the ${def.name}` : `You are the ${def.name}`}
          </p>
          <h2 className="text-xl font-bold leading-tight">
            {spec?.prompt ?? (def.wake ? "Nothing to pick" : "You sleep all night")}
          </h2>
        </div>
      </div>
      {card.teammates && <TeamLine card={card} />}
      <p className="mt-2 leading-snug text-bone-dim">{spec?.hint ?? restHint(card, mine.hand)}</p>

      {spec?.direction && (
        <div className="mt-3 grid grid-cols-2 gap-3">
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

      <div className="mt-3 flex gap-3">
        {spec?.skip && (
          <Button className="flex-1" onClick={() => send(NO_ACTION)}>
            {spec.skip}
          </Button>
        )}
        {spec ? (
          <Button look="main" className="flex-1" disabled={!ready || isSkip(action)} onClick={() => send(action)}>
            {role !== "Doppelganger" ? "Do it" : cardsEach > 1 ? "Copy it" : "Copy them"}
          </Button>
        ) : (
          <Button look="main" className="flex-1" onClick={() => send(NO_ACTION)}>
            {isLast ? "Go to sleep" : "On to your right card"}
          </Button>
        )}
      </div>
    </Stage>
  );
}

/** What to say to somebody with nothing to pick. */
function restHint(card: HandCard, hand: HandCard[]) {
  const role = roleOf(card);
  const { teammates } = card;
  if (role === "Squire" && teammates?.length) return "You'll see their cards in the morning.";
  if (role === "Groob" || role === "Zerb") {
    return `In the morning you'll find out if anybody was dealt ${role === "Groob" ? "Zerb" : "Groob"}.`;
  }
  if (role === "Blob") return "The players next to you are part of the Blob.";
  // Two cards can make these untrue: you're both Masons yourself, or not on the Minion's side at all
  const detail = teammates?.length === 0 && teamFor(role)!.noneDetail;
  if (detail && !haveBoth(card, hand) && rolesOf(hand.map(roleOf)).includes(role)) return detail;
  if (teammates) return `That's all for ${hand.length > 1 ? "this card" : "you"} tonight.`;
  return getRoleDefinition(role).wake
    ? "You'll find out what you saw in the morning."
    : "Close your eyes and wait for morning.";
}

/** Your other card is on the same team as this one. */
const haveBoth = (card: HandCard, hand: HandCard[]) =>
  hand.some((c) => c !== card && teamFor(roleOf(card))!.has(roleOf(c)));

/** Marks the players you were told about on the table. */
function teamNotes(hand: HandCard[]) {
  const tags = new Map<string, Map<string, RoleType>>();
  for (const card of hand) {
    for (const id of card.teammates ?? []) {
      const team = teamFor(roleOf(card))!;
      tags.set(id, (tags.get(id) ?? new Map()).set(team.tag, roleOf(card)));
    }
  }
  return Object.fromEntries(
    [...tags].map(([id, found]) => [
      id,
      [...found].map(([tag, role]) => (
        <span key={tag} className={cn("animate-pop rounded-full px-2 text-xs font-bold", TEAM_BG[teamFor(role)!.color])}>
          {tag}
        </span>
      )),
    ])
  );
}

/** Who else was dealt your team. */
function TeamLine({ card }: { card: HandCard }) {
  const { nameOf, mine } = useTable();
  const team = teamFor(roleOf(card))!;
  const names = card.teammates!.map(nameOf);
  const none = haveBoth(card, mine.hand) ? team.noneButYou : team.none;
  return (
    <p className={cn("mt-2 rounded-xl px-3 py-1.5 font-bold leading-snug", TEAM_BG[team.color])}>
      {names.length === 0 ? none : `${names.length === 1 ? team.one : team.many}: ${list(names)}`}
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
        <div className="mt-2 animate-rise">
          <p>Only waiting for {list(offline)}, who lost their connection.</p>
          {isHost ? (
            <Button className="mt-2 w-full" onClick={() => emit("game:continue-night")}>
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
