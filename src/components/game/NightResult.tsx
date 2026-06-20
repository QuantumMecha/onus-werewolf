import { useEffect, useState } from "react";
import type { ActionResult, RoleType, SerializablePlayer } from "~/server/store/types";
import { ARTIFACT_DEFINITIONS, ROLE_DEFINITIONS } from "~/server/game/roles";
import NightTable, { getPlayerPos, CX, CY, CW, CH, TW } from "./NightTable";
import RoleRevealOverlay from "./RoleRevealOverlay";

// ─── Label parsing helpers ────────────────────────────────────────────────────
function parseCenterIdx(label: string): 0 | 1 | 2 | null {
  if (label.includes("card 1")) return 0;
  if (label.includes("card 2")) return 1;
  if (label.includes("card 3")) return 2;
  return null;
}

function findPlayerByLabel(
  label: string,
  players: SerializablePlayer[]
): SerializablePlayer | undefined {
  return players.find((p) => label.includes(p.name));
}

// ─── Build revealed-role maps from an ActionResult ────────────────────────────
function buildRevealedRoles(
  result: ActionResult,
  players: SerializablePlayer[]
): {
  playerRoles: Partial<Record<string, RoleType>>;
  centerRoles: Partial<Record<0 | 1 | 2, RoleType>>;
} {
  const playerRoles: Partial<Record<string, RoleType>> = {};
  const centerRoles: Partial<Record<0 | 1 | 2, RoleType>> = {};

  if (result.type === "view") {
    for (const { label, role } of result.viewedCards) {
      const ci = parseCenterIdx(label);
      if (ci !== null) {
        centerRoles[ci] = role;
      } else {
        const p = findPlayerByLabel(label, players);
        if (p) playerRoles[p.id] = role;
      }
    }
  } else if (result.type === "reveal" && !result.flippedBack) {
    const target = players.find((p) => p.name === result.targetName);
    if (target) playerRoles[target.id] = result.role;
  }

  return { playerRoles, centerRoles };
}

// ─── Derive animation targets ─────────────────────────────────────────────────
function getAnimTargets(
  result: ActionResult,
  players: SerializablePlayer[],
  myPlayerId: string
): {
  peekPlayers: Set<string>;
  peekCenter:  Set<0 | 1 | 2>;
  movePulse:   Set<string>;
  sleepingMe:  boolean;
} {
  const none = {
    peekPlayers: new Set<string>(),
    peekCenter:  new Set<0 | 1 | 2>(),
    movePulse:   new Set<string>(),
    sleepingMe:  false,
  };

  switch (result.type) {
    case "view": {
      const pp = new Set<string>();
      const pc = new Set<0 | 1 | 2>();
      for (const { label } of result.viewedCards) {
        const ci = parseCenterIdx(label);
        if (ci !== null) {
          pc.add(ci);
        } else {
          const p = findPlayerByLabel(label, players);
          if (p) pp.add(p.id);
        }
      }
      return { ...none, peekPlayers: pp, peekCenter: pc };
    }
    case "swap":
      return { ...none, movePulse: new Set([myPlayerId]) };
    case "no-action":
      return { ...none, sleepingMe: true };
    case "artifact": {
      const mp  = new Set([myPlayerId]);
      const rec = findPlayerByLabel(result.recipient, players);
      if (rec) mp.add(rec.id);
      return { ...none, movePulse: mp };
    }
    case "shielded": {
      const t = players.find((p) => p.name === result.targetName);
      return { ...none, peekPlayers: t ? new Set([t.id]) : new Set() };
    }
    case "reveal": {
      const t = players.find((p) => p.name === result.targetName);
      return { ...none, peekPlayers: t ? new Set([t.id]) : new Set() };
    }
  }
}

// ─── Role badge ───────────────────────────────────────────────────────────────
const TEAM_COLOR: Record<string, string> = {
  village:     "text-blue-400",
  werewolf:    "text-red-400",
  tanner:      "text-amber-400",
  alien:       "text-green-400",
  none:        "text-violet-400",
  independent: "text-fuchsia-400",
  blob:        "text-lime-400",
};

function RoleBadge({ role }: { role: RoleType }) {
  const d = ROLE_DEFINITIONS.find((r) => r.type === role);
  if (!d) return <span className="text-white font-bold">{role}</span>;
  return (
    <div className="flex items-center gap-1.5">
      <img src={d.iconUrl} alt={d.name} style={{ width: 14, height: 14 }} />
      <span className={`font-bold ${TEAM_COLOR[d.team] ?? "text-white"}`}>{d.name}</span>
    </div>
  );
}

