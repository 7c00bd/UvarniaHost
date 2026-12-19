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
  { id: "dark", name: "Obsidian", color: "#b4a0ff", bgPreview: "#11141f", isDark: true },
  { id: "light", name: "Porcelain", color: "#5542b5", bgPreview: "#f3f4f8", isDark: false },
  { id: "emerald", name: "Sage", color: "#a4d9b1", bgPreview: "#121e1c", isDark: true },
  { id: "rose", name: "Rosewood", color: "#efb3ce", bgPreview: "#21191f", isDark: true },
  { id: "purple", name: "Iris", color: "#c8b2ee", bgPreview: "#1c1929", isDark: true },
  { id: "blue", name: "Glacier", color: "#a2c9ef", bgPreview: "#141e29", isDark: true },
  { id: "red", name: "Terracotta", color: "#edb19c", bgPreview: "#241b19", isDark: true },
  { id: "amber", name: "Dune", color: "#e2cb96", bgPreview: "#211f19", isDark: true },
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
