import React, { createContext, useContext, useEffect, useState } from "react";

export type Theme = "dark" | "light" | "emerald" | "rose" | "purple" | "blue" | "red" | "amber";

export interface ThemeMeta {
  id: Theme;
  name: string;
  color: string;
  bgPreview: string;
  isDark: boolean;
}

export const THEMES: ThemeMeta[] = [
  { id: "dark", name: "Noir (Défaut)", color: "#3b82f6", bgPreview: "#09090b", isDark: true },
  { id: "light", name: "Blanc (Clair)", color: "#2563eb", bgPreview: "#ffffff", isDark: false },
  { id: "emerald", name: "Vert (Émeraude)", color: "#10b981", bgPreview: "#05120a", isDark: true },
  { id: "rose", name: "Rose (Néon)", color: "#f43f5e", bgPreview: "#12060c", isDark: true },
  { id: "purple", name: "Violet (Améthyste)", color: "#a855f7", bgPreview: "#0c0614", isDark: true },
  { id: "blue", name: "Bleu (Océan)", color: "#0ea5e9", bgPreview: "#050d18", isDark: true },
  { id: "red", name: "Rouge (Rubis)", color: "#ef4444", bgPreview: "#140505", isDark: true },
  { id: "amber", name: "Orange (Ambre)", color: "#f97316", bgPreview: "#130803", isDark: true },
];

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  themes: ThemeMeta[];
  currentThemeMeta: ThemeMeta;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = localStorage.getItem("app-theme");
    const valid = THEMES.some((t) => t.id === saved);
    return valid ? (saved as Theme) : "dark";
  });

  const currentThemeMeta = THEMES.find((t) => t.id === theme) || THEMES[0];

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
    localStorage.setItem("app-theme", newTheme);
  };

  const toggleTheme = () => {
    // Quick toggle between dark and light, or next theme
    setTheme(theme === "dark" ? "light" : "dark");
  };

  useEffect(() => {
    const root = document.documentElement;
    // Remove all previous theme classes
    THEMES.forEach((t) => {
      root.classList.remove(`theme-${t.id}`);
    });
    root.classList.remove("light", "dark");

    // Add current theme class
    root.classList.add(`theme-${theme}`);
    root.setAttribute("data-theme", theme);
    if (currentThemeMeta.isDark) {
      root.classList.add("dark");
    } else {
      root.classList.add("light");
    }

    localStorage.setItem("app-theme", theme);
  }, [theme, currentThemeMeta]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        themes: THEMES,
        currentThemeMeta,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};
