import type { Config } from "tailwindcss";

// Design tokens from 04_UI_UX_Design.md §2 — "Coverage Console" control-room palette.
const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: { 900: "#0F1A2B" },
        slate: { 700: "#334155", 200: "#E2E8F0" },
        canvas: "#F7F9FC",
        surface: "#FFFFFF",
        signal: "#2563EB",
        coverage: "#0F9D6C",
        gap: "#D97706",
        overlap: "#DC2626",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        display: ["var(--font-plex-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-plex-mono)", "ui-monospace", "monospace"],
      },
      fontSize: {
        // scale: 12 / 14 / 16 / 20 / 28 / 40
        metric: ["28px", { lineHeight: "1.1", letterSpacing: "-0.01em" }],
        hero: ["40px", { lineHeight: "1.05", letterSpacing: "-0.02em" }],
      },
      borderRadius: {
        DEFAULT: "6px",
        md: "6px",
      },
      boxShadow: {
        card: "0 1px 3px rgba(15,26,43,0.08)",
      },
      transitionTimingFunction: {
        console: "cubic-bezier(0.4, 0, 0.2, 1)",
      },
    },
  },
  plugins: [],
};
export default config;
