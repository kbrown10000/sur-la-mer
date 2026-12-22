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
      fontFamily: {
        display: ["var(--font-display)", "sans-serif"],
        bebas: ["var(--font-display)", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
        serif: ["var(--font-editorial)", "var(--font-newsreader)", "Georgia", "serif"],
        editorial: ["var(--font-editorial)", "var(--font-newsreader)", "Georgia", "serif"],
      },
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        sailcloth: {
          50: "#FAFBF4",
          100: "#F2F4E7",
          200: "#E8EBD8",
          300: "#D4D7C5",
        },
        seafoam: {
          100: "#E3F0F0",
          200: "#CBE3E6",
          300: "#A5CED4",
        },
        pelagic: {
          950: "#05202E",
          900: "#09384E",
          800: "#0E465F",
          700: "#1B576E",
          600: "#2C6B7E",
          500: "#367684",
        },
        brass: {
          300: "#D6B778",
          400: "#C39F58",
          500: "#B08B4B",
          600: "#8C6B2C",
          700: "#6E521F",
        },
        coral: {
          400: "#E56540",
          500: "#D84F29",
          600: "#BD3F1D",
        },
        reef: {
          500: "#1B7A5E",
          600: "#145F49",
        },
      },
    },
  },
  plugins: [],
};

export default config;
