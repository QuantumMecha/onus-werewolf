import type { RoleType } from "~/server/store/types";
import { ROLE_DEFINITIONS } from "~/server/game/roles";
import { TEAM_CARD_THEMES } from "./NightTable";

// ─── Team labels ──────────────────────────────────────────────────────────────
const TEAM_LABEL: Record<string, string> = {
  village:     "Village",
  werewolf:    "Werewolf",
  tanner:      "Tanner",
  alien:       "Alien",
  blob:        "Blob",
  independent: "Independent",
  none:        "Unknown",
};

// ─── Role-specific strategy tips ─────────────────────────────────────────────
const ROLE_TIPS: Partial<Record<RoleType, string>> = {
  Werewolf:       "Look for other open eyes — they're your pack. If you're the lone wolf, you may peek at one center card.",
  AlphaWolf:      "You can silently turn a villager into a Werewolf using the secret wolf card in the center.",
  MysticWolf:     "You know one player's true role, but they don't know you're a wolf. Use that knowledge.",
  DreamWolf:      "You didn't wake, but other werewolves will see you when they check for teammates.",
  Minion:         "You're on the wolf team but they don't know it. Protect them at all costs during the vote!",
  Tanner:         "You WANT to die. Act suspicious — make yourself the biggest target in the room!",
  Drunk:          "You swapped your card blind. Bluff any role you like during discussion.",
  Hunter:         "If you die, the player you voted for also dies. Make every vote count.",
  Prince:         "Votes against you don't count. If you get the most votes, the next-highest goes instead.",
  Insomniac:      "Your card was just checked — if it changed, someone moved it during the night.",
  Mason:          "If no other Mason woke with you, the other Mason card is in the center.",
  ParanormalInvestigator: "You became a new role! Your original investigation is over — now play your new role.",
  Doppelganger:   "You copied this role. Act as if you started the game with this card from the beginning.",
  Robber:         "You stole this role but did NOT perform its night action. Decide what to claim publicly.",
  Witch:          "You swapped a center card in. You are now this role — decide how to play it.",
  Bodyguard:      "Point at someone during the vote phase. If they'd be eliminated, the second-highest goes instead.",
  Blob:           "Your two seat-neighbors have been absorbed. You all win together — protect each other!",
  SyntheticAlien: "You win only if eliminated. Draw suspicion without being too obvious.",
};

