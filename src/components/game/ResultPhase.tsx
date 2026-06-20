import { useEffect, useState } from "react";
import type { SerializableGameRoom, RoleType } from "~/server/store/types";
import { ROLE_DEFINITIONS, ARTIFACT_DEFINITIONS } from "~/server/game/roles";
import { TW, TH, CX, CY, CW, CH, ERX, ERY, getPlayerPos, getCenterPos, TEAM_CARD_THEMES } from "./NightTable";

const TEAM_COLOR: Record<string, string> = {
  village: "text-blue-400",
  werewolf: "text-red-400",
  tanner: "text-amber-400",
  none: "text-violet-400",
  alien: "text-green-400",
  blob: "text-emerald-400",
  independent: "text-orange-400",
};

const WIN_BANNER: Record<string, { bg: string; text: string; emoji: string }> = {
  village: { bg: "bg-blue-600", text: "Village Wins!", emoji: "🏘" },
  werewolf: { bg: "bg-red-700", text: "Werewolves Win!", emoji: "🐺" },
  tanner: { bg: "bg-amber-600", text: "Tanner Wins!", emoji: "🪚" },
  alien: { bg: "bg-green-700", text: "Aliens Win!", emoji: "👽" },
  blob: { bg: "bg-emerald-700", text: "The Blob Wins!", emoji: "🟢" },
  independent: { bg: "bg-orange-700", text: "Independent Win!", emoji: "🎭" },
};

interface Props {
  roomState: SerializableGameRoom;
  myPlayerId: string;
  isHost: boolean;
  onPlayAgain: () => void;
}

// Animate-in delay for each card reveals
const CARD_ANIM_DURATION = 600;

