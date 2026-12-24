import { useEffect, useState, type CSSProperties } from "react";
import { getRoleDefinition } from "~/server/game/roles";
import type { ArtifactType, RoleType, TeamType } from "~/server/store/types";
import { cn } from "~/lib/cn";

export function Icon({
  name,
  className,
  style,
}: {
  name: RoleType | ArtifactType | "artifact" | "skull" | "wolf";
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg className={cn("fill-current", className)} style={style} aria-hidden="true">
      <use href={`/icons.svg#${name}`} />
    </svg>
  );
}

export const TEAM_BG: Record<TeamType, string> = {
  village: "bg-team-village",
  werewolf: "bg-team-werewolf",
  tanner: "bg-team-tanner",
  alien: "bg-team-alien",
  blob: "bg-team-blob",
  independent: "bg-team-independent",
};

export const TEAM_INK: Record<TeamType, string> = {
  village: "text-[#1d3f63]",
  werewolf: "text-[#7c1a1e]",
  tanner: "text-[#6b431a]",
  alien: "text-[#28592a]",
  blob: "text-[#66306c]",
  independent: "text-[#5f4e10]",
};

/** The full moon and pines on the back of every card. */
function CardBack() {
  return (
    <svg viewBox="0 0 100 140" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <rect x="7" y="7" width="86" height="126" rx="5" fill="none" stroke="#c79a55" strokeWidth="1.4" opacity="0.8" />
      <g fill="#c79a55" opacity="0.85">
        {[[14, 14], [86, 14], [14, 126], [86, 126]].map(([x, y]) => (
          <path key={`${x}-${y}`} d={`M${x} ${y! - 4}l1.4 2.6 2.6 1.4-2.6 1.4-1.4 2.6-1.4-2.6-2.6-1.4 2.6-1.4z`} />
        ))}
      </g>
      <circle cx="50" cy="60" r="27" fill="#efe0b8" />
      <circle cx="50" cy="60" r="31" fill="none" stroke="#efe0b8" strokeWidth="0.8" opacity="0.5" />
      <g fill="#cdb98a" opacity="0.7">
        <circle cx="41" cy="51" r="5" />
        <circle cx="59" cy="47" r="3" />
        <circle cx="62" cy="62" r="4.5" />
        <circle cx="46" cy="70" r="3" />
      </g>
      <path
        d="M8 132V98l7-14 6 13 7-21 8 23 6-11 8 14 9-25 8 21 7-14 7 16 6-9 5 9v32z"
        fill="#0b1029"
      />
    </svg>
  );
}

export interface CardProps {
  /** Face up when set. */
  role?: RoleType | null;
  /** What the card counts as, when that isn't what's printed on it. */
  as?: RoleType;
  /** Width, as any CSS length. Leave it out to inherit --cw. */
  width?: string;
  flipDelay?: number;
  className?: string;
}

/** Text size that fits the longest word of a name on the card, as a part of its width. */
function nameSize(name: string) {
  const longest = Math.max(...name.split(" ").map((word) => word.length));
  if (longest > 10) return 0.135;
  return longest > 8 || name.includes(" ") ? 0.15 : 0.165;
}

export function Card({ role, as, width, flipDelay, className }: CardProps) {
  // A card that's being turned face down keeps its picture until it's flat on the table
  const [printed, setPrinted] = useState(role);
  useEffect(() => {
    if (role) return setPrinted(role);
    const t = setTimeout(() => setPrinted(null), 800);
    return () => clearTimeout(t);
  }, [role]);

  const shown = role ?? printed;
  const def = shown ? getRoleDefinition(shown) : null;
  return (
    <div
      className={cn("card", className)}
      data-up={!!role}
      style={
        {
          ...(width && { "--cw": width }),
          ...(flipDelay && { "--flip-delay": `${flipDelay}ms` }),
        } as CSSProperties
      }
    >
      <div className="card-inner">
        <div className="card-back">
          <CardBack />
        </div>
        {/* Only drawn when needed, so peeking at the page's code shows nothing */}
        <div className="card-face flex flex-col items-center">
          {def && (
            <>
              <Icon
                name={def.type}
                className={cn("mt-[12%] w-[74%] flex-1", TEAM_INK[def.team])}
              />
              <div
                className={cn(
                  "mt-[4%] flex w-full items-center justify-center text-center font-bold leading-[1.02] text-bone",
                  TEAM_BG[def.team]
                )}
                style={{
                  fontSize: `calc(var(--cw) * ${nameSize(def.name)})`,
                  height: "calc(var(--cw) * 0.33)",
                }}
              >
                {def.name}
              </div>
              {as && as !== shown && (
                <div
                  className="absolute right-[4%] top-[3%] grid aspect-square w-[36%] place-items-center rounded-full bg-ink-900 text-bone"
                  title={`Counts as ${getRoleDefinition(as).name}`}
                >
                  <Icon name={as} className="h-[68%] w-[68%]" />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** A small round picture of a role, for lists. */
export function RoleToken({ role, className }: { role: RoleType; className?: string }) {
  const { team } = getRoleDefinition(role);
  return (
    <span
      className={cn(
        "grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-bone/70 text-bone",
        TEAM_BG[team],
        className
      )}
    >
      <Icon name={role} className="h-[66%] w-[66%]" />
    </span>
  );
}
