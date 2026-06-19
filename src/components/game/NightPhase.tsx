import { useEffect, useState } from "react";
import type { SerializableGameRoom, RoleType, NightAction } from "~/server/store/types";
import { ROLE_DEFINITIONS } from "~/server/game/roles";

import NoAction from "./actions/NoAction";
import ViewPlayerAction from "./actions/ViewPlayerAction";
import ViewCenterAction from "./actions/ViewCenterAction";
import ViewPlayerOrCenterAction from "./actions/ViewPlayerOrCenterAction";
import SwapTwoPlayersAction from "./actions/SwapTwoPlayersAction";
import RobAction from "./actions/RobAction";
import DrunkAction from "./actions/DrunkAction";
import WitchAction from "./actions/WitchAction";
import DoppelgangerAction from "./actions/DoppelgangerAction";
import PIAction from "./actions/PIAction";
import SentinelAction from "./actions/SentinelAction";
import VillageIdiotAction from "./actions/VillageIdiotAction";
import RevealerAction from "./actions/RevealerAction";
import CuratorAction from "./actions/CuratorAction";
import AlphaWolfAction from "./actions/AlphaWolfAction";
import MysticWolfAction from "./actions/MysticWolfAction";
import ExposerAction from "./actions/ExposerAction";
import BodySnatcherAction from "./actions/BodySnatcherAction";
import TheThingAction from "./actions/TheThingAction";

interface Props {
  roomState: SerializableGameRoom;
  myPlayerId: string;
  myRole: RoleType | null;
  submissionsCount: { submitted: number; total: number } | null;
  doppelgangerViewedRole: RoleType | null;
  witchCenterCard: RoleType | null;
  onNightAction: (action: NightAction) => void;
  onDoppelgangerSubAction: (action: NightAction) => void;
  onWitchPeek: (centerIndex: 0 | 1 | 2) => void;
}

