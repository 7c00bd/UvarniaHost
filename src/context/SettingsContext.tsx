import React, { createContext, useContext, useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { HostSystemMemory } from "../types/server";

interface SettingsContextType {
  ramSafety: boolean;
  setRamSafety: (enabled: boolean) => void;
  hostRam: HostSystemMemory;
  safeMaxRamMb: number;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ramSafety, setRamSafetyState] = useState<boolean>(() => {
    const saved = localStorage.getItem("uvarnia_ram_safety");
    return saved !== null ? saved === "true" : true;
  });

  const [hostRam, setHostRam] = useState<HostSystemMemory>({
    total_ram_mb: 16384,
    available_ram_mb: 8192,
    recommended_server_mb: 4096,
  });

  useEffect(() => {
    invoke<HostSystemMemory>("get_system_ram_info")
      .then((info) => setHostRam(info))
      .catch(console.error);
  }, []);

  const setRamSafety = (enabled: boolean) => {
    setRamSafetyState(enabled);
    localStorage.setItem("uvarnia_ram_safety", String(enabled));
  };

  const totalHostMb = hostRam.total_ram_mb || 16384;
  const safeMaxRamMb = Math.min(32768, Math.max(1024, Math.floor((totalHostMb * 3) / 4)));

  return (
    <SettingsContext.Provider
      value={{
        ramSafety,
        setRamSafety,
        hostRam,
        safeMaxRamMb,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
};