export default function ResultPhase({ roomState, myPlayerId, isHost, onPlayAgain }: Props) {
  const winners = roomState.winners ?? [];
  const eliminated = roomState.eliminatedPlayerIds ?? [];
  const finalCards = roomState.finalCards ?? [];
  const movedPlayerIds = roomState.movedPlayerIds ?? [];
  const artifacts = roomState.assignedArtifacts ?? [];

  // Phase in the table animations after a short delay
  const [showTable, setShowTable] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShowTable(true), 200);
    return () => clearTimeout(t);
  }, []);

  const players = roomState.players;
  const myIdx = players.findIndex((p) => p.id === myPlayerId);
  const n = players.length;

  return (
    <div className="min-h-screen bg-gray-900 px-4 py-8">
      <div className="w-full max-w-sm mx-auto space-y-5">
        {/* Winner banners */}
        {winners.map((w, i) => {
          const banner = WIN_BANNER[w.team] ?? { bg: "bg-gray-700", text: "Game Over", emoji: "🎭" };
          return (
            <div key={i} className={`${banner.bg} rounded-2xl px-4 py-5 text-center`}>
              <div className="text-4xl mb-2">{banner.emoji}</div>
              <h2 className="text-2xl font-bold text-white">{banner.text}</h2>
              <p className="text-white/80 text-sm mt-1">{w.message}</p>
              <div className="flex flex-wrap justify-center gap-2 mt-3">
                {w.playerIds.map((pid) => {
                  const p = players.find((pl) => pl.id === pid);
                  return (
                    <span key={pid} className="bg-white/20 text-white text-xs font-medium px-2 py-1 rounded-full">
                      {p?.name ?? pid}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Eliminations */}
        {eliminated.length > 0 ? (
          <div className="bg-gray-800 rounded-xl p-4">
            <p className="text-gray-400 text-xs uppercase tracking-wider mb-3">Eliminated</p>
            {eliminated.map((id) => {
              const p = players.find((pl) => pl.id === id);
              return (
                <div key={id} className="flex items-center gap-2 py-1">
                  <span className="text-red-500">☠</span>
                  <span className="text-white">{p?.name ?? id}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-gray-800 rounded-xl p-4 text-center">
            <p className="text-gray-400 text-sm">No one was eliminated.</p>
          </div>
        )}

        {/* Animated board */}
        <div className="bg-gray-800 rounded-xl p-4">
          <p className="text-gray-400 text-xs uppercase tracking-wider mb-3">Board</p>
          <ResultTable
            players={players}
            myPlayerId={myPlayerId}
            myIdx={myIdx}
            finalCards={finalCards}
            centerFinalCards={roomState.centerFinalCards}
            movedPlayerIds={movedPlayerIds}
            revealedPlayerIds={roomState.revealedPlayerIds}
            artifacts={artifacts}
            eliminated={eliminated}
            showTable={showTable}
          />
          {/* Legend */}
          <div className="flex flex-wrap gap-3 mt-3 text-xs text-gray-500">
            <span><span className="inline-block w-2 h-2 rounded-full bg-amber-400 mr-1" />Artifact token</span>
            <span><span className="inline-block w-2 h-2 rounded-full bg-violet-400 mr-1 opacity-70" />Card was moved</span>
          </div>
        </div>

        {/* Final role reveal table */}
        <div className="bg-gray-800 rounded-xl p-4">
          <p className="text-gray-400 text-xs uppercase tracking-wider mb-3">Final Roles</p>
          <div className="space-y-2">
            {players.map((p) => {
              const card = finalCards.find((c) => c.playerId === p.id);
              const originalRole = card?.originalRole;
              const finalRole = card?.role;
              const isEliminated = eliminated.includes(p.id);
              const isMe = p.id === myPlayerId;
              const def = ROLE_DEFINITIONS.find((d) => d.type === finalRole);
              const moved = originalRole && finalRole && originalRole !== finalRole;

              return (
                <div
                  key={p.id}
                  className={`flex items-start justify-between py-2 px-2 rounded-lg ${
                    isEliminated ? "opacity-50" : ""
                  } ${isMe ? "bg-gray-700/50" : ""}`}
                >
                  <div>
                    <div className="flex items-center gap-1">
                      <span className="text-white font-medium">
                        {p.name}
                        {isMe && <span className="text-gray-400 text-xs ml-1">(you)</span>}
                      </span>
                      {isEliminated && <span className="text-red-500 text-xs">☠</span>}
                    </div>
                    {moved && (
                      <div className="text-gray-500 text-xs mt-0.5">
                        started as <span className="text-violet-400">{originalRole}</span>
                      </div>
                    )}
                    {!moved && originalRole && (
                      <div className="text-gray-600 text-xs mt-0.5">
                        started as {originalRole}
                      </div>
                    )}
                  </div>
                  <span className={`font-semibold text-sm ${TEAM_COLOR[def?.team ?? "village"]}`}>
                    {finalRole}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Center cards */}
          {roomState.centerFinalCards && (
            <div className="mt-4 pt-3 border-t border-gray-700">
              <p className="text-gray-500 text-xs uppercase tracking-wider mb-2">Center Cards</p>
              <div className="flex gap-2">
                {roomState.centerFinalCards.map((role, i) => {
                  const def = ROLE_DEFINITIONS.find((d) => d.type === role);
                  return (
                    <div key={i} className="flex-1 bg-gray-700/50 rounded-lg px-2 py-2 text-center">
                      <div className="text-gray-500 text-xs">{["L", "M", "R"][i]}</div>
                      <div className={`text-xs font-semibold mt-0.5 ${TEAM_COLOR[def?.team ?? "village"]}`}>{role}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Artifacts */}
        {artifacts.length > 0 && (
          <div className="bg-gray-800 rounded-xl p-4">
            <p className="text-gray-400 text-xs uppercase tracking-wider mb-3">Artifacts</p>
            {artifacts.map(({ playerId, artifact }) => {
              const player = players.find((p) => p.id === playerId);
              const def = ARTIFACT_DEFINITIONS[artifact];
              return (
                <div key={playerId} className="py-1">
                  <span className="text-white font-medium">{player?.name}</span>
                  <span className="text-amber-400 text-sm ml-2">{def?.name}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Play again */}
        {isHost && (
          <button
            onClick={onPlayAgain}
            className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl text-lg"
          >
            Play Again
          </button>
        )}
        {!isHost && (
          <p className="text-center text-gray-500 text-sm">
            Waiting for host to start another game...
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Animated Result Table ────────────────────────────────────────────────────

interface ResultTableProps {
  players: { id: string; name: string }[];
  myPlayerId: string;
  myIdx: number;
  finalCards: { playerId: string; role: RoleType; originalRole: RoleType }[];
  centerFinalCards?: [RoleType, RoleType, RoleType];
  movedPlayerIds: string[];
  revealedPlayerIds: string[];
  artifacts: { playerId: string; artifact: string }[];
  eliminated: string[];
  showTable: boolean;
}

function ResultTable({
  players,
  myPlayerId,
  myIdx,
  finalCards,
  centerFinalCards,
  movedPlayerIds,
  revealedPlayerIds,
  artifacts,
  eliminated,
  showTable,
}: ResultTableProps) {
  const n = players.length;

  return (
    <div
      className="relative mx-auto select-none"
      style={{
        width: TW,
        height: TH,
        opacity: showTable ? 1 : 0,
        transition: "opacity 0.4s ease",
      }}
    >
      {/* Oval table felt */}
      <div
        className="absolute"
        style={{
          left: 10, top: 14,
          width: TW - 20, height: TH - 28,
          borderRadius: "50%",
          background: "radial-gradient(ellipse at 50% 45%, #1d1a45 0%, #0e0c2a 65%, #09081e 100%)",
          border: "2px solid #3730a3",
          boxShadow: "inset 0 0 50px rgba(79,70,229,0.1), inset 0 0 15px rgba(0,0,0,0.4), 0 0 25px rgba(0,0,0,0.5)",
        }}
      />
      <div
        className="absolute pointer-events-none"
        style={{ left: 8, top: 12, width: TW - 16, height: TH - 24, borderRadius: "50%", border: "1px solid rgba(79,70,229,0.2)" }}
      />

      {/* Center cards label */}
      <div
        className="absolute pointer-events-none text-indigo-600 uppercase"
        style={{ left: CX, top: CY - CH / 2 - 17, transform: "translateX(-50%)", fontSize: 8, letterSpacing: "0.18em", whiteSpace: "nowrap", fontWeight: 600 }}
      >
        ── center ──
      </div>

      {/* Center cards */}
      {([0, 1, 2] as const).map((idx) => {
        const pos = getCenterPos(idx);
        const role = centerFinalCards?.[idx];
        return (
          <ResultCard
            key={`c${idx}`}
            x={pos.x}
            y={pos.y}
            cornerLabel={["L", "M", "R"][idx]}
            role={role}
            isFaceUp={false}
            isMoved={false}
            isEliminated={false}
            hasToken={false}
            tokenVisible={false}
            animDelay={idx * 100}
            showTable={showTable}
            variant="center"
          />
        );
      })}

      {/* Player cards */}
      {players.map((player, i) => {
        const relIdx = (i - myIdx + n) % n;
        const pos = getPlayerPos(relIdx, n);
        const isMe = player.id === myPlayerId;
        const cardCY = pos.y + CH / 2;
        const nameAbove = cardCY < CY - 8;
        const card = finalCards.find((c) => c.playerId === player.id);
        const isFaceUp = revealedPlayerIds.includes(player.id);
        const isMoved = movedPlayerIds.includes(player.id);
        const isEliminated = eliminated.includes(player.id);
        const artifact = artifacts.find((a) => a.playerId === player.id);
        const tokenVisible = isMe;

        return (
          <div key={player.id}>
            <ResultCard
              x={pos.x}
              y={pos.y}
              cornerLabel={isMe ? "★" : ""}
              role={card?.role}
              originalRole={card?.originalRole}
              isFaceUp={isFaceUp}
              isMoved={isMoved && !isFaceUp}
              isMe={isMe}
              isEliminated={isEliminated}
              hasToken={!!artifact}
              tokenVisible={tokenVisible}
              tokenName={artifact ? (ARTIFACT_DEFINITIONS[artifact.artifact]?.name ?? artifact.artifact) : undefined}
              animDelay={i * 80 + 300}
              showTable={showTable}
              variant="player"
            />
            {/* Name label */}
            <div
              className="absolute pointer-events-none"
              style={{
                left: pos.x + CW / 2,
                top: nameAbove ? pos.y - 16 : pos.y + CH + 4,
                transform: "translateX(-50%)",
                fontSize: 10,
                fontWeight: isMe ? 700 : 400,
                color: isEliminated ? "#ef4444" : isMe ? "#a5b4fc" : "#6366a8",
                whiteSpace: "nowrap",
                maxWidth: 72,
                overflow: "hidden",
                textOverflow: "ellipsis",
                textShadow: "0 1px 4px rgba(0,0,0,0.95)",
                letterSpacing: isMe ? "0.06em" : "0",
                textDecoration: isEliminated ? "line-through" : "none",
              }}
            >
              {isMe ? "YOU" : player.name}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Individual result card ───────────────────────────────────────────────────

function ResultCard({
  x, y,
  cornerLabel = "",
  role,
  originalRole,
  isFaceUp = false,
  isMoved = false,
  isMe = false,
  isEliminated = false,
  hasToken = false,
  tokenVisible = false,
  tokenName,
  animDelay = 0,
  showTable = false,
  variant = "player",
}: {
  x: number;
  y: number;
  cornerLabel?: string;
  role?: RoleType;
  originalRole?: RoleType;
  isFaceUp?: boolean;
  isMoved?: boolean;
  isMe?: boolean;
  isEliminated?: boolean;
  hasToken?: boolean;
  tokenVisible?: boolean;
  tokenName?: string;
  animDelay?: number;
  showTable?: boolean;
  variant?: "player" | "center";
}) {
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    if (!showTable) return;
    const t = setTimeout(() => setRevealed(true), animDelay + CARD_ANIM_DURATION * 0.5);
    return () => clearTimeout(t);
  }, [showTable, animDelay]);

  const def        = role ? ROLE_DEFINITIONS.find((d) => d.type === role) : undefined;
  const theme      = def ? (TEAM_CARD_THEMES[def.team] ?? TEAM_CARD_THEMES.village) : null;
  const roleChanged = originalRole && role && originalRole !== role;

  // In the result phase all cards are revealed — use team-coloured face for known roles
  const showFace = !!(revealed && role && def && theme);

  const HEADER_H   = 9;
  const NAME_BAR_H = 14;
  const ICON_H     = CH - HEADER_H - NAME_BAR_H;
  const ICON_SIZE  = 16;

  let border: string;
  let shadow: string;

  if (showFace && theme) {
    if (isFaceUp) {
      // Publicly revealed card: brighter, blue glow
      border = `2px solid ${theme.borderColor}`;
      shadow = `0 0 14px ${theme.glowColor}, 0 0 6px rgba(96,165,250,0.4), 0 2px 6px rgba(0,0,0,0.5)`;
    } else if (isMe) {
      border = `2px solid ${theme.borderColor}`;
      shadow = `0 0 10px ${theme.glowColor}, 0 2px 5px rgba(0,0,0,0.5)`;
    } else {
      border = `1.5px solid ${theme.borderColor}`;
      shadow = `0 0 6px ${theme.glowColor}, 0 2px 4px rgba(0,0,0,0.4)`;
    }
  } else if (isMoved) {
    border = "2px solid #818cf8";
    shadow = "0 0 10px rgba(129,140,248,0.6), 0 2px 5px rgba(0,0,0,0.5)";
  } else {
    border = `1.5px solid ${variant === "center" ? "#4c1d95" : "#3730a3"}`;
    shadow = "0 2px 5px rgba(0,0,0,0.5)";
  }

  const bg = showFace && theme
    ? theme.bgGradient
    : variant === "center"
      ? "linear-gradient(135deg, #2d1b6b 0%, #1a0f46 50%, #221456 100%)"
      : "linear-gradient(135deg, #312e81 0%, #1e1b4b 50%, #2d2b7a 100%)";

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: CW,
        height: CH,
        borderRadius: 7,
        background: bg,
        border,
        boxShadow: shadow,
        opacity: isEliminated ? 0.4 : 1,
        transition: `transform ${CARD_ANIM_DURATION}ms ease, opacity 0.3s ease`,
        transform: showTable ? "scale(1)" : "scale(0.8)",
        transitionDelay: `${animDelay}ms`,
        userSelect: "none",
        overflow: "hidden",
      }}
    >
      {showFace && theme ? (
        /* ── Real card face (all cards in result phase) ── */
        <>
          {/* Team colour header */}
          <div style={{
            position: "absolute", top: 0, left: 0, right: 0,
            height: HEADER_H, background: theme.headerColor,
          }} />
          <div style={{
            position: "absolute", top: 0, left: 0, right: 0,
            height: Math.round(HEADER_H * 0.55),
            background: "linear-gradient(to bottom, rgba(255,255,255,0.22), transparent)",
          }} />

          {/* Role icon */}
          <div style={{
            position: "absolute", top: HEADER_H, left: 0, right: 0,
            height: ICON_H,
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <div style={{
              position: "absolute",
              width: ICON_SIZE + 12, height: ICON_SIZE + 12,
              borderRadius: "50%",
              background: `radial-gradient(circle, ${theme.glowColor} 0%, transparent 70%)`,
              opacity: 0.5,
            }} />
            <img
              src={def!.iconUrl}
              alt={def!.name}
              style={{ width: ICON_SIZE, height: ICON_SIZE, position: "relative", zIndex: 1 }}
              draggable={false}
              onError={(e) => { (e.target as HTMLImageElement).style.opacity = "0"; }}
            />
          </div>

          {/* Name bar */}
          <div style={{
            position: "absolute", bottom: 0, left: 0, right: 0,
            height: NAME_BAR_H,
            background: "rgba(0,0,0,0.42)",
            borderTop: `1px solid ${theme.borderColor}33`,
            display: "flex", alignItems: "center", justifyContent: "center",
            paddingLeft: 1, paddingRight: 1,
          }}>
            <span style={{
              fontSize: 5, fontWeight: 700,
              color: theme.textColor, letterSpacing: "0.03em",
              textAlign: "center", lineHeight: 1.1,
              maxWidth: CW - 2, overflow: "hidden",
              whiteSpace: "nowrap", textOverflow: "ellipsis",
            }}>
              {def!.name.toUpperCase()}
            </span>
          </div>

          {/* Was-moved indicator bar at top */}
          {roleChanged && (
            <div style={{
              position: "absolute", top: HEADER_H, left: 0, right: 0,
              height: 3, background: "rgba(129,140,248,0.7)",
            }} />
          )}

          {/* ★ me indicator */}
          {isMe && (
            <div style={{
              position: "absolute", top: HEADER_H + 1, right: 3,
              fontSize: 5, color: theme.textColor, opacity: 0.75, lineHeight: 1,
            }}>★</div>
          )}
        </>
      ) : (
        /* ── Face-down back ── */
        <>
          <div style={{
            position: "absolute", inset: 3, borderRadius: 4,
            border: "1px solid rgba(255,255,255,0.04)",
          }} />
          {cornerLabel && (
            <div style={{
              position: "absolute", bottom: 3, right: 4,
              fontSize: 9, fontWeight: 700,
              color: "rgba(255,255,255,0.25)",
              fontFamily: "monospace", lineHeight: 1,
            }}>
              {cornerLabel}
            </div>
          )}
          {/* Moved indicator */}
          {isMoved && revealed && (
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div className="animate-card-move" style={{
                width: 14, height: 14, borderRadius: "50%",
                background: "rgba(129,140,248,0.15)",
                border: "1px solid rgba(129,140,248,0.6)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <span style={{ fontSize: 7, color: "#818cf8" }}>↔</span>
              </div>
            </div>
          )}
        </>
      )}

      {/* Eliminated skull */}
      {isEliminated && (
        <div style={{
          position: "absolute", inset: 0,
          display: "flex", alignItems: "center", justifyContent: "center",
          background: "rgba(0,0,0,0.45)",
        }}>
          <span style={{ fontSize: 16 }}>☠</span>
        </div>
      )}

      {/* Token badge */}
      {hasToken && revealed && (
        <div
          style={{
            position: "absolute", top: -6, right: -6,
            width: 14, height: 14, borderRadius: "50%",
            background: "#f59e0b", border: "1.5px solid #92400e",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 8, boxShadow: "0 0 6px rgba(245,158,11,0.7)", zIndex: 10,
          }}
          title={tokenVisible ? tokenName : "Token (face down)"}
        >
          {tokenVisible ? "🎭" : "?"}
        </div>
      )}
    </div>
  );
}