export default function NightPhase({
  roomState,
  myPlayerId,
  myRole,
  submissionsCount,
  doppelgangerViewedRole,
  witchCenterCard,
  onNightAction,
  onDoppelgangerSubAction,
  onWitchPeek,
}: Props) {
  const [submitted, setSubmitted] = useState(false);

  const players = roomState.players;
  const shielded = roomState.shieldedPlayerId ?? null;
  const def = myRole ? ROLE_DEFINITIONS.find((d) => d.type === myRole) : null;
  const prompt = def?.actionPrompt ?? "You have no action tonight.";
  const roleName = def?.name ?? myRole ?? "Unknown";

  // Determine fellow wolves for Werewolf/Minion group views
  const fellowWolves: string[] = [];
  if (
    myRole === "MysticWolf" ||
    myRole === "Werewolf" ||
    myRole === "DreamWolf" ||
    myRole === "AlphaWolf"
  ) {
    // Server sends wolf group info via nightResult; we'll show a placeholder here.
    // The actual wolf list is privately known after action resolution.
    // For the action UI we just need the submit mechanism.
  }

  function handleSubmit(action: NightAction) {
    setSubmitted(true);
    onNightAction(action);
  }

  function handleSubAction(action: NightAction) {
    onDoppelgangerSubAction(action);
  }

  const sharedWaitingFooter = submitted ? (
    <div className="text-center mt-6">
      <div className="text-indigo-400 text-sm">
        {submissionsCount
          ? `${submissionsCount.submitted} / ${submissionsCount.total} players ready`
          : "Waiting for others..."}
      </div>
    </div>
  ) : null;

  function renderAction() {
    if (!myRole) {
      return <NoAction roleName="?" reason="Your role is unknown." submissionsCount={submissionsCount} onSubmit={handleSubmit} submitted={submitted} />;
    }

    if (submitted && myRole !== "Doppelganger") {
      return (
        <div className="text-center space-y-4">
          <div className="text-4xl">✓</div>
          <p className="text-indigo-200">Action submitted. Waiting for others...</p>
          {submissionsCount && (
            <p className="text-indigo-400 text-sm">
              {submissionsCount.submitted} / {submissionsCount.total} players ready
            </p>
          )}
        </div>
      );
    }

    const others = players.filter((p) => p.id !== myPlayerId);

    switch (myRole) {
      case "Villager":
      case "Tanner":
      case "Hunter":
      case "Bodyguard":
        return (
          <NoAction
            roleName={roleName}
            reason="You sleep through the night."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      case "Insomniac":
        return (
          <NoAction
            roleName={roleName}
            reason="You wake up last to check your card. Your result will be shown after."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      case "Minion":
        return (
          <NoAction
            roleName={roleName}
            reason="You wake up to see who the werewolves are. Your result will be shown after."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      case "Mason":
        return (
          <NoAction
            roleName={roleName}
            reason="You wake up to see other Masons. Your result will be shown after."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      case "Werewolf":
      case "DreamWolf":
      case "AlphaWolf": {
        if (myRole === "AlphaWolf") {
          return (
            <AlphaWolfAction
              players={players}
              myPlayerId={myPlayerId}
              shieldedPlayerId={shielded}
              prompt={prompt}
              onSubmit={handleSubmit}
            />
          );
        }
        return (
          <NoAction
            roleName={roleName}
            reason="You see your fellow werewolves. Your result will be shown after."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );
      }

      case "MysticWolf":
        return (
          <MysticWolfAction
            players={players}
            myPlayerId={myPlayerId}
            shieldedPlayerId={shielded}
            fellowWolves={[]}
            prompt={prompt}
            onSubmit={handleSubmit}
          />
        );

      case "Sentinel":
        return (
          <SentinelAction
            players={players}
            myPlayerId={myPlayerId}
            prompt={prompt}
            onSubmit={handleSubmit}
          />
        );

      case "Seer":
        return (
          <ViewPlayerOrCenterAction
            players={others}
            shieldedPlayerId={shielded}
            prompt={prompt}
            onSubmit={handleSubmit}
          />
        );

      case "ApprenticeSeer":
        return (
          <ViewCenterAction
            prompt={prompt}
            count={1}
            onSubmit={handleSubmit}
          />
        );

      case "ParanormalInvestigator":
        return (
          <PIAction
            players={players}
            myPlayerId={myPlayerId}
            shieldedPlayerId={shielded}
            prompt={prompt}
            onSubmit={handleSubmit}
          />
        );

      case "Robber":
        return (
          <RobAction
            players={players}
            myPlayerId={myPlayerId}
            shieldedPlayerId={shielded}
            prompt={prompt}
            onSubmit={handleSubmit}
          />
        );

      case "Troublemaker":
        return (
          <SwapTwoPlayersAction
            players={players}
            myPlayerId={myPlayerId}
            shieldedPlayerId={shielded}
            prompt={prompt}
            onSubmit={handleSubmit}
          />
        );

      case "Drunk":
        return <DrunkAction prompt={prompt} onSubmit={handleSubmit} />;

      case "VillageIdiot":
        return <VillageIdiotAction prompt={prompt} onSubmit={handleSubmit} />;

      case "Revealer":
        return (
          <RevealerAction
            players={players}
            myPlayerId={myPlayerId}
            shieldedPlayerId={shielded}
            prompt={prompt}
            onSubmit={handleSubmit}
          />
        );

      case "Curator":
        return (
          <CuratorAction
            players={players}
            myPlayerId={myPlayerId}
            prompt={prompt}
            onSubmit={handleSubmit}
          />
        );

      case "Witch":
        return (
          <WitchAction
            players={players}
            myPlayerId={myPlayerId}
            prompt={prompt}
            peekedCard={witchCenterCard}
            onSubmit={handleSubmit}
            onPeek={onWitchPeek}
          />
        );

      case "Doppelganger":
        return (
          <DoppelgangerAction
            players={players}
            myPlayerId={myPlayerId}
            shieldedPlayerId={shielded}
            prompt={prompt}
            viewedRole={doppelgangerViewedRole}
            onSubmit={handleSubmit}
            onSubActionSubmit={handleSubAction}
          />
        );

      // ── ONUA roles ──────────────────────────────────────────────────────────

      case "Oracle":
        return (
          <ViewPlayerAction
            players={others}
            shieldedPlayerId={shielded}
            prompt={prompt}
            onSubmit={handleSubmit}
          />
        );

      case "Alien":
      case "Groob":
      case "Zerb":
        return (
          <NoAction
            roleName={roleName}
            reason="You wake up to see the other Aliens. Your result will be shown after."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      case "SyntheticAlien":
        return (
          <NoAction
            roleName={roleName}
            reason="You see the Aliens, but they cannot see you. You win only if you are eliminated."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      case "Leader":
        return (
          <NoAction
            roleName={roleName}
            reason="After the Aliens wake, you will see all of them. Your result will be shown after."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      case "Cow":
        return (
          <NoAction
            roleName={roleName}
            reason="You hold out your fist. An Alien neighbor will tap it if one is adjacent. Result shown after."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      case "Psychic":
        return (
          <ViewCenterAction
            prompt={prompt}
            count={1}
            onSubmit={handleSubmit}
          />
        );

      case "Exposer":
        return <ExposerAction prompt={prompt} onSubmit={handleSubmit} />;

      case "Rascal":
        return (
          <NoAction
            roleName={roleName}
            reason="The server may secretly shuffle some cards. Your result will be shown after."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      case "Blob":
        return (
          <NoAction
            roleName={roleName}
            reason="You never wake at night. Your neighbors are absorbed into the Blob."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      // ── Bonus Pack roles ─────────────────────────────────────────────────────

      case "Squire":
        return (
          <NoAction
            roleName={roleName}
            reason="You wake after the Minion and see who the Werewolves are. Your result will be shown after."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      case "ApprenticeTanner":
        return (
          <NoAction
            roleName={roleName}
            reason="You wake up and the Tanner sticks out their thumb. You win if the Tanner is eliminated, or (if no Tanner) if you are eliminated. Your result will be shown after."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      case "AuraSeer":
        return (
          <NoAction
            roleName={roleName}
            reason="You wake after the Troublemaker and Village Idiot. All players who have viewed or moved a card stick out their thumbs. Your result will be shown after."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      case "Beholder":
        return (
          <NoAction
            roleName={roleName}
            reason="You wake up and the Seer and Apprentice Seer stick out their thumbs. You may also view their cards. Your result will be shown after."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      case "BodySnatcher":
        return (
          <BodySnatcherAction
            players={players}
            myPlayerId={myPlayerId}
            shieldedPlayerId={shielded}
            prompt={prompt}
            onSubmit={handleSubmit}
          />
        );

      case "TheThing": {
        const idx = players.findIndex((p) => p.id === myPlayerId);
        const leftNeighbor = idx >= 0 ? players[(idx - 1 + players.length) % players.length] : null;
        const rightNeighbor = idx >= 0 ? players[(idx + 1) % players.length] : null;
        const leftName = leftNeighbor && leftNeighbor.id !== myPlayerId ? leftNeighbor.name : "left neighbor";
        const rightName = rightNeighbor && rightNeighbor.id !== myPlayerId ? rightNeighbor.name : "right neighbor";
        return (
          <TheThingAction
            leftNeighborName={leftName}
            rightNeighborName={rightName}
            prompt={prompt}
            onSubmit={handleSubmit}
          />
        );
      }

      case "Empath":
        return (
          <NoAction
            roleName={roleName}
            reason="You wake up and sense the roles of your neighbors. Your result will be shown after."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      case "Cursed":
        return (
          <NoAction
            roleName={roleName}
            reason="You do not wake at night. You are on the Village team unless a Werewolf votes for you during the vote phase."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      case "Prince":
        return (
          <NoAction
            roleName={roleName}
            reason="You do not wake at night. Votes against you do not count — if you receive the most votes, the next highest-voted player is eliminated instead."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );

      case "Mortician": {
        const idx = players.findIndex((p) => p.id === myPlayerId);
        const leftNeighbor = idx >= 0 ? players[(idx - 1 + players.length) % players.length] : null;
        const rightNeighbor = idx >= 0 ? players[(idx + 1) % players.length] : null;
        const neighborPlayers = [leftNeighbor, rightNeighbor]
          .filter((p): p is typeof players[number] => p !== null && p.id !== myPlayerId)
          .filter((p, i, arr) => arr.findIndex((q) => q.id === p.id) === i);
        return (
          <ViewPlayerAction
            players={neighborPlayers}
            shieldedPlayerId={shielded}
            prompt={prompt}
            onSubmit={handleSubmit}
          />
        );
      }

      default:
        return (
          <NoAction
            roleName={roleName}
            reason="You have no action tonight."
            submissionsCount={submissionsCount}
            onSubmit={handleSubmit}
            submitted={submitted}
          />
        );
    }
  }

  return (
    <div className="min-h-screen bg-indigo-950 flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm">
        {/* Role header */}
        <div className="text-center mb-6">
          <div className="text-4xl mb-2">🌙</div>
          <h2 className="text-2xl font-bold text-white">Night Phase</h2>
          <p className="text-indigo-300 text-sm mt-1">You are: <strong className="text-indigo-100">{roleName}</strong></p>
        </div>

        {/* Action area */}
        <div className="bg-indigo-900/60 border border-indigo-700/50 rounded-2xl p-5">
          {renderAction()}
        </div>

        {sharedWaitingFooter}
      </div>
    </div>
  );
}
