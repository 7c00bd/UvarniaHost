function withOpacity(variableName) {
  return ({ opacityValue }) => {
    if (opacityValue !== undefined) {
      return `color-mix(in srgb, var(${variableName}) calc(${opacityValue} * 100%), transparent)`;
    }
    return `var(${variableName})`;
  };
}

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
      borderColor: {
        DEFAULT: "var(--border-color)",
      },
      colors: {
        background: withOpacity("--bg-base"),
        base: withOpacity("--bg-base"),
        surface: withOpacity("--bg-surface"),
        subtle: withOpacity("--bg-subtle"),
        border: withOpacity("--border-color"),
        accent: withOpacity("--accent"),
        "accent-hover": withOpacity("--accent-hover"),
        danger: withOpacity("--danger"),
        warning: withOpacity("--warning"),
        success: withOpacity("--success"),
        "text-primary": withOpacity("--text-primary"),
        "text-secondary": withOpacity("--text-secondary"),
      },
    },
  },
  plugins: [],
}

