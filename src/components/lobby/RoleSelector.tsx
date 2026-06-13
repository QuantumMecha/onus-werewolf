import { useState } from "react";
import type { RoleType } from "~/server/store/types";
import { ROLE_DEFINITIONS, type RoleDefinition } from "~/server/game/roles";

const TEAM_COLORS: Record<string, string> = {
  village: "border-blue-500 bg-blue-500/10",
  werewolf: "border-red-500 bg-red-500/10",
  tanner: "border-amber-500 bg-amber-500/10",
  none: "border-violet-500 bg-violet-500/10",
};

const TEAM_BADGE: Record<string, string> = {
  village: "bg-blue-500/20 text-blue-300",
  werewolf: "bg-red-500/20 text-red-300",
  tanner: "bg-amber-500/20 text-amber-300",
  none: "bg-violet-500/20 text-violet-300",
};

const TEAM_LABEL: Record<string, string> = {
  village: "Village",
  werewolf: "Werewolf",
  tanner: "Tanner",
  none: "Copycat",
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
  const available = ROLE_DEFINITIONS.filter(
    (r) => !selectedRoles.includes(r.type)
  );

  function addRole(role: RoleType) {
    if (!isHost) return;
    if (selectedRoles.includes(role)) return;
    onSetRoles([...selectedRoles, role]);
  }

  function removeRole(role: RoleType) {
    if (!isHost) return;
    onSetRoles(selectedRoles.filter((r) => r !== role));
  }

  function RoleCard({
    def,
    selected,
  }: {
    def: RoleDefinition;
    selected: boolean;
  }) {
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
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-white font-semibold text-sm">{def.name}</p>
            <span
              className={`inline-block text-xs px-1.5 py-0.5 rounded mt-0.5 ${
                TEAM_BADGE[def.team]
              }`}
            >
              {TEAM_LABEL[def.team]}
            </span>
          </div>
          <button
            className="text-indigo-400 hover:text-white text-xs flex-shrink-0 mt-0.5"
            onClick={(e) => {
              e.stopPropagation();
              setModalRole(def);
            }}
          >
            ℹ
          </button>
        </div>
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

      {/* Selected roles */}
      {selectedRoles.length > 0 && (
        <div>
          <p className="text-indigo-400 text-xs uppercase tracking-wider mb-2">
            In Game {isHost && <span className="normal-case">(tap to remove)</span>}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {selectedRoles.map((r) => {
              const def = ROLE_DEFINITIONS.find((d) => d.type === r)!;
              return <RoleCard key={r} def={def} selected={true} />;
            })}
          </div>
        </div>
      )}

      {/* Available roles */}
      {available.length > 0 && (
        <div>
          <p className="text-indigo-400 text-xs uppercase tracking-wider mb-2">
            Available {isHost && <span className="normal-case">(tap to add)</span>}
          </p>
          <div className="grid grid-cols-2 gap-2 opacity-70">
            {available.map((def) => (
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
            <div className="flex items-center justify-between mb-3">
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
              <button
                onClick={() => setModalRole(null)}
                className="text-gray-400 hover:text-white text-2xl leading-none"
              >
                ×
              </button>
            </div>
            <p className="text-gray-300 text-sm leading-relaxed">
              {modalRole.description}
            </p>
            {modalRole.wakeOrder !== null && (
              <p className="text-indigo-400 text-xs mt-3">
                Wake order: {modalRole.wakeOrder}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
