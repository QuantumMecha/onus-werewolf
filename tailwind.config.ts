import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        team: {
          village: "#3B82F6",
          werewolf: "#EF4444",
          tanner: "#F59E0B",
          copycat: "#8B5CF6",
        },
      },
      animation: {
        "pulse-amber":  "pulse-amber 1.6s ease-in-out infinite",
        "float-z":      "float-z 2.2s ease-in-out infinite",
        "card-peek":    "card-peek 1.4s ease-in-out",
        "card-move":    "card-move-pulse 0.9s ease-in-out",
        "fade-in-up":   "fade-in-up 0.35s ease-out",
        "shield-pop":   "shield-pop 0.45s ease-out",
        "role-reveal":  "role-reveal 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) both",
        "card-flip-in": "card-flip-in 0.5s cubic-bezier(0.34, 1.4, 0.64, 1) both",
        "shimmer":      "shimmer 2s linear infinite",
        "pulse-glow":   "pulse-glow 2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
} satisfies Config;
