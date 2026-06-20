import type { RoleDefinition } from "~/server/game/roles";
import { ROLE_DEFINITIONS } from "~/server/game/roles";
import type { SerializablePlayer, RoleType } from "~/server/store/types";

// ─── Layout constants ────────────────────────────────────────────────────────
export const TW = 310;
export const TH = 296;
export const CX = TW / 2;  // 155
export const CY = 142;
export const ERX = 114;
export const ERY = 86;
export const CW = 44;   // card width  (was 38)
export const CH = 60;   // card height (was 52)

// ─── Card face dimensions ────────────────────────────────────────────────────
const HEADER_H   = 9;
const NAME_BAR_H = 14;
const ICON_AREA_H = CH - HEADER_H - NAME_BAR_H; // 37
const ICON_SIZE   = 20;

// ─── Team card themes ────────────────────────────────────────────────────────
export type TeamCardTheme = {
  bgGradient:   string;
  headerColor:  string;
  borderColor:  string;
  textColor:    string;
  glowColor:    string;
};

export const TEAM_CARD_THEMES: Record<string, TeamCardTheme> = {
  village: {
    bgGradient:  "linear-gradient(160deg, #1e3a5f 0%, #0f2640 60%, #0a1d34 100%)",
    headerColor: "#1d4ed8",
    borderColor: "#3b82f6",
    textColor:   "#93c5fd",
    glowColor:   "rgba(59,130,246,0.5)",
  },
  werewolf: {
    bgGradient:  "linear-gradient(160deg, #5f1e1e 0%, #400f0f 60%, #2d0808 100%)",
    headerColor: "#991b1b",
    borderColor: "#ef4444",
    textColor:   "#fca5a5",
    glowColor:   "rgba(239,68,68,0.55)",
  },
  tanner: {
    bgGradient:  "linear-gradient(160deg, #5f3a0e 0%, #402200 60%, #2d1800 100%)",
    headerColor: "#b45309",
    borderColor: "#f59e0b",
    textColor:   "#fcd34d",
    glowColor:   "rgba(245,158,11,0.5)",
  },
  alien: {
    bgGradient:  "linear-gradient(160deg, #0f3f1e 0%, #082a12 60%, #041a0a 100%)",
    headerColor: "#15803d",
    borderColor: "#22c55e",
    textColor:   "#86efac",
    glowColor:   "rgba(34,197,94,0.5)",
  },
  none: {
    bgGradient:  "linear-gradient(160deg, #3b1f6b 0%, #27104a 60%, #1a0a34 100%)",
    headerColor: "#6d28d9",
    borderColor: "#a855f7",
    textColor:   "#d8b4fe",
    glowColor:   "rgba(168,85,247,0.5)",
  },
  independent: {
    bgGradient:  "linear-gradient(160deg, #451f3a 0%, #2a1020 60%, #1a0a14 100%)",
    headerColor: "#9d174d",
    borderColor: "#ec4899",
    textColor:   "#f9a8d4",
    glowColor:   "rgba(236,72,153,0.5)",
  },
  blob: {
    bgGradient:  "linear-gradient(160deg, #1f4f1e 0%, #0f3012 60%, #091e0a 100%)",
    headerColor: "#166534",
    borderColor: "#4ade80",
    textColor:   "#a7f3d0",
    glowColor:   "rgba(74,222,128,0.5)",
  },
};

// ─── Position helpers ────────────────────────────────────────────────────────
export function getPlayerPos(relIdx: number, total: number): { x: number; y: number } {
  const angle = Math.PI / 2 - (2 * Math.PI * relIdx) / total;
  return {
    x: CX + ERX * Math.cos(angle) - CW / 2,
    y: CY + ERY * Math.sin(angle) - CH / 2,
  };
}

export function getCenterPos(idx: 0 | 1 | 2): { x: number; y: number } {
  const gap = 5;
  const totalW = 3 * CW + 2 * gap;
  return {
    x: CX - totalW / 2 + idx * (CW + gap),
    y: CY - CH / 2 - 2,
  };
}

// ─── Props ───────────────────────────────────────────────────────────────────
export interface NightTableProps {
  players:          SerializablePlayer[];
  myPlayerId:       string;
  myRole?:          RoleType | null;
  shieldedPlayerId?: string | null;
  revealedPlayerRoles?: Partial<Record<string, RoleType>>;
  revealedCenterRoles?: Partial<Record<0 | 1 | 2, RoleType>>;

