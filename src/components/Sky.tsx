import { useMemo } from "react";
import { cn } from "~/lib/cn";

export type SkyMood = "dusk" | "night" | "dawn" | "day" | "sunset" | "blood" | "eerie";

const GRADIENTS: Record<SkyMood, string> = {
  dusk: "linear-gradient(#10163a 0%, #2c2a5e 45%, #7b4470 75%, #c96f5b 100%)",
  night: "linear-gradient(#050817 0%, #0d1636 50%, #1c2b5c 85%, #2b3d74 100%)",
  dawn: "linear-gradient(#26396b 0%, #6b6a9c 45%, #d99a87 78%, #f6cf94 100%)",
  day: "linear-gradient(#2b608f 0%, #4f8bb3 50%, #9cc0c4 85%, #d6d9bd 100%)",
  sunset: "linear-gradient(#2a2453 0%, #7a3a63 40%, #d8623f 75%, #f7ab4c 100%)",
  blood: "linear-gradient(#12040c 0%, #34091a 50%, #6d1420 85%, #96282a 100%)",
  eerie: "linear-gradient(#03100f 0%, #0a2b2a 50%, #1d5a44 85%, #4c8f56 100%)",
};

/** Far to near: back hills, village, pines. */
const HILLS: Record<SkyMood, [string, string, string]> = {
  dusk: ["#3a2f5e", "#241f48", "#131431"],
  night: ["#141f47", "#0d1533", "#070b1d"],
  dawn: ["#6a6390", "#403f69", "#242645"],
  day: ["#5b8a80", "#3a665c", "#1f4340"],
  sunset: ["#7b3a55", "#4a2447", "#261633"],
  blood: ["#430d1c", "#270813", "#12040b"],
  eerie: ["#14463b", "#0b2b28", "#051716"],
};

const LIT: Record<SkyMood, boolean> = {
  dusk: true, night: true, dawn: true, day: false, sunset: true, blood: true, eerie: true,
};

const STARS: Record<SkyMood, number> = {
  dusk: 0.5, night: 1, dawn: 0.15, day: 0, sunset: 0.1, blood: 0.6, eerie: 0.8,
};

const MOON: Record<SkyMood, [number, number]> = {
  dusk: [86, 17], night: [74, 16], dawn: [115, 95], day: [115, 110], sunset: [-10, 100], blood: [50, 20], eerie: [26, 16],
};

const SUN: Record<SkyMood, [number, number]> = {
  dusk: [104, 105], night: [110, 120], dawn: [82, 68], day: [68, 12], sunset: [80, 72], blood: [110, 120], eerie: [110, 120],
};

/** Stars that sit in the same place on every visit (and on the server). */
function makeStars(count: number) {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => ({
    x: +(next() * 100).toFixed(2),
    y: +(next() ** 1.4 * 72).toFixed(2),
    size: next() > 0.88 ? 3 : next() > 0.5 ? 2 : 1,
    delay: +(next() * 6).toFixed(1),
    twinkles: next() > 0.6,
  }));
}

function House({ x, y, w, h, chimney }: { x: number; y: number; w: number; h: number; chimney?: boolean }) {
  return (
    <g>
      <path d={`M${x} ${y}h${w}v${h}h${-w}z M${x - 5} ${y + 1}L${x + w / 2} ${y - w * 0.55}L${x + w + 5} ${y + 1}z`} />
      {chimney && <path d={`M${x + w * 0.68} ${y - w * 0.5}h7v${w * 0.4}h-7z`} />}
    </g>
  );
}

const WINDOWS: [number, number][] = [
  [414, 193], [430, 193], [476, 186], [476, 203], [546, 200], [562, 200], [640, 178], [656, 178], [640, 196], [724, 199], [796, 192], [812, 192],
];

