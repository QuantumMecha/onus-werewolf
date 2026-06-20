import { useState, useEffect } from "react";
import type { SerializableGameRoom, RoleType } from "~/server/store/types";
import { ARTIFACT_DEFINITIONS, ROLE_DEFINITIONS } from "~/server/game/roles";
import { TEAM_CARD_THEMES } from "./NightTable";

const TEAM_LABEL: Record<string, string> = {
  village: "Village", werewolf: "Werewolf", tanner: "Tanner",
  alien: "Alien", blob: "Blob", independent: "Independent", none: "—",
};

interface Props {
  roomState:        SerializableGameRoom;
  myPlayerId:       string;
  isHost:           boolean;
  myRole:           RoleType | null;
  onEndDiscussion:  () => void;
}

export default function DayPhase({
  roomState,
  myPlayerId,
  isHost,
  myRole,
  onEndDiscussion,
}: Props) {
  const [remaining, setRemaining] = useState<number>(0);

  useEffect(() => {
    if (!roomState.discussionEndTime) return;
    const tick = () => {
      const rem = Math.max(0, roomState.discussionEndTime! - Date.now());
      setRemaining(rem);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [roomState.discussionEndTime]);

  const totalSecs = Math.ceil(remaining / 1000);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  const timerStr = `${mins}:${String(secs).padStart(2, "0")}`;
  const isUrgent = totalSecs <= 30;

  const isSilenced =
    roomState.assignedArtifacts?.some(
      (a) => a.playerId === myPlayerId && a.artifact === "ShroudOfShame"
    ) ?? false;

  const myArtifact = roomState.assignedArtifacts?.find(
    (a) => a.playerId === myPlayerId
  );

  // ── Role details ──────────────────────────────────────────────────────────
  const roleDef   = myRole ? ROLE_DEFINITIONS.find((d) => d.type === myRole) : null;
  const roleTheme = roleDef ? (TEAM_CARD_THEMES[roleDef.team] ?? TEAM_CARD_THEMES.village) : null;

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-start px-4 py-6">
      <div className="w-full max-w-sm space-y-4">

        {/* Header */}
        <div className="text-center">
          <div className="text-5xl mb-2">☀️</div>
          <h2 className="text-2xl font-bold text-white">Day Phase</h2>
          <p className="text-gray-400 text-sm mt-1">
            Discuss, debate, and find the threats!
          </p>
        </div>

        {/* Timer */}
        <div
          className={`text-center rounded-2xl p-5 transition-colors ${
            isUrgent
              ? "bg-red-950 border-2 border-red-600"
              : "bg-gray-900 border border-gray-700"
          }`}
        >
          <div className={`text-6xl font-mono font-bold ${isUrgent ? "text-red-400" : "text-white"}`}>
            {timerStr}
          </div>
          {isUrgent && (
            <p className="text-red-400 text-sm mt-2 font-medium animate-pulse">
              Time is running out!
            </p>
          )}
          {!isUrgent && (
            <p className="text-gray-500 text-xs mt-1">Time remaining to discuss</p>
          )}
        </div>

        {/* ── Rich role card ── */}
        {roleDef && roleTheme && (
          <div
            className="rounded-2xl overflow-hidden"
            style={{
              background: roleTheme.bgGradient,
              border: `1.5px solid ${roleTheme.borderColor}`,
              boxShadow: `0 0 20px ${roleTheme.glowColor}, 0 4px 16px rgba(0,0,0,0.5)`,
            }}
          >
            {/* Team header bar */}
            <div style={{ height: 6, background: roleTheme.headerColor, position: "relative" }}>
              <div style={{
                position: "absolute", inset: 0,
                background: "linear-gradient(to bottom, rgba(255,255,255,0.3), transparent)",
              }} />
            </div>

            <div className="px-4 py-3">
              <div className="flex items-center gap-3">
                {/* Icon */}
                <div
                  className="rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    width: 52, height: 52,
                    background: `${roleTheme.headerColor}44`,
                    border: `1px solid ${roleTheme.borderColor}55`,
                  }}
                >
                  <img src={roleDef.iconUrl} alt={roleDef.name} style={{ width: 30, height: 30 }} />
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-widest mb-0.5"
                    style={{ color: roleTheme.textColor, opacity: 0.7 }}>
                    Your Role
                  </p>
                  <p className="text-white font-bold text-xl leading-tight">{roleDef.name}</p>
                  <span
                    className="inline-block text-xs font-bold px-2 py-0.5 rounded-md mt-1"
                    style={{
                      background: `${roleTheme.headerColor}55`,
                      color:      roleTheme.textColor,
                      border:     `1px solid ${roleTheme.borderColor}55`,
                    }}
                  >
                    {TEAM_LABEL[roleDef.team] ?? roleDef.team} Team
                  </span>
                </div>
              </div>

              {/* Description */}
              <p className="text-sm leading-relaxed mt-3" style={{ color: "rgba(255,255,255,0.78)" }}>
                {roleDef.description}
              </p>

              {/* Caveat */}
              <div
                className="mt-3 pt-2.5 flex items-start gap-1.5"
                style={{ borderTop: `1px solid ${roleTheme.borderColor}30` }}
              >
                <span className="text-xs shrink-0" style={{ color: roleTheme.textColor, opacity: 0.7 }}>⚠</span>
                <p className="text-xs" style={{ color: roleTheme.textColor, opacity: 0.65, lineHeight: 1.5 }}>
                  Your card may have been moved by another player during the night — you may not be this role anymore.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Revealed players */}
        {roomState.revealedPlayerIds.length > 0 && (
          <div className="bg-gray-900 border border-gray-700 rounded-xl px-4 py-3">
            <p className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-2">
              👁 Publicly revealed cards
            </p>
            <div className="space-y-1.5">
              {roomState.revealedPlayerIds.map((pid) => {
                const player = roomState.players.find((p) => p.id === pid);
                const card   = roomState.finalCards?.find((c) => c.playerId === pid);
                const revDef = card ? ROLE_DEFINITIONS.find((d) => d.type === card.role) : null;
                const revTheme = revDef ? (TEAM_CARD_THEMES[revDef.team] ?? TEAM_CARD_THEMES.village) : null;
                return (
                  <div key={pid} className="flex items-center justify-between">
                    <span className="text-white text-sm font-medium">{player?.name}</span>
                    {revDef && revTheme ? (
                      <div className="flex items-center gap-1.5">
                        <img src={revDef.iconUrl} alt={revDef.name} style={{ width: 14, height: 14 }} />
                        <span className="text-sm font-semibold" style={{ color: revTheme.textColor }}>
                          {revDef.name}
                        </span>
                      </div>
                    ) : (
                      <span className="text-gray-400 text-sm">{card?.role ?? "?"}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Silenced notice */}
        {isSilenced && (
          <div className="bg-red-950 border border-red-800 rounded-xl px-4 py-3 text-center">
            <p className="text-red-300 font-semibold text-sm">
              🤐 Shroud of Shame — you are silenced this round. You may not speak.
            </p>
          </div>
        )}

        {/* Non-silenced artifact notice */}
        {myArtifact && myArtifact.artifact !== "ShroudOfShame" && (
          <div className="bg-amber-950 border border-amber-800 rounded-xl px-4 py-3">
            <p className="text-amber-300 font-bold text-sm mb-1">
              🎭 Artifact: {ARTIFACT_DEFINITIONS[myArtifact.artifact]?.name}
            </p>
            <p className="text-amber-400 text-xs leading-relaxed">
              {ARTIFACT_DEFINITIONS[myArtifact.artifact]?.description}
            </p>
          </div>
        )}

        {/* End discussion button */}
        {isHost && (
          <button
            onClick={onEndDiscussion}
            className="w-full bg-gray-100 hover:bg-white active:scale-95 transition-all text-gray-900 font-bold py-4 rounded-xl text-lg mt-2"
          >
            End Discussion →
          </button>
        )}
        {!isHost && (
          <p className="text-center text-gray-600 text-sm">
            Waiting for host to end discussion…
          </p>
        )}
      </div>
    </div>
  );
}
