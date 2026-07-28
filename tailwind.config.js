/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // KenGen brand palette, approximated from the official logo
        // (kengen.co.ke) -- swap for exact brand-guide hex values if you
        // have them.
        // `accent` reads from a CSS variable (with the original brand
        // purple as fallback) rather than a static hex, so a per-user
        // Accent Color setting (app/layout.tsx sets --accent-color inline
        // per request) can actually change it at runtime -- Tailwind
        // classes like bg-accent/text-accent keep working unchanged.
        accent: "var(--accent-color, #3B2E8C)",
        kengenOrange: "#F2941D",
        kengenRed: "#E63329",
      },
    },
  },
  plugins: [],
};
