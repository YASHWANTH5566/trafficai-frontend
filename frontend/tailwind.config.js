/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Control-room palette: near-black ground, cool steel panels, and three
        // signal hues that always mean exactly one thing each (never reused
        // for decoration elsewhere in the UI).
        ground: "#0B0E13",
        panel: "#13171F",
        panel2: "#181D27",
        hairline: "#232A36",
        ink: "#E7EAF0",
        muted: "#7B8494",
        faint: "#4A5161",
        signal: {
          red: "#FF3B3B",
          amber: "#FFB020",
          green: "#2ECC71",
        },
        accent: "#5AA9FF",
      },
      fontFamily: {
        mono: ["'IBM Plex Mono'", "ui-monospace", "monospace"],
        sans: ["'Inter'", "ui-sans-serif", "system-ui"],
      },
      boxShadow: {
        glow: "0 0 24px -4px var(--tw-shadow-color)",
      },
      animation: {
        pulse_slow: "pulse 2.4s cubic-bezier(0.4,0,0.6,1) infinite",
      },
    },
  },
  plugins: [],
};
