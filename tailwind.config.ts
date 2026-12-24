import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

export default {
  content: ["./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        title: ['"Grenze Gotisch"', "serif"],
        sans: ['"Alegreya Sans"', "system-ui", "sans-serif"],
      },
      colors: {
        ink: { 600: "#33416f", 700: "#212c54", 800: "#151d3b", 900: "#0c1226", 950: "#070a17" },
        bone: { DEFAULT: "#efe6d2", dim: "#b8b4ae" },
        lamp: { DEFAULT: "#f0a63c", light: "#ffd48a" },
        blood: { DEFAULT: "#c2363a", light: "#f08a83" },
        moss: "#7fbf6a",
        // Dark enough for pale text on top; used on the cards and team labels
        team: {
          village: "#2f5d8c",
          werewolf: "#9c2a2d",
          tanner: "#875a28",
          alien: "#3f7a3a",
          blob: "#86458c",
          independent: "#86701e",
        },
      },
      animation: {
        rise: "rise 0.45s cubic-bezier(0.2, 0.8, 0.3, 1) both",
        fade: "fade 0.4s ease-out both",
        pop: "pop 0.4s cubic-bezier(0.3, 1.5, 0.6, 1) both",
        banner: "banner 2.2s ease-in-out both",
        snore: "snore 3s ease-in infinite",
        breathe: "breathe 3.5s ease-in-out infinite",
        glow: "glow 1.8s ease-in-out infinite",
        shake: "shake 0.5s ease-in-out both",
      },
    },
  },
  plugins: [
    // Little height: a small phone, or any phone on its side
    plugin(({ addVariant }) => addVariant("low", "@media (max-height: 700px)")),
    // Only a phone on its side
    plugin(({ addVariant }) => addVariant("short", "@media (orientation: landscape) and (max-height: 560px)")),
  ],
} satisfies Config;