// ─── Props ────────────────────────────────────────────────────────────────────
interface Props {
  role:         RoleType;
  title?:       string;
  contextNote?: string;
  onDismiss:    () => void;
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function RoleRevealOverlay({
  role,
  title = "Your Role",
  contextNote,
  onDismiss,
}: Props) {
  const def = ROLE_DEFINITIONS.find((d) => d.type === role);
  if (!def) return null;

  const theme      = TEAM_CARD_THEMES[def.team] ?? TEAM_CARD_THEMES.village;
  const teamLabel  = TEAM_LABEL[def.team] ?? def.team;
  const tip        = ROLE_TIPS[role];

  const CARD_W          = 130;
  const CARD_H          = 184;
  const CARD_HEADER_H   = 22;
  const CARD_NAME_H     = 36;
  const CARD_ICON_AREA  = CARD_H - CARD_HEADER_H - CARD_NAME_H; // 126
  const CARD_ICON_SIZE  = 54;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center px-5 py-6"
      style={{ background: "rgba(2,2,10,0.9)", backdropFilter: "blur(6px)" }}
      onClick={onDismiss}
    >
      <div
        className="w-full max-w-xs flex flex-col items-center gap-4 animate-role-reveal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Title */}
        <div className="text-center">
          <p className="text-xs uppercase tracking-[0.22em] font-semibold mb-1.5"
            style={{ color: theme.textColor }}>
            {title}
          </p>
          <div className="h-px w-16 mx-auto rounded-full" style={{ background: theme.borderColor }} />
        </div>

        {/* Card visual */}
        <div
          className="relative rounded-2xl overflow-hidden shadow-2xl animate-card-flip-in"
          style={{
            width:      CARD_W,
            height:     CARD_H,
            background: theme.bgGradient,
            border:     `2px solid ${theme.borderColor}`,
            boxShadow:  `0 0 40px ${theme.glowColor}, 0 24px 48px rgba(0,0,0,0.7)`,
          }}
        >
          {/* Team header */}
          <div style={{
            position: "absolute",
            top: 0, left: 0, right: 0,
            height: CARD_HEADER_H,
            background: theme.headerColor,
          }}>
            <div style={{
              position: "absolute", inset: 0,
              background: "linear-gradient(to bottom, rgba(255,255,255,0.28), transparent)",
            }} />
            <div style={{
              position: "absolute", inset: 0,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              <span style={{
                fontSize: 9, fontWeight: 700,
                letterSpacing: "0.16em",
                color: "rgba(255,255,255,0.92)",
                textTransform: "uppercase",
              }}>
                {teamLabel} Team
              </span>
            </div>
          </div>

          {/* Icon area */}
          <div style={{
            position: "absolute",
            top: CARD_HEADER_H, left: 0, right: 0,
            height: CARD_ICON_AREA,
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            {/* Radial glow */}
            <div style={{
              position:     "absolute",
              width:        CARD_ICON_SIZE + 44,
              height:       CARD_ICON_SIZE + 44,
              borderRadius: "50%",
              background:   `radial-gradient(circle, ${theme.glowColor} 0%, transparent 70%)`,
              opacity:      0.6,
            }} />
            {/* Outer ring */}
            <div style={{
              position:     "absolute",
              width:        CARD_ICON_SIZE + 24,
              height:       CARD_ICON_SIZE + 24,
              borderRadius: "50%",
              border:       `1px solid ${theme.borderColor}40`,
            }} />
            <img
              src={def.iconUrl}
              alt={def.name}
              style={{ width: CARD_ICON_SIZE, height: CARD_ICON_SIZE, position: "relative", zIndex: 1 }}
              draggable={false}
            />
          </div>

          {/* Name bar */}
          <div style={{
            position: "absolute",
            bottom: 0, left: 0, right: 0,
            height: CARD_NAME_H,
            background: "rgba(0,0,0,0.55)",
            borderTop:  `1px solid ${theme.borderColor}44`,
            display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center",
            gap: 1,
          }}>
            <span style={{
              fontSize:      13,
              fontWeight:    800,
              color:         theme.textColor,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              lineHeight:    1,
            }}>
              {def.name}
            </span>
          </div>
        </div>

        {/* Role info panel */}
        <div className="w-full space-y-3">
          {/* Description */}
          <div
            className="rounded-xl px-4 py-3"
            style={{
              background:   `${theme.headerColor}22`,
              border:       `1px solid ${theme.borderColor}33`,
            }}
          >
            <p className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.85)" }}>
              {def.description}
            </p>
          </div>

          {/* Context note (role change, PI conversion, etc.) */}
          {contextNote && (
            <div className="flex items-start gap-2 rounded-xl px-3 py-2.5 bg-amber-900/30 border border-amber-700/50">
              <span className="text-amber-400 text-sm mt-0.5 shrink-0">⚠</span>
              <p className="text-amber-300 text-xs leading-relaxed">{contextNote}</p>
            </div>
          )}

          {/* Strategy tip */}
          {tip && (
            <div className="flex items-start gap-2 rounded-xl px-3 py-2.5 bg-indigo-900/40 border border-indigo-700/40">
              <span className="text-indigo-400 text-sm mt-0.5 shrink-0">💡</span>
              <p className="text-indigo-300 text-xs leading-relaxed">{tip}</p>
            </div>
          )}
        </div>

        {/* Dismiss */}
        <button
          onClick={onDismiss}
          className="w-full py-3.5 rounded-2xl font-bold text-sm transition-all active:scale-95"
          style={{
            background: theme.headerColor,
            color:      theme.textColor,
            boxShadow:  `0 0 20px ${theme.glowColor}`,
            border:     `1px solid ${theme.borderColor}66`,
          }}
        >
          Got it →
        </button>

        <p className="text-gray-600 text-xs">or tap anywhere to continue</p>
      </div>
    </div>
  );
}
