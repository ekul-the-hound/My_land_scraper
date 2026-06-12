/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // "Plat survey" palette
        field: {
          DEFAULT: "#1B3A2F", // deep field green
          deep: "#122A22",
          soft: "#2B4D40",
        },
        parchment: {
          DEFAULT: "#F2EEE3", // page
          dim: "#E7E1D2",
          line: "#D8D0BC",
        },
        ink: {
          DEFAULT: "#14140F",
          soft: "#3A3A30",
          faint: "#6E6B5C",
        },
        stake: {
          DEFAULT: "#D9633B", // surveyor orange — the single accent
          deep: "#B84E2A",
          glow: "#F0875F",
        },
        sky: "#5B7B7A",
      },
      fontFamily: {
        display: ['"Fraunces"', "Georgia", "serif"],
        sans: ['"Inter"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      boxShadow: {
        plat: "0 1px 0 rgba(20,20,15,0.04), 0 8px 24px -12px rgba(20,20,15,0.18)",
        stake: "0 2px 0 #B84E2A",
      },
      backgroundImage: {
        // faint survey grid
        grid: "linear-gradient(#D8D0BC 1px, transparent 1px), linear-gradient(90deg, #D8D0BC 1px, transparent 1px)",
      },
      letterSpacing: {
        eyebrow: "0.22em",
      },
    },
  },
  plugins: [],
};