export function Sky({ mood }: { mood: SkyMood }) {
  const stars = useMemo(() => makeStars(90), []);
  const [far, mid, near] = HILLS[mood];
  const [moonX, moonY] = MOON[mood];
  const [sunX, sunY] = SUN[mood];

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-ink-950" aria-hidden="true" data-mood={mood}>
      {(Object.keys(GRADIENTS) as SkyMood[]).map((m) => (
        <div key={m} className="sky-layer" style={{ background: GRADIENTS[m], opacity: m === mood ? 1 : 0 }} />
      ))}

      <div className="sky-layer" style={{ opacity: STARS[mood] }}>
        {stars.map((s, i) => (
          <i
            key={i}
            className="absolute rounded-full bg-bone"
            style={{
              left: `${s.x}%`,
              top: `${s.y}%`,
              width: s.size,
              height: s.size,
              opacity: 0.85,
              animation: s.twinkles ? `twinkle ${3 + s.delay / 2}s ease-in-out ${s.delay}s infinite` : undefined,
            }}
          />
        ))}
      </div>

      <div className="sky-body h-24 w-24 sm:h-32 sm:w-32" style={{ left: `${sunX}%`, top: `${sunY}%` }}>
        <div
          className="h-full w-full rounded-full"
          style={{
            background: "radial-gradient(circle, #fff6d8 0%, #ffdf8e 60%, #ffc561 100%)",
            boxShadow: "0 0 60px 20px rgb(255 214 130 / 0.55), 0 0 160px 80px rgb(255 190 110 / 0.3)",
          }}
        />
      </div>

      <div className="sky-body h-24 w-24 sm:h-36 sm:w-36" style={{ left: `${moonX}%`, top: `${moonY}%` }}>
        <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
          <defs>
            <radialGradient id="moon-glow">
              <stop offset="0.3" stopColor={mood === "blood" ? "#ff5a48" : "#dfe6ff"} stopOpacity="0.45" />
              <stop offset="1" stopColor={mood === "blood" ? "#ff5a48" : "#dfe6ff"} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="125" fill="url(#moon-glow)" />
          <circle className="sky-hill" cx="50" cy="50" r="48" fill={mood === "blood" ? "#d9493c" : mood === "eerie" ? "#d3f0c4" : "#f3ead0"} />
          <g className="sky-hill" fill={mood === "blood" ? "#a92c2a" : mood === "eerie" ? "#a9d19c" : "#d8cba6"} opacity="0.75">
            <circle cx="34" cy="34" r="9" />
            <circle cx="64" cy="26" r="5" />
            <circle cx="70" cy="52" r="8" />
            <circle cx="44" cy="68" r="6" />
            <circle cx="28" cy="56" r="4" />
            <circle cx="60" cy="78" r="4" />
          </g>
        </svg>
      </div>

      <svg
        viewBox="0 0 1200 320"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 h-[36%] min-h-[220px] w-full"
      >
        <path
          className="sky-hill"
          fill={far}
          d="M0 150C120 90 220 150 330 120S520 60 640 108s210 0 300-14 180 20 260 6V320H0z"
        />
        <g className="sky-hill" fill={mid}>
          <path d="M0 236C140 196 280 226 420 214s260-22 400-4 260-10 380 14V320H0z" />
          <House x={406} y={184} w={40} h={40} chimney />
          <House x={466} y={176} w={30} h={48} />
          <House x={536} y={190} w={44} h={34} chimney />
          <House x={716} y={188} w={26} h={36} />
          <House x={788} y={182} w={40} h={40} chimney />
          {/* The church */}
          <path d="M628 166h42v56h-42z M622 167l27-22 27 22z M664 128h24v94h-24z M660 129l16-46 16 46z M674.500 70h3v16h-3z M670 74h12v3h-12z" />
        </g>
        <g fill="#ffc665" style={{ opacity: LIT[mood] ? 0.95 : 0, transition: "opacity 2.5s" }}>
          {WINDOWS.map(([x, y]) => (
            <path key={`${x}-${y}`} d={`M${x} ${y}h7v10h-7z`} />
          ))}
          <circle cx="676" cy="146" r="5" />
        </g>
        <path
          className="sky-hill"
          fill={near}
          d="M0 320V214l12-26 8 18 14-44 15 46 9-16 12 24 16-58 18 62 10-20 14 30 13-36 15 44 20-10 22 16 60 14C420 280 520 284 620 284s240-6 330-28l34-14 13-32 14 26 16-54 18 54 11-22 12 22 15-46 16 42 12-24 14 28 19-62 18 58 14-30 16 38 8-16V320z"
        />
      </svg>

      <div className={cn("sky-layer", mood === "day" && "opacity-0")}>
        <div className="sky-fog bottom-[6%]" />
        <div className="sky-fog bottom-[-4%]" style={{ animationDuration: "85s", animationDirection: "alternate-reverse" }} />
      </div>
    </div>
  );
}