  selectablePlayers?: Set<string>;
  selectableCenter?:  Set<0 | 1 | 2>;
  selectedPlayers?:   Set<string>;
  selectedCenter?:    Set<0 | 1 | 2>;
  peekPlayers?:       Set<string>;
  peekCenter?:        Set<0 | 1 | 2>;
  movePulseCards?:    Set<string>;

  onClickPlayer?: (id: string) => void;
  onClickCenter?: (idx: 0 | 1 | 2) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function NightTable({
  players,
  myPlayerId,
  myRole,
  shieldedPlayerId,
  revealedPlayerRoles = {},
  revealedCenterRoles = {},
  selectablePlayers   = new Set(),
  selectableCenter    = new Set(),
  selectedPlayers     = new Set(),
  selectedCenter      = new Set(),
  peekPlayers         = new Set(),
  peekCenter          = new Set(),
  movePulseCards      = new Set(),
  onClickPlayer,
  onClickCenter,
}: NightTableProps) {
  const myIdx = players.findIndex((p) => p.id === myPlayerId);
  const n = players.length;

  return (
    <div className="relative mx-auto select-none" style={{ width: TW, height: TH }}>
      {/* Oval table felt */}
      <div
        className="absolute"
        style={{
          left: 10, top: 14,
          width: TW - 20, height: TH - 28,
          borderRadius: "50%",
          background:
            "radial-gradient(ellipse at 50% 45%, #1d1a45 0%, #0e0c2a 65%, #09081e 100%)",
          border: "2px solid #3730a3",
          boxShadow:
            "inset 0 0 50px rgba(79,70,229,0.1), inset 0 0 15px rgba(0,0,0,0.4), 0 0 25px rgba(0,0,0,0.5)",
        }}
      />
      <div
        className="absolute pointer-events-none"
        style={{
          left: 8, top: 12,
          width: TW - 16, height: TH - 24,
          borderRadius: "50%",
          border: "1px solid rgba(79,70,229,0.2)",
        }}
      />

      {/* Center cards label */}
      <div
        className="absolute pointer-events-none text-indigo-600 uppercase"
        style={{
          left: CX,
          top: CY - CH / 2 - 17,
          transform: "translateX(-50%)",
          fontSize: 8,
          letterSpacing: "0.18em",
          whiteSpace: "nowrap",
          fontWeight: 600,
        }}
      >
        ── center ──
      </div>

      {/* Center cards */}
      {([0, 1, 2] as const).map((idx) => {
        const pos = getCenterPos(idx);
        const revRole = revealedCenterRoles[idx];
        const revDef  = revRole ? ROLE_DEFINITIONS.find((d) => d.type === revRole) ?? null : null;
        return (
          <GameCard
            key={`c${idx}`}
            x={pos.x}
            y={pos.y}
            cornerLabel={["L", "M", "R"][idx]}
            isSelectable={selectableCenter.has(idx)}
            isSelected={selectedCenter.has(idx)}
            isPeeking={peekCenter.has(idx)}
            variant="center"
            roleDef={revDef}
            onClick={selectableCenter.has(idx) ? () => onClickCenter?.(idx) : undefined}
          />
        );
      })}

      {/* Player cards */}
      {players.map((player, i) => {
        const relIdx   = (i - myIdx + n) % n;
        const pos      = getPlayerPos(relIdx, n);
        const isMe     = player.id === myPlayerId;
        const isShielded = player.id === shieldedPlayerId;
        const cardCY   = pos.y + CH / 2;
        const nameAbove = cardCY < CY - 8;

        const displayRole = isMe ? myRole : revealedPlayerRoles[player.id];
        const displayDef  = displayRole
          ? ROLE_DEFINITIONS.find((d) => d.type === displayRole) ?? null
          : null;

        return (
          <div key={player.id}>
            <GameCard
              x={pos.x}
              y={pos.y}
              cornerLabel={isMe ? "★" : ""}
              isMe={isMe}
              isSelectable={selectablePlayers.has(player.id)}
              isSelected={selectedPlayers.has(player.id)}
              isShielded={isShielded}
              isPeeking={peekPlayers.has(player.id)}
              isMovePulse={movePulseCards.has(player.id)}
              variant="player"
              roleDef={displayDef}
              onClick={
                selectablePlayers.has(player.id)
                  ? () => onClickPlayer?.(player.id)
                  : undefined
              }
            />
            {/* Player name label */}
            <div
              className="absolute pointer-events-none"
              style={{
                left: pos.x + CW / 2,
                top: nameAbove ? pos.y - 16 : pos.y + CH + 4,
                transform: "translateX(-50%)",
                fontSize: 10,
                fontWeight: isMe ? 700 : 400,
                color: isMe ? "#a5b4fc" : "#6366a8",
                whiteSpace: "nowrap",
                maxWidth: 72,
                overflow: "hidden",
                textOverflow: "ellipsis",
                textShadow: "0 1px 4px rgba(0,0,0,0.95)",
                letterSpacing: isMe ? "0.06em" : "0",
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

// ─── Single card slot ─────────────────────────────────────────────────────────
function GameCard({
  x,
  y,
  cornerLabel  = "",
  isMe         = false,
  isSelectable = false,
  isSelected   = false,
  isShielded   = false,
  isPeeking    = false,
  isMovePulse  = false,
  variant      = "player",
  onClick,
  roleDef      = null,
}: {
  x:             number;
  y:             number;
  cornerLabel?:  string;
  isMe?:         boolean;
  isSelectable?: boolean;
  isSelected?:   boolean;
  isShielded?:   boolean;
  isPeeking?:    boolean;
  isMovePulse?:  boolean;
  variant?:      "player" | "center";
  onClick?:      () => void;
  roleDef?:      RoleDefinition | null;
}) {
  const hasFace = roleDef !== null;
  const theme   = hasFace ? (TEAM_CARD_THEMES[roleDef!.team] ?? TEAM_CARD_THEMES.village) : null;

  // ── Border / shadow / animation based on interaction state ──────────────
  let border:    string;
  let shadow:    string;
  let animClass  = "";

  if (isPeeking) {
    animClass = "animate-card-peek";
    border = hasFace && theme
      ? `2px solid ${theme.borderColor}`
      : "2px solid #60a5fa";
    shadow = hasFace && theme
      ? `0 0 14px ${theme.glowColor}, 0 2px 6px rgba(0,0,0,0.5)`
      : "0 0 14px rgba(96,165,250,0.75), 0 2px 6px rgba(0,0,0,0.5)";
  } else if (isMovePulse) {
    border    = "2px solid #818cf8";
    shadow    = "0 2px 5px rgba(0,0,0,0.5)";
    animClass = "animate-card-move";
  } else if (isSelected) {
    border = "2px solid #22d3ee";
    shadow = "0 0 12px rgba(34,211,238,0.8), 0 2px 6px rgba(0,0,0,0.5)";
  } else if (isSelectable) {
    border    = "2px solid #f59e0b";
    shadow    = "0 0 8px rgba(245,158,11,0.6), 0 2px 5px rgba(0,0,0,0.55)";
    animClass = "animate-pulse-amber";
  } else if (hasFace && theme) {
    border = `1.5px solid ${theme.borderColor}`;
    shadow = `0 0 8px ${theme.glowColor}, 0 2px 5px rgba(0,0,0,0.5)`;
  } else if (isShielded) {
    border = "1.5px solid #374151";
    shadow = "0 2px 4px rgba(0,0,0,0.4)";
  } else {
    border = variant === "center" ? "1.5px solid #4c1d95" : "1.5px solid #3730a3";
    shadow = "0 2px 5px rgba(0,0,0,0.5)";
  }

  const bg = hasFace && theme
    ? theme.bgGradient
    : variant === "center"
      ? "linear-gradient(135deg, #2d1b6b 0%, #1a0f46 50%, #221456 100%)"
      : "linear-gradient(135deg, #312e81 0%, #1e1b4b 50%, #2d2b7a 100%)";

  return (
    <div
      role={isSelectable ? "button" : undefined}
      tabIndex={isSelectable ? 0 : undefined}
      onClick={onClick}
      className={animClass}
      style={{
        position:   "absolute",
        left:       x,
        top:        y,
        width:      CW,
        height:     CH,
        borderRadius: 7,
        background: bg,
        border,
        boxShadow:  shadow,
        cursor:     isSelectable ? "pointer" : "default",
        transition: "transform 0.15s ease",
        transform:  isSelected ? "scale(1.1)" : "scale(1)",
        opacity:    isShielded ? 0.45 : 1,
        userSelect: "none",
        overflow:   "hidden",
      }}
    >
      {hasFace && theme ? (
        /* ── FACE-UP content ── */
        <>
          {/* Team color header strip */}
          <div style={{
            position: "absolute",
            top: 0, left: 0, right: 0,
            height: HEADER_H,
            background: theme.headerColor,
          }} />
          {/* Header shine */}
          <div style={{
            position: "absolute",
            top: 0, left: 0, right: 0,
            height: Math.round(HEADER_H * 0.55),
            background: "linear-gradient(to bottom, rgba(255,255,255,0.22), transparent)",
          }} />

          {/* Role icon */}
          <div style={{
            position: "absolute",
            top:   HEADER_H,
            left:  0, right: 0,
            height: ICON_AREA_H,
            display:        "flex",
            alignItems:     "center",
            justifyContent: "center",
          }}>
            {/* Subtle glow behind icon */}
            <div style={{
              position: "absolute",
              width: ICON_SIZE + 16, height: ICON_SIZE + 16,
              borderRadius: "50%",
              background: `radial-gradient(circle, ${theme.glowColor} 0%, transparent 70%)`,
              opacity: 0.55,
            }} />
            <img
              src={roleDef!.iconUrl}
              alt={roleDef!.name}
              style={{ width: ICON_SIZE, height: ICON_SIZE, position: "relative", zIndex: 1 }}
              draggable={false}
              onError={(e) => { (e.target as HTMLImageElement).style.opacity = "0"; }}
            />
          </div>

          {/* Role name bar */}
          <div style={{
            position: "absolute",
            bottom: 0, left: 0, right: 0,
            height: NAME_BAR_H,
            background: "rgba(0,0,0,0.42)",
            borderTop: `1px solid ${theme.borderColor}33`,
            display:        "flex",
            alignItems:     "center",
            justifyContent: "center",
            paddingLeft: 2, paddingRight: 2,
          }}>
            <span style={{
              fontSize:      5.5,
              fontWeight:    700,
              color:         theme.textColor,
              letterSpacing: "0.04em",
              textAlign:     "center",
              lineHeight:    1.1,
              maxWidth:      CW - 4,
              overflow:      "hidden",
              whiteSpace:    "nowrap",
              textOverflow:  "ellipsis",
            }}>
              {roleDef!.name.toUpperCase()}
            </span>
          </div>

          {/* Star me-indicator */}
          {isMe && (
            <div style={{
              position: "absolute",
              top:   HEADER_H + 1,
              right: 3,
              fontSize: 5.5,
              color:   theme.textColor,
              opacity: 0.7,
              lineHeight: 1,
            }}>★</div>
          )}
        </>
      ) : (
        /* ── FACE-DOWN content ── */
        <>
          {/* Diagonal texture */}
          <div style={{
            position: "absolute",
            inset: 3,
            borderRadius: 4,
            border: "1px solid rgba(255,255,255,0.04)",
            background: isSelectable || isSelected || isPeeking
              ? undefined
              : "repeating-linear-gradient(45deg,transparent,transparent 5px,rgba(255,255,255,0.012) 5px,rgba(255,255,255,0.012) 6px)",
          }} />

          {/* Moon decoration (when idle) */}
          {!isSelectable && !isSelected && !isPeeking && !isMovePulse && (
            <div style={{
              position: "absolute",
              inset: 0,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <div style={{
                width: 20, height: 20,
                borderRadius: "50%",
                border: "1px solid rgba(99,102,241,0.22)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 11, opacity: 0.28, color: "#818cf8",
              }}>🌙</div>
            </div>
          )}

          {/* Corner label */}
          {cornerLabel && (
            <div style={{
              position: "absolute",
              bottom: 3, right: 4,
              fontSize: 9, fontWeight: 700,
              color: isSelected
                ? "rgba(34,211,238,0.55)"
                : isSelectable
                  ? "rgba(245,158,11,0.55)"
                  : "rgba(255,255,255,0.18)",
              fontFamily: "monospace",
              lineHeight: 1,
            }}>
              {cornerLabel}
            </div>
          )}
        </>
      )}

      {/* ── Overlays (always on top) ── */}

      {/* Shield */}
      {isShielded && (
        <div style={{
          position: "absolute",
          inset: 0,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 18,
        }}>🛡</div>
      )}

      {/* Selection checkmark */}
      {isSelected && (
        <div style={{
          position: "absolute",
          top: 2, right: 2,
          width: 14, height: 14,
          borderRadius: "50%",
          background: "#22d3ee",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 8, color: "#000", fontWeight: 900, lineHeight: 1,
        }}>✓</div>
      )}

      {/* Tap indicator */}
      {isSelectable && !isSelected && (
        <div style={{
          position: "absolute",
          inset: 0,
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <div style={{
            width: 18, height: 18,
            borderRadius: "50%",
            background: "rgba(245,158,11,0.12)",
            border: "1px solid rgba(245,158,11,0.5)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 10,
            color: "rgba(245,158,11,0.85)",
            lineHeight: 1,
          }}>✦</div>
        </div>
      )}
    </div>
  );
}
