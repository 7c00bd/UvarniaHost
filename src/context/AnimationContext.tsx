import React, { createContext, useContext, useEffect, useState } from "react";

export type AnimationMode = "none" | "normal" | "enhanced";

export interface AnimationMeta {
  id: AnimationMode;
  nameKey: "none" | "normal" | "enhanced";
  descKey: "noneDesc" | "normalDesc" | "enhancedDesc";
}

export const ANIMATION_MODES: AnimationMeta[] = [
  { id: "none", nameKey: "none", descKey: "noneDesc" },
  { id: "normal", nameKey: "normal", descKey: "normalDesc" },
  { id: "enhanced", nameKey: "enhanced", descKey: "enhancedDesc" },
];

interface AnimationContextType {
  mode: AnimationMode;
  setMode: (mode: AnimationMode) => void;
  modes: AnimationMeta[];
}

const AnimationContext = createContext<AnimationContextType | undefined>(undefined);

export const AnimationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setModeState] = useState<AnimationMode>(() => {
    const saved = localStorage.getItem("app-animation-mode");
    if (saved === "none" || saved === "normal" || saved === "enhanced") {
      return saved;
    }
    return "normal";
  });

  const setMode = (newMode: AnimationMode) => {
    setModeState(newMode);
    localStorage.setItem("app-animation-mode", newMode);
  };

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("anim-none", "anim-normal", "anim-enhanced");
    root.classList.add(`anim-${mode}`);
    root.setAttribute("data-animation", mode);
    localStorage.setItem("app-animation-mode", mode);
  }, [mode]);

  return (
    <AnimationContext.Provider value={{ mode, setMode, modes: ANIMATION_MODES }}>
      {children}
    </AnimationContext.Provider>
  );
};

export const useAnimation = (): AnimationContextType => {
  const context = useContext(AnimationContext);
  if (!context) {
    throw new Error("useAnimation must be used within an AnimationProvider");
  }
  return context;
};

