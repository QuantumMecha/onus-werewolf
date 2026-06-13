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
    },
  },
  plugins: [],
} satisfies Config;
