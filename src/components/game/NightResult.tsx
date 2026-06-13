import type { ActionResult, RoleType } from "~/server/store/types";
import { ARTIFACT_DEFINITIONS, ROLE_DEFINITIONS } from "~/server/game/roles";

const TEAM_COLOR: Record<string, string> = {
  village: "text-blue-400",
  werewolf: "text-red-400",
  tanner: "text-amber-400",
  none: "text-violet-400",
};

function RoleBadge({ role }: { role: RoleType }) {
  const def = ROLE_DEFINITIONS.find((d) => d.type === role);
  if (!def) return <span className="text-white font-bold">{role}</span>;
  return (
    <span className={`font-bold ${TEAM_COLOR[def.team]}`}>{def.name}</span>
  );
}

interface Props {
  result: ActionResult;
  isHost: boolean;
  onContinue: () => void;
}

export default function NightResult({ result, isHost, onContinue }: Props) {
  return (
    <div className="min-h-screen bg-indigo-950 flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="text-5xl mb-4">🌙</div>
          <h2 className="text-2xl font-bold text-white">Night Result</h2>
          <p className="text-indigo-300 text-sm mt-1">What happened during the night...</p>
        </div>

        <div className="bg-indigo-900/50 border border-indigo-700 rounded-2xl p-5 mb-6">
          <ResultContent result={result} />
        </div>

        {isHost ? (
          <button
            onClick={onContinue}
            className="w-full bg-amber-600 hover:bg-amber-500 active:scale-95 transition-all text-white font-bold py-4 rounded-xl text-lg"
          >
            Start Discussion →
          </button>
        ) : (
          <p className="text-center text-indigo-400 text-sm">
            Waiting for the host to start the discussion...
          </p>
        )}
      </div>
    </div>
  );
}

function ResultContent({ result }: { result: ActionResult }) {
  switch (result.type) {
    case "view":
      return (
        <div className="space-y-3">
          {result.viewedCards.map((c, i) => (
            <div key={i} className="flex items-center justify-between">
              <span className="text-indigo-300 text-sm">{c.label}</span>
              <RoleBadge role={c.role} />
            </div>
          ))}
        </div>
      );

    case "swap":
      return (
        <div>
          {result.yourNewRole && (
            <div className="flex items-center justify-between mb-2">
              <span className="text-indigo-300 text-sm">Your new role</span>
              <RoleBadge role={result.yourNewRole} />
            </div>
          )}
          <p className="text-gray-300 text-sm">{result.detail}</p>
        </div>
      );

    case "no-action":
      return (
        <p className="text-indigo-300 text-center">
          😴 {result.reason}
        </p>
      );

    case "artifact":
      return (
        <div>
          <p className="text-indigo-300 text-sm mb-2">
            You gave <strong className="text-white">{result.recipient}</strong> an artifact:
          </p>
          <p className="text-amber-400 font-semibold">
            {ARTIFACT_DEFINITIONS[result.artifact]?.name}
          </p>
          <p className="text-gray-400 text-sm mt-1">
            {ARTIFACT_DEFINITIONS[result.artifact]?.description}
          </p>
        </div>
      );

    case "shielded":
      return (
        <p className="text-indigo-300">
          🛡 <strong className="text-white">{result.targetName}</strong>&apos;s card was protected by the Sentinel.
        </p>
      );

    case "reveal":
      return (
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-indigo-300 text-sm">{result.targetName}&apos;s card</span>
            <RoleBadge role={result.role} />
          </div>
          {result.flippedBack && (
            <p className="text-red-400 text-sm">
              ⚠ Card was a Werewolf or Tanner — flipped back face-down.
            </p>
          )}
          {!result.flippedBack && (
            <p className="text-green-400 text-sm">
              ✓ Card is now visible to all players in the day phase.
            </p>
          )}
        </div>
      );
  }
}
