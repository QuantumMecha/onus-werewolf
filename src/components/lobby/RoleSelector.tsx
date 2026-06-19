import { useState } from "react";
import type { RoleType } from "~/server/store/types";
import { ROLE_DEFINITIONS, WEREWOLF_ROLES, ALIEN_EXPANSION_ROLES, BONUS_PACK_ROLES, type RoleDefinition } from "~/server/game/roles";

const TEAM_COLORS: Record<string, string> = {
  village: "border-blue-500 bg-blue-500/10",
  werewolf: "border-red-500 bg-red-500/10",
  tanner: "border-amber-500 bg-amber-500/10",
  none: "border-violet-500 bg-violet-500/10",
  alien: "border-green-500 bg-green-500/10",
  blob: "border-teal-500 bg-teal-500/10",
  independent: "border-gray-500 bg-gray-500/10",
};

const TEAM_BADGE: Record<string, string> = {
  village: "bg-blue-500/20 text-blue-300",
  werewolf: "bg-red-500/20 text-red-300",
  tanner: "bg-amber-500/20 text-amber-300",
  none: "bg-violet-500/20 text-violet-300",
  alien: "bg-green-500/20 text-green-300",
  blob: "bg-teal-500/20 text-teal-300",
  independent: "bg-gray-500/20 text-gray-300",
};

const TEAM_LABEL: Record<string, string> = {
  village: "Village",
  werewolf: "Werewolf",
  tanner: "Tanner",
  none: "Copycat",
  alien: "Alien",
  blob: "Blob",
  independent: "Independent",
};

interface Props {
  selectedRoles: RoleType[];
  playerCount: number;
  isHost: boolean;
  onSetRoles: (roles: RoleType[]) => void;
  discussionMinutes: number;
  onSetTimer: (minutes: number) => void;
}

