import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { ARTIFACT_DEFINITIONS } from "~/server/game/roles";
import { useTable } from "~/hooks/useGame";
import { cn } from "~/lib/cn";
import { Icon, RoleToken } from "~/components/Card";

/** Everything only you know, with a button to cover it up. */
export function Knowledge() {
  const { mine } = useTable();
  const [hidden, setHidden] = useState(false);
  const artifact = mine.artifact ? ARTIFACT_DEFINITIONS[mine.artifact] : null;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-title text-2xl font-bold">What you know</h2>
        <button
          type="button"
          onClick={() => setHidden(!hidden)}
          className="flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-bold text-bone-dim hover:text-bone"
        >
          {hidden ? <Eye size={17} /> : <EyeOff size={17} />}
          {hidden ? "Show" : "Hide"}
        </button>
      </div>
      {hidden ? (
        <p className="py-3 text-bone-dim">Hidden, so nobody can peek.</p>
      ) : (
        <ul className="space-y-3">
          {mine.report?.map((entry, i) => (
            <li key={i} className="flex items-center gap-3">
              {entry.cards.length > 0 ? (
                <div className="flex w-11 shrink-0 flex-col gap-1">
                  {entry.cards.map((c, j) => (
                    <RoleToken key={j} role={c.role} />
                  ))}
                </div>
              ) : (
                <span className="grid w-11 shrink-0 place-items-center">
                  <i className={cn("h-2.5 w-2.5 rounded-full", entry.tone === "blocked" ? "bg-blood-light" : "bg-lamp")} />
                </span>
              )}
              <div className="leading-snug">
                <p className="font-bold">{entry.title}</p>
                {entry.detail && <p>{entry.detail}</p>}
              </div>
            </li>
          ))}
          {artifact && (
            <li className="flex items-center gap-3 rounded-xl bg-lamp/15 p-2.5">
              <Icon name={mine.artifact!} className="h-11 w-11 shrink-0 p-1 text-lamp-light" />
              <div className="leading-snug">
                <p className="font-bold text-lamp-light">You have the {artifact.name}</p>
                <p>{artifact.description}</p>
              </div>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
