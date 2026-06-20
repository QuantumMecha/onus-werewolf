import { useState } from "react";
import type { RoleType } from "~/server/store/types";
import { ROLE_DEFINITIONS, ARTIFACT_DEFINITIONS } from "~/server/game/roles";

const TEAM_LABEL: Record<string, string> = {
  village: "Village",
  werewolf: "Werewolf",
  tanner: "Tanner",
  alien: "Alien",
  blob: "Blob",
  independent: "Independent",
  none: "—",
};

const TEAM_COLOR: Record<string, string> = {
  village: "text-blue-400",
  werewolf: "text-red-400",
  tanner: "text-amber-400",
  alien: "text-green-400",
  blob: "text-emerald-400",
  independent: "text-orange-400",
  none: "text-violet-400",
};

const TEAM_BADGE: Record<string, string> = {
  village: "bg-blue-900/50 border-blue-700",
  werewolf: "bg-red-900/50 border-red-700",
  tanner: "bg-amber-900/50 border-amber-700",
  alien: "bg-green-900/50 border-green-700",
  blob: "bg-emerald-900/50 border-emerald-700",
  independent: "bg-orange-900/50 border-orange-700",
  none: "bg-violet-900/50 border-violet-700",
};

interface Props {
  selectedRoles: RoleType[];
}

export default function RolesModal({ selectedRoles }: Props) {
  const [open, setOpen] = useState(false);

  // De-duplicate: a role may appear multiple times (e.g., two Werewolves)
  const uniqueRoles = [...new Set(selectedRoles)];
  const roleDefs = uniqueRoles
    .map((r) => ROLE_DEFINITIONS.find((d) => d.type === r))
    .filter(Boolean) as typeof ROLE_DEFINITIONS;

  // Group by team
  const grouped: Record<string, typeof ROLE_DEFINITIONS> = {};
  for (const def of roleDefs) {
    const team = def.team;
    if (!grouped[team]) grouped[team] = [];
    grouped[team]!.push(def);
  }
  const teamOrder = ["village", "werewolf", "tanner", "alien", "blob", "independent", "none"];

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 text-sm font-medium px-3 py-2 rounded-xl transition-all active:scale-95"
        title="Read role descriptions for this game"
      >
        📖 Roles
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          style={{ background: "rgba(0,0,0,0.7)" }}
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
        >
          <div className="bg-gray-900 border border-gray-700 rounded-t-2xl sm:rounded-2xl w-full max-w-md max-h-[85vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
              <h2 className="text-white font-bold text-lg">Roles in this game</h2>
              <button
                onClick={() => setOpen(false)}
                className="text-gray-400 hover:text-white text-2xl leading-none"
              >
                ×
              </button>
            </div>

            {/* Scrollable content */}
            <div className="overflow-y-auto px-5 py-4 space-y-5">
              {teamOrder.map((team) => {
                const defs = grouped[team];
                if (!defs || defs.length === 0) return null;
                return (
                  <div key={team}>
                    <p className={`text-xs font-bold uppercase tracking-wider mb-2 ${TEAM_COLOR[team]}`}>
                      {TEAM_LABEL[team]} Team
                    </p>
                    <div className="space-y-2">
                      {defs.map((def) => {
                        const count = selectedRoles.filter((r) => r === def.type).length;
                        return (
                          <div
                            key={def.type}
                            className={`rounded-xl border px-4 py-3 ${TEAM_BADGE[def.team]}`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-white font-semibold text-sm">
                                {def.name}
                                {count > 1 && (
                                  <span className="ml-1.5 text-xs text-gray-400">×{count}</span>
                                )}
                              </span>
                              {def.wakeOrder !== null && (
                                <span className="text-gray-500 text-xs">Wake #{def.wakeOrder}</span>
                              )}
                            </div>
                            <p className="text-gray-300 text-xs leading-relaxed">{def.description}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Artifacts section if Curator is in the game */}
              {selectedRoles.includes("Curator") && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider mb-2 text-amber-400">
                    Artifacts (Curator)
                  </p>
                  <div className="space-y-2">
                    {Object.entries(ARTIFACT_DEFINITIONS).map(([key, def]) => (
                      <div key={key} className="rounded-xl border border-amber-900/50 bg-amber-900/20 px-4 py-3">
                        <p className="text-amber-300 font-semibold text-sm mb-0.5">{def.name}</p>
                        <p className="text-gray-400 text-xs leading-relaxed">{def.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
