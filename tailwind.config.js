/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  safelist: [
    "theme-dark",
    "theme-light",
    "theme-emerald",
    "theme-rose",
    "theme-purple",
    "theme-blue",
    "theme-red",
    "theme-amber",
    "anim-none",
    "anim-normal",
    "anim-enhanced",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: "var(--bg-base)",
        surface: "var(--bg-surface)",
        subtle: "var(--bg-subtle)",
        border: "var(--border-color)",
        accent: "var(--accent)",
        "accent-hover": "var(--accent-hover)",
      },
    },
  },
  plugins: [],
}