export default function RoleSelector({
  selectedRoles,
  playerCount,
  isHost,
  onSetRoles,
  discussionMinutes,
  onSetTimer,
}: Props) {
  const [modalRole, setModalRole] = useState<RoleDefinition | null>(null);

  const required = playerCount + 3;

  // Mason ×2 and Alien ×2 are allowed; all other roles are unique.
  function maxForRole(type: RoleType): number {
    if (type === "Mason") return 2;
    if (type === "Alien") return 2;
    return 1;
  }

  const available = ROLE_DEFINITIONS.filter((r) => {
    const count = selectedRoles.filter((s) => s === r.type).length;
    return count < maxForRole(r.type);
  });

  const availableOnuw = available.filter(
    (r) => !ALIEN_EXPANSION_ROLES.includes(r.type) && !BONUS_PACK_ROLES.includes(r.type)
  );
  const availableOnua = available.filter((r) => ALIEN_EXPANSION_ROLES.includes(r.type));
  const availableBonus = available.filter((r) => BONUS_PACK_ROLES.includes(r.type));

  function addRole(role: RoleType) {
    if (!isHost) return;
    const count = selectedRoles.filter((r) => r === role).length;
    if (count >= maxForRole(role)) return;
    onSetRoles([...selectedRoles, role]);
  }

  function removeRole(role: RoleType) {
    if (!isHost) return;
    // Remove only the last occurrence so host can remove one Mason at a time.
    const idx = [...selectedRoles].lastIndexOf(role);
    if (idx === -1) return;
    const next = [...selectedRoles];
    next.splice(idx, 1);
    onSetRoles(next);
  }

  // Validation
  const masonCount = selectedRoles.filter((r) => r === "Mason").length;
  const hasWerewolf = selectedRoles.some((r) =>
    (WEREWOLF_ROLES as readonly string[]).includes(r)
  );
  const countDiff = required - selectedRoles.length;

  const groobCount = selectedRoles.filter((r) => r === "Groob").length;
  const zerbCount = selectedRoles.filter((r) => r === "Zerb").length;
  const syntheticAlienCount = selectedRoles.filter((r) => r === "SyntheticAlien").length;
  const alienCount = selectedRoles.filter((r) => r === "Alien").length;

  const errors: string[] = [];
  if (countDiff > 0) errors.push(`Add ${countDiff} more card${countDiff !== 1 ? "s" : ""}`);
  else if (countDiff < 0) errors.push(`Remove ${-countDiff} card${-countDiff !== 1 ? "s" : ""}`);
  if (!hasWerewolf && selectedRoles.length > 0)
    errors.push("Add at least 1 Werewolf (Werewolf, Alpha Wolf, Mystic Wolf, or Dream Wolf)");
  if (masonCount === 1)
    errors.push("Masons must come in pairs — add a second Mason or remove the first");
  if (groobCount !== zerbCount)
    errors.push("Groob and Zerb must be used together — add or remove to match");
  if (syntheticAlienCount > 0 && alienCount === 0)
    errors.push("Synthetic Alien requires at least 1 Alien card in the deck");

  function RoleCard({ def, selected }: { def: RoleDefinition; selected: boolean }) {
    return (
      <div
        className={`border rounded-xl p-3 cursor-pointer transition-all active:scale-95 ${
          TEAM_COLORS[def.team]
        } ${isHost ? "hover:opacity-80" : ""}`}
        onClick={() => {
          if (isHost) {
            selected ? removeRole(def.type) : addRole(def.type);
          } else {
            setModalRole(def);
          }
        }}
      >
        <div className="flex items-start justify-between gap-1 mb-2">
          <img
            src={def.iconUrl}
            alt=""
            width={40}
            height={40}
            className="opacity-80 flex-shrink-0"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = "none";
            }}
          />
          <button
            className="text-indigo-400 hover:text-white text-xs flex-shrink-0"
            onClick={(e) => {
              e.stopPropagation();
              setModalRole(def);
            }}
          >
            ℹ
          </button>
        </div>
        <p className="text-white font-semibold text-sm leading-snug">{def.name}</p>
        <span
          className={`inline-block text-xs px-1.5 py-0.5 rounded mt-0.5 mb-2 ${
            TEAM_BADGE[def.team]
          }`}
        >
          {TEAM_LABEL[def.team]}
        </span>
        <p className="text-gray-300 text-xs leading-relaxed">{def.description}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Count badge */}
      <div className="flex items-center justify-between">
        <h3 className="text-white font-semibold">Roles</h3>
        <span
          className={`text-sm font-mono px-3 py-1 rounded-full ${
            selectedRoles.length === required
              ? "bg-green-500/20 text-green-300"
              : "bg-indigo-800 text-indigo-300"
          }`}
        >
          {selectedRoles.length} / {required}
        </span>
      </div>

      {/* Validation errors */}
      {errors.length > 0 && (
        <div className="space-y-1">
          {errors.map((msg, i) => (
            <p key={i} className="text-red-400 text-xs flex items-start gap-1.5">
              <span className="flex-shrink-0 mt-0.5">✕</span>
              <span>{msg}</span>
            </p>
          ))}
        </div>
      )}

      {/* Selected roles */}
      {selectedRoles.length > 0 && (
        <div>
          <p className="text-indigo-400 text-xs uppercase tracking-wider mb-2">
            In Game {isHost && <span className="normal-case">(tap to remove)</span>}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {selectedRoles.map((r, i) => {
              const def = ROLE_DEFINITIONS.find((d) => d.type === r)!;
              return <RoleCard key={`${r}-${i}`} def={def} selected={true} />;
            })}
          </div>
        </div>
      )}

      {/* Available roles — ONUW */}
      {availableOnuw.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <p className="text-indigo-400 text-xs uppercase tracking-wider">
              Werewolf Roles
            </p>
            {isHost && <span className="text-indigo-500 text-xs normal-case">(tap to add)</span>}
          </div>
          <div className="grid grid-cols-2 gap-2 opacity-70">
            {availableOnuw.map((def) => (
              <RoleCard key={def.type} def={def} selected={false} />
            ))}
          </div>
        </div>
      )}

      {/* Available roles — ONUA */}
      {availableOnua.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <p className="text-green-500 text-xs uppercase tracking-wider">
              Alien Roles
            </p>
            {isHost && <span className="text-green-600 text-xs normal-case">(tap to add)</span>}
          </div>
          <div className="grid grid-cols-2 gap-2 opacity-70">
            {availableOnua.map((def) => (
              <RoleCard key={def.type} def={def} selected={false} />
            ))}
          </div>
        </div>
      )}

      {/* Available roles — Bonus Pack */}
      {availableBonus.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <p className="text-purple-400 text-xs uppercase tracking-wider">
              Bonus Pack
            </p>
            {isHost && <span className="text-purple-500 text-xs normal-case">(tap to add)</span>}
          </div>
          <div className="grid grid-cols-2 gap-2 opacity-70">
            {availableBonus.map((def) => (
              <RoleCard key={def.type} def={def} selected={false} />
            ))}
          </div>
        </div>
      )}

      {/* Discussion timer (host only) */}
      {isHost && (
        <div className="border-t border-indigo-800 pt-4">
          <label className="block text-indigo-300 text-sm mb-2">
            Discussion timer: <strong className="text-white">{discussionMinutes} min</strong>
          </label>
          <input
            type="range"
            min={1}
            max={10}
            value={discussionMinutes}
            onChange={(e) => onSetTimer(parseInt(e.target.value))}
            className="w-full accent-indigo-500"
          />
          <div className="flex justify-between text-xs text-indigo-500 mt-1">
            <span>1 min</span>
            <span>10 min</span>
          </div>
        </div>
      )}

      {/* Role description modal */}
      {modalRole && (
        <div
          className="fixed inset-0 bg-black/70 z-50 flex items-end justify-center p-4"
          onClick={() => setModalRole(null)}
        >
          <div
            className={`w-full max-w-sm bg-gray-900 border ${
              TEAM_COLORS[modalRole.team]
            } rounded-2xl p-5`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-3 gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={modalRole.iconUrl}
                  alt=""
                  width={48}
                  height={48}
                  className="opacity-90 flex-shrink-0"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = "none";
                  }}
                />
                <div>
                  <h3 className="text-white font-bold text-lg">{modalRole.name}</h3>
                  <span
                    className={`inline-block text-xs px-2 py-0.5 rounded mt-0.5 ${
                      TEAM_BADGE[modalRole.team]
                    }`}
                  >
                    {TEAM_LABEL[modalRole.team]} Team
                  </span>
                </div>
              </div>
              <button
                onClick={() => setModalRole(null)}
                className="text-gray-400 hover:text-white text-2xl leading-none flex-shrink-0"
              >
                ×
              </button>
            </div>
            <p className="text-gray-300 text-sm leading-relaxed">{modalRole.description}</p>
            {modalRole.wakeOrder !== null && (
              <p className="text-indigo-400 text-xs mt-3">Wake order: {modalRole.wakeOrder}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
