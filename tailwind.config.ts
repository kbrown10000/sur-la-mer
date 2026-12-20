import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        ocean: {
          950: "#040d16",
          900: "#081726",
          850: "#0b2239",
          800: "#102a45",
          700: "#182b3d",
          600: "#1e3a54",
          500: "#2b4c6f",
        },
        compass: {
          gold: "#f59e0b",
          amber: "#d97706",
          light: "#fbbf24",
        },
        cyan: {
          highseas: "#38bdf8",
        },
        emerald: {
          voyage: "#10b981",
        },
      },
    },
  },
  plugins: [],
};

export default config;