// ─── Props ────────────────────────────────────────────────────────────────────
interface Props {
  result:      ActionResult;
  isHost:      boolean;
  players:     SerializablePlayer[];
  myPlayerId:  string;
  onContinue:  () => void;
}

// ─── Main component ───────────────────────────────────────────────────────────
type AnimPhase = "intro" | "animating" | "done";

export default function NightResult({
  result,
  isHost,
  players,
  myPlayerId,
  onContinue,
}: Props) {
  const [phase, setPhase] = useState<AnimPhase>("intro");
  const [showSwapReveal,  setShowSwapReveal]  = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase("animating"), 550);
    const t2 = setTimeout(() => setPhase("done"),      2300);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);

  // Show role-reveal overlay after animations settle for swap results
  useEffect(() => {
    if (result.type === "swap" && result.yourNewRole && phase === "done") {
      const t = setTimeout(() => setShowSwapReveal(true), 700);
      return () => clearTimeout(t);
    }
  }, [phase, result]);

  const { peekPlayers, peekCenter, movePulse, sleepingMe } = getAnimTargets(
    result, players, myPlayerId
  );

  const { playerRoles: revealedPlayerRoles, centerRoles: revealedCenterRoles } =
    buildRevealedRoles(result, players);

  const n    = players.length;
  const myPos = getPlayerPos(0, n);
  const myCX  = myPos.x + CW / 2;
  const myCY  = myPos.y;

  // Context note for the swap overlay
  const swapContextNote =
    result.type === "swap" && result.detail ? result.detail : undefined;

  return (
    <>
      {/* ── Swap role reveal overlay ── */}
      {showSwapReveal && result.type === "swap" && result.yourNewRole && (
        <RoleRevealOverlay
          role={result.yourNewRole}
          title="You Are Now…"
          contextNote={swapContextNote}
          onDismiss={() => setShowSwapReveal(false)}
        />
      )}

      <div className="min-h-screen bg-indigo-950 flex flex-col items-center pb-6 pt-3 px-3">
        {/* Header */}
        <div className="w-full max-w-sm mb-3">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🌙</span>
            <div>
              <p className="text-white font-bold text-sm leading-tight">Night Result</p>
              <p className="text-indigo-400 text-xs">What happened while you slept…</p>
            </div>
          </div>
        </div>

        {/* Animated table — shows revealed card faces during peek */}
        <div className="w-full max-w-sm relative">
          <NightTable
            players={players}
            myPlayerId={myPlayerId}
            revealedPlayerRoles={
              phase === "animating" || phase === "done" ? revealedPlayerRoles : {}
            }
            revealedCenterRoles={
              phase === "animating" || phase === "done" ? revealedCenterRoles : {}
            }
            peekPlayers={phase === "animating" || phase === "done" ? peekPlayers : new Set()}
            peekCenter={phase === "animating"  || phase === "done" ? peekCenter  : new Set()}
            movePulseCards={phase === "animating" || phase === "done" ? movePulse : new Set()}
          />

          {/* Sleeping Zs */}
          {sleepingMe && (phase === "animating" || phase === "done") && (
            <>
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="absolute pointer-events-none font-bold text-indigo-300 animate-float-z"
                  style={{
                    left: myCX + (i - 1) * 10 - 6,
                    top:  myCY - 8,
                    fontSize:            14 - i * 2,
                    animationDelay:      `${i * 0.55}s`,
                    animationFillMode:   "both",
                    zIndex:              10,
                  }}
                >
                  z
                </div>
              ))}
            </>
          )}

          {/* Swap annotation */}
          {result.type === "swap" && result.yourNewRole && (phase === "animating" || phase === "done") && (
            <div
              className="absolute pointer-events-none animate-fade-in-up"
              style={{
                left: myCX, top: myCY - 28,
                transform: "translateX(-50%)",
                whiteSpace: "nowrap",
              }}
            >
              <span className="bg-indigo-700 text-indigo-100 text-xs font-semibold px-2 py-0.5 rounded-full border border-indigo-500">
                ↓ new role
              </span>
            </div>
          )}

          {/* Artifact sparkle */}
          {result.type === "artifact" && (phase === "animating" || phase === "done") && (
            <div
              className="absolute pointer-events-none animate-fade-in-up"
              style={{ left: TW / 2, top: CY - 10, transform: "translateX(-50%)" }}
            >
              <span className="text-amber-400 text-xl">✨</span>
            </div>
          )}

          {/* Reveal badge */}
          {result.type === "reveal" && (phase === "animating" || phase === "done") && (() => {
            const target = players.find((p) => p.name === result.targetName);
            if (!target) return null;
            const myIdx2  = players.findIndex((p) => p.id === myPlayerId);
            const tIdx    = players.findIndex((p) => p.id === target.id);
            const relIdx  = (tIdx - myIdx2 + n) % n;
            const pos     = getPlayerPos(relIdx, n);
            return (
              <div
                className="absolute pointer-events-none animate-fade-in-up"
                style={{
                  left:  pos.x + CW / 2,
                  top:   pos.y - 22,
                  transform: "translateX(-50%)",
                  whiteSpace: "nowrap",
                }}
              >
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                  result.flippedBack
                    ? "bg-red-900/80 text-red-300 border border-red-700"
                    : "bg-blue-900/80 text-blue-200 border border-blue-600"
                }`}>
                  {result.flippedBack ? "🔒 hidden" : "👁 revealed"}
                </span>
              </div>
            );
          })()}
        </div>

        {/* Result text */}
        <div className="w-full max-w-sm mt-3 space-y-3">
          {phase !== "done" ? (
            <div className="bg-indigo-900/40 border border-indigo-700/30 rounded-2xl p-5 flex items-center justify-center gap-3 min-h-[80px]">
              <span className="text-indigo-500 text-sm">
                {phase === "intro" ? "Revealing…" : "Processing night actions…"}
              </span>
              <span className="text-indigo-600 animate-pulse">●●●</span>
            </div>
          ) : (
            <div className="bg-indigo-900/50 border border-indigo-700 rounded-2xl p-5 animate-fade-in-up">
              <ResultContent result={result} />
            </div>
          )}

          {/* Continue / waiting */}
          {phase === "done" && (
            isHost ? (
              <button
                onClick={onContinue}
                className="w-full bg-amber-600 hover:bg-amber-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl text-sm animate-fade-in-up"
              >
                Start Discussion →
              </button>
            ) : (
              <p className="text-center text-indigo-400 text-xs animate-fade-in-up">
                Waiting for the host to start discussion…
              </p>
            )
          )}
        </div>
      </div>
    </>
  );
}

// ─── Result text content ──────────────────────────────────────────────────────
function ResultContent({ result }: { result: ActionResult }) {
  switch (result.type) {
    case "view":
      return (
        <div className="space-y-3">
          <p className="text-indigo-400 text-xs uppercase tracking-wider mb-1">Cards you saw</p>
          {result.viewedCards.map((c, i) => (
            <div
              key={i}
              className="flex items-center justify-between py-1.5 border-b border-indigo-800/40 last:border-0"
            >
              <span className="text-indigo-300 text-sm">{c.label}</span>
              <RoleBadge role={c.role} />
            </div>
          ))}
        </div>
      );

    case "swap":
      return (
        <div className="space-y-2">
          {result.yourNewRole && (
            <div className="flex items-center justify-between mb-1">
              <span className="text-indigo-300 text-sm">Your new role</span>
              <RoleBadge role={result.yourNewRole} />
            </div>
          )}
          <p className="text-gray-300 text-sm">{result.detail}</p>
          {result.yourNewRole && (
            <p className="text-indigo-500 text-xs mt-2">
              Tap the button below to see your full role details →
            </p>
          )}
        </div>
      );

    case "no-action":
      return (
        <p className="text-indigo-300 text-center text-sm">
          😴 {result.reason}
        </p>
      );

    case "artifact":
      return (
        <div className="space-y-1">
          <p className="text-indigo-300 text-sm">
            You gave <strong className="text-white">{result.recipient}</strong> an artifact:
          </p>
          <p className="text-amber-400 font-semibold text-sm">
            {ARTIFACT_DEFINITIONS[result.artifact]?.name}
          </p>
          <p className="text-gray-400 text-xs">
            {ARTIFACT_DEFINITIONS[result.artifact]?.description}
          </p>
        </div>
      );

    case "shielded":
      return (
        <p className="text-indigo-300 text-sm">
          🛡 <strong className="text-white">{result.targetName}</strong>&apos;s card is protected by the Sentinel.
        </p>
      );

    case "reveal":
      return (
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-indigo-300 text-sm">{result.targetName}&apos;s card</span>
            <RoleBadge role={result.role} />
          </div>
          {result.flippedBack ? (
            <p className="text-red-400 text-xs">⚠ Werewolf or Tanner — flipped back face-down.</p>
          ) : (
            <p className="text-green-400 text-xs">✓ Now visible to all during discussion.</p>
          )}
        </div>
      );
  }
}
