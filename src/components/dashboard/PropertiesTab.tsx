import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Save,
  RefreshCw,
  Shield,
  Radio,
  Sliders,
  Server,
  Cpu,
  Clock,
  Globe,
  RotateCcw,
  Plus,
  Minus,
  CheckCircle2,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { ServerInstance } from "../../types/server";
import { useServers } from "../../context/ServerContext";
import { useLanguage } from "../../context/LanguageContext";
import { useSettings } from "../../context/SettingsContext";

interface PropertiesTabProps {
  server: ServerInstance;
}

export const PropertiesTab: React.FC<PropertiesTabProps> = ({ server }) => {
  const { language } = useLanguage();
  const fr = language === "fr";
  const [expanded, setExpanded] = useState<number[]>([1, 3]);
  const { updateServerConfig, reinstallServer } = useServers();
  const { ramSafety, safeMaxRamMb } = useSettings();

  const [properties, setProperties] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Server Instance level states
  const [serverName, setServerName] = useState(server.name);
  const [maxRamMb, setMaxRamMb] = useState(server.maxRamMb || 2048);
  const [cpuCores, setCpuCores] = useState<number>(server.cpuCores || 0);
  const [javaPath, setJavaPath] = useState(server.javaPath || "");
  const [customJvmArgs, setCustomJvmArgs] = useState(server.customJvmArgs || "");
  const [autoStopMinutes, setAutoStopMinutes] = useState<number>(server.autoStopMinutes || 0);

  // Reinstall dialog state
  const [showReinstallModal, setShowReinstallModal] = useState(false);
  const [isReinstalling, setIsReinstalling] = useState(false);
  const [reinstallStatus, setReinstallStatus] = useState<string | null>(null);

  // Load properties from server directory
  const fetchProperties = async () => {
    setLoading(true);
    try {
      const data = await invoke<Record<string, string>>("read_server_properties", {
        serverDir: server.directory,
      });
      setProperties(data);
    } catch (err) {
      console.error("Failed to load server.properties", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProperties();
    setServerName(server.name);
    setMaxRamMb(server.maxRamMb || 2048);
    setCpuCores(server.cpuCores || 0);
    setJavaPath(server.javaPath || "");
    setCustomJvmArgs(server.customJvmArgs || "");
    setAutoStopMinutes(server.autoStopMinutes || 0);
  }, [server.id, server.directory]);

  const handleUpdateProp = (key: string, value: string) => {
    setProperties((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveAll = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      // 1. Save server.properties to disk
      await invoke("write_server_properties", {
        serverDir: server.directory,
        properties,
      });

      // 2. Save instance configuration (RAM, Cores, JVM, Auto-stop, Name)
      await updateServerConfig(server.id, {
        name: serverName.trim() || server.name,
        maxRamMb,
        minRamMb: Math.min(1024, maxRamMb),
        cpuCores: cpuCores > 0 ? cpuCores : undefined,
        javaPath: javaPath.trim() || server.javaPath,
        customJvmArgs: customJvmArgs.trim() || undefined,
        autoStopMinutes: autoStopMinutes > 0 ? autoStopMinutes : undefined,
      });

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      console.error("Failed to save properties", err);
    } finally {
      setSaving(false);
    }
  };

  const handleReinstall = async () => {
    try {
      setIsReinstalling(true);
      setReinstallStatus("Re-downloading clean core server files...");
      await reinstallServer(server.id);
      setReinstallStatus("Reinstallation completed successfully.");
      setTimeout(() => {
        setShowReinstallModal(false);
        setIsReinstalling(false);
        setReinstallStatus(null);
      }, 1500);
    } catch (err) {
      setReinstallStatus("Reinstallation failed: " + String(err));
      setIsReinstalling(false);
    }
  };

  // Adjust RAM by 1024 MB steps with Safety Guard
  const changeRam = (deltaMb: number) => {
    setMaxRamMb((prev) => {
      const next = prev + deltaMb;
      if (next < 1024) return 1024;
      if (ramSafety && next > safeMaxRamMb) return safeMaxRamMb;
      if (next > 32768) return 32768;
      return next;
    });
  };

  // Adjust CPU Cores by 1 step
  const changeCores = (delta: number) => {
    setCpuCores((prev) => Math.max(0, Math.min(32, prev + delta)));
  };

  // Quick adjust numeric properties
  const changeNumericProp = (key: string, delta: number, minVal: number, maxVal: number, defaultVal: number) => {
    const current = parseInt(properties[key] || String(defaultVal), 10);
    const newVal = Math.max(minVal, Math.min(maxVal, (isNaN(current) ? defaultVal : current) + delta));
    handleUpdateProp(key, String(newVal));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-xs text-[var(--text-secondary)]">
        <RefreshCw className="w-4 h-4 animate-spin mr-2" />
        Reading server configuration and properties...
      </div>
    );
  }

  return (
    <div className="server-properties">
      <header className="server-properties-heading">
        <h2>{fr ? "Propriétés du serveur" : "Server properties"}</h2>
        <p>{fr ? "Configurez les ressources, le gameplay et les paramètres de votre serveur." : "Configure resources, gameplay and server settings."}</p>
      </header>
      <div className="server-properties-list">
        <section className="server-property-section">
          <button type="button" className="server-property-toggle" aria-expanded={expanded.includes(1)} onClick={() => setExpanded(old => old.includes(1) ? old.filter(id => id !== 1) : [...old, 1])}>
            <Cpu className="w-4 h-4 text-[var(--accent)]" /><span>{fr ? "Ressources" : "Resources"}</span><span className="server-property-arrow" aria-hidden="true">{expanded.includes(1) ? "⌃" : "⌄"}</span>
          </button>
          <div className="server-property-reveal" data-open={expanded.includes(1)} aria-hidden={!expanded.includes(1)} ref={element => { if (element) element.inert = !expanded.includes(1); }}>
            <div className="server-property-clip"><div className="server-property-body space-y-4">

          {/* RAM with [-] and [+] and Safety Guard */}
          <div className="space-y-2">
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                {fr ? "RAM allouée" : "Allocated RAM"}
              </label>
              <span className="text-xs font-mono font-semibold text-[var(--accent)]">
                {(maxRamMb / 1024).toFixed(1)} Go ({maxRamMb} Mo)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => changeRam(-1024)}
                disabled={maxRamMb <= 1024}
                className="flex items-center justify-center w-8 h-8 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-base)] text-[var(--text-primary)] disabled:opacity-40 transition-colors"
                title="Diminuer de 1 Go"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min="1024"
                max="32768"
                step="1024"
                value={maxRamMb}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  if (ramSafety && val > safeMaxRamMb) {
                    setMaxRamMb(safeMaxRamMb);
                  } else {
                    setMaxRamMb(val);
                  }
                }}
                className="flex-1 accent-[var(--accent)] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => changeRam(1024)}
                disabled={ramSafety ? maxRamMb >= safeMaxRamMb : maxRamMb >= 32768}
                className="flex items-center justify-center w-8 h-8 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-base)] text-[var(--text-primary)] disabled:opacity-40 transition-colors"
                title="Augmenter de 1 Go"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex justify-between items-center text-[10px] text-[var(--text-secondary)] font-mono">
              <span>1 Go</span>
              <span className={ramSafety && maxRamMb >= safeMaxRamMb ? "text-amber-400 font-medium" : ""}>
                {ramSafety
                  ? `Limite 3/4 : ${Math.round(safeMaxRamMb / 1024)} Go`
                  : `32 Go Max débloqué`}
              </span>
              <span>32 Go</span>
            </div>
            <p className="text-[10px] text-[var(--text-secondary)] mt-1">
              Transmis au serveur via l'argument JVM <code className="font-mono text-[var(--accent)]">-Xmx{maxRamMb}M</code>.
            </p>
          </div>

          {/* CPU Cores with [-] and [+] */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                Processor Cores Allocation
              </label>
              <span className="text-xs font-mono font-semibold text-[var(--accent)]">
                {cpuCores === 0 ? "Automatic (All Cores)" : `${cpuCores} Cores`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => changeCores(-1)}
                disabled={cpuCores <= 0}
                className="flex items-center justify-center w-8 h-8 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-base)] text-[var(--text-primary)] disabled:opacity-40 transition-colors"
                title="Decrease Core"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="number"
                min="0"
                max="32"
                value={cpuCores}
                onChange={(e) => setCpuCores(Math.max(0, parseInt(e.target.value, 10) || 0))}
                className="flex-1 text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md px-2.5 py-1.5 text-[var(--text-primary)] outline-none font-mono"
              />
              <button
                type="button"
                onClick={() => changeCores(1)}
                disabled={cpuCores >= 32}
                className="flex items-center justify-center w-8 h-8 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-base)] text-[var(--text-primary)] disabled:opacity-40 transition-colors"
                title="Increase Core"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[10px] text-[var(--text-secondary)] mt-1">
              Sets <code className="font-mono text-[var(--accent)]">-XX:ActiveProcessorCount</code>. Leave 0 for OS default.
            </p>
          </div>

          </div></div></div>
        </section>
        <section className="server-property-section">
          <button type="button" className="server-property-toggle" aria-expanded={expanded.includes(3)} onClick={() => setExpanded(old => old.includes(3) ? old.filter(id => id !== 3) : [...old, 3])}>
            <Sliders className="w-4 h-4 text-[var(--accent)]" /><span>{fr ? "Gameplay" : "Gameplay"}</span><span className="server-property-arrow" aria-hidden="true">{expanded.includes(3) ? "⌃" : "⌄"}</span>
          </button>
          <div className="server-property-reveal" data-open={expanded.includes(3)} aria-hidden={!expanded.includes(3)} ref={element => { if (element) element.inert = !expanded.includes(3); }}>
            <div className="server-property-clip"><div className="server-property-body space-y-4">

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                {fr ? "Mode de jeu" : "Gamemode"}
              </label>
              <select
                value={properties["gamemode"] || "survival"}
                onChange={(e) => handleUpdateProp("gamemode", e.target.value)}
                className="w-full text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md px-2.5 py-1.5 text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              >
                <option value="survival">Survival</option>
                <option value="creative">Creative</option>
                <option value="adventure">Adventure</option>
                <option value="spectator">Spectator</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                {fr ? "Difficulté" : "Difficulty"}
              </label>
              <select
                value={properties["difficulty"] || "easy"}
                onChange={(e) => handleUpdateProp("difficulty", e.target.value)}
                className="w-full text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md px-2.5 py-1.5 text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              >
                <option value="peaceful">Peaceful</option>
                <option value="easy">Easy</option>
                <option value="normal">Normal</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-1">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium">PvP Damage</div>
                <div className="text-[10px] text-[var(--text-secondary)]">Combat between players</div>
              </div>
              <input
                type="checkbox"
                checked={properties["pvp"] !== "false"}
                onChange={(e) => handleUpdateProp("pvp", e.target.checked ? "true" : "false")}
                className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium">Allow Flight</div>
                <div className="text-[10px] text-[var(--text-secondary)]">Survival mode flying</div>
              </div>
              <input
                type="checkbox"
                checked={properties["allow-flight"] === "true"}
                onChange={(e) => handleUpdateProp("allow-flight", e.target.checked ? "true" : "false")}
                className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium">Force Gamemode</div>
                <div className="text-[10px] text-[var(--text-secondary)]">Enforce on reconnect</div>
              </div>
              <input
                type="checkbox"
                checked={properties["force-gamemode"] === "true"}
                onChange={(e) => handleUpdateProp("force-gamemode", e.target.checked ? "true" : "false")}
                className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium">Hardcore Mode</div>
                <div className="text-[10px] text-[var(--text-secondary)]">Perma-death ban</div>
              </div>
              <input
                type="checkbox"
                checked={properties["hardcore"] === "true"}
                onChange={(e) => handleUpdateProp("hardcore", e.target.checked ? "true" : "false")}
                className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
              />
            </div>
          </div>

          </div></div></div>
        </section>
        <section className="server-property-section">
          <button type="button" className="server-property-toggle" aria-expanded={expanded.includes(4)} onClick={() => setExpanded(old => old.includes(4) ? old.filter(id => id !== 4) : [...old, 4])}>
            <Shield className="w-4 h-4 text-[var(--accent)]" /><span>{fr ? "Accès et sécurité" : "Access and security"}</span><span className="server-property-arrow" aria-hidden="true">{expanded.includes(4) ? "⌃" : "⌄"}</span>
          </button>
          <div className="server-property-reveal" data-open={expanded.includes(4)} aria-hidden={!expanded.includes(4)} ref={element => { if (element) element.inert = !expanded.includes(4); }}>
            <div className="server-property-clip"><div className="server-property-body space-y-4">

          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium">Online Mode (Official)</div>
                <div className="text-[10px] text-[var(--text-secondary)]">
                  {properties["online-mode"] === "false" ? "Cracked accounts allowed" : "Official Mojang/MS accounts"}
                </div>
              </div>
              <input
                type="checkbox"
                checked={properties["online-mode"] !== "false"}
                onChange={(e) => handleUpdateProp("online-mode", e.target.checked ? "true" : "false")}
                className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium">Whitelist</div>
                <div className="text-[10px] text-[var(--text-secondary)]">Restrict to approved list</div>
              </div>
              <input
                type="checkbox"
                checked={properties["white-list"] === "true"}
                onChange={(e) => handleUpdateProp("white-list", e.target.checked ? "true" : "false")}
                className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
              />
            </div>
          </div>

          {/* Max Players & Spawn Protection with +/- */}
          <div className="grid grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                Max Players ({properties["max-players"] || "20"})
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => changeNumericProp("max-players", -1, 1, 1000, 20)}
                  className="px-2 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-base)] text-[var(--text-primary)]"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <input
                  type="number"
                  value={properties["max-players"] || "20"}
                  onChange={(e) => handleUpdateProp("max-players", e.target.value)}
                  className="w-full text-xs text-center bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md py-1 text-[var(--text-primary)] outline-none font-mono"
                />
                <button
                  type="button"
                  onClick={() => changeNumericProp("max-players", 1, 1, 1000, 20)}
                  className="px-2 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-base)] text-[var(--text-primary)]"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                Spawn Protection ({properties["spawn-protection"] || "16"} blocks)
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => changeNumericProp("spawn-protection", -4, 0, 256, 16)}
                  className="px-2 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-base)] text-[var(--text-primary)]"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <input
                  type="number"
                  value={properties["spawn-protection"] || "16"}
                  onChange={(e) => handleUpdateProp("spawn-protection", e.target.value)}
                  className="w-full text-xs text-center bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md py-1 text-[var(--text-primary)] outline-none font-mono"
                />
                <button
                  type="button"
                  onClick={() => changeNumericProp("spawn-protection", 4, 0, 256, 16)}
                  className="px-2 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-base)] text-[var(--text-primary)]"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Idle Timeout */}
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
              Player Idle AFK Timeout (minutes, 0 = disabled)
            </label>
            <input
              type="number"
              value={properties["player-idle-timeout"] || "0"}
              onChange={(e) => handleUpdateProp("player-idle-timeout", e.target.value)}
              className="w-full text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md px-2.5 py-1.5 text-[var(--text-primary)] outline-none font-mono"
            />
          </div>

          </div></div></div>
        </section>
        <section className="server-property-section">
          <button type="button" className="server-property-toggle" aria-expanded={expanded.includes(2)} onClick={() => setExpanded(old => old.includes(2) ? old.filter(id => id !== 2) : [...old, 2])}>
            <Clock className="w-4 h-4 text-[var(--accent)]" /><span>{fr ? "Java et automatisation" : "Java and automation"}</span><span className="server-property-arrow" aria-hidden="true">{expanded.includes(2) ? "⌃" : "⌄"}</span>
          </button>
          <div className="server-property-reveal" data-open={expanded.includes(2)} aria-hidden={!expanded.includes(2)} ref={element => { if (element) element.inert = !expanded.includes(2); }}>
            <div className="server-property-clip"><div className="server-property-body space-y-4">

          {/* Auto-Stop after X minutes */}
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
              Auto-Stop when empty (No Players)
            </label>
            <select
              value={autoStopMinutes}
              onChange={(e) => setAutoStopMinutes(parseInt(e.target.value, 10))}
              className="w-full text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md px-2.5 py-1.5 text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            >
              <option value="0">Disabled (Server keeps running)</option>
              <option value="5">Stop after 5 minutes empty</option>
              <option value="10">Stop after 10 minutes empty</option>
              <option value="15">Stop after 15 minutes empty</option>
              <option value="30">Stop after 30 minutes empty</option>
              <option value="60">Stop after 60 minutes empty</option>
            </select>
            <p className="text-[10px] text-[var(--text-secondary)] mt-1">
              Automatically shuts down the server when 0 players are connected to save electricity and CPU.
            </p>
          </div>

          {/* Java Runtime Executable Path */}
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
              Java Environment Executable
            </label>
            <input
              type="text"
              value={javaPath}
              onChange={(e) => setJavaPath(e.target.value)}
              className="w-full text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md px-2.5 py-1.5 text-[var(--text-primary)] outline-none focus:border-[var(--accent)] font-mono text-[11px]"
              placeholder="e.g. C:\Program Files\Java\bin\java.exe"
            />
          </div>

          {/* Custom JVM Arguments */}
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
              Custom JVM Startup Flags (Arguments)
            </label>
            <input
              type="text"
              value={customJvmArgs}
              onChange={(e) => setCustomJvmArgs(e.target.value)}
              className="w-full text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md px-2.5 py-1.5 text-[var(--text-primary)] outline-none focus:border-[var(--accent)] font-mono text-[11px]"
              placeholder="e.g. -XX:+UseG1GC -Duser.timezone=Europe/Paris"
            />
          </div>

          </div></div></div>
        </section>
        <section className="server-property-section">
          <button type="button" className="server-property-toggle" aria-expanded={expanded.includes(5)} onClick={() => setExpanded(old => old.includes(5) ? old.filter(id => id !== 5) : [...old, 5])}>
            <Radio className="w-4 h-4 text-[var(--accent)]" /><span>{fr ? "Monde et simulation" : "World and simulation"}</span><span className="server-property-arrow" aria-hidden="true">{expanded.includes(5) ? "⌃" : "⌄"}</span>
          </button>
          <div className="server-property-reveal" data-open={expanded.includes(5)} aria-hidden={!expanded.includes(5)} ref={element => { if (element) element.inert = !expanded.includes(5); }}>
            <div className="server-property-clip"><div className="server-property-body space-y-4">

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                  View Distance
                </label>
                <span className="text-xs font-mono font-semibold text-[var(--accent)]">
                  {properties["view-distance"] || "10"} chunks
                </span>
              </div>
              <input
                type="range"
                min="3"
                max="32"
                value={properties["view-distance"] || "10"}
                onChange={(e) => handleUpdateProp("view-distance", e.target.value)}
                className="w-full accent-[var(--accent)] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-medium text-[var(--text-secondary)]">
                  Simulation Distance
                </label>
                <span className="text-xs font-mono font-semibold text-[var(--accent)]">
                  {properties["simulation-distance"] || "10"} chunks
                </span>
              </div>
              <input
                type="range"
                min="3"
                max="32"
                value={properties["simulation-distance"] || "10"}
                onChange={(e) => handleUpdateProp("simulation-distance", e.target.value)}
                className="w-full accent-[var(--accent)] cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-1">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium">Allow Nether</div>
                <div className="text-[10px] text-[var(--text-secondary)]">Portals & Nether dimension</div>
              </div>
              <input
                type="checkbox"
                checked={properties["allow-nether"] !== "false"}
                onChange={(e) => handleUpdateProp("allow-nether", e.target.checked ? "true" : "false")}
                className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium">Command Blocks</div>
                <div className="text-[10px] text-[var(--text-secondary)]">Enable redstone automation</div>
              </div>
              <input
                type="checkbox"
                checked={properties["enable-command-block"] === "true"}
                onChange={(e) => handleUpdateProp("enable-command-block", e.target.checked ? "true" : "false")}
                className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium">Spawn Monsters</div>
                <div className="text-[10px] text-[var(--text-secondary)]">Zombies, Skeletons, etc.</div>
              </div>
              <input
                type="checkbox"
                checked={properties["spawn-monsters"] !== "false"}
                onChange={(e) => handleUpdateProp("spawn-monsters", e.target.checked ? "true" : "false")}
                className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium">Spawn Animals</div>
                <div className="text-[10px] text-[var(--text-secondary)]">Cows, Sheep, Pigs, etc.</div>
              </div>
              <input
                type="checkbox"
                checked={properties["spawn-animals"] !== "false"}
                onChange={(e) => handleUpdateProp("spawn-animals", e.target.checked ? "true" : "false")}
                className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
              />
            </div>
          </div>

          </div></div></div>
        </section>
        <section className="server-property-section">
          <button type="button" className="server-property-toggle" aria-expanded={expanded.includes(6)} onClick={() => setExpanded(old => old.includes(6) ? old.filter(id => id !== 6) : [...old, 6])}>
            <Globe className="w-4 h-4 text-[var(--accent)]" /><span>{fr ? "Pack de ressources" : "Resource pack"}</span><span className="server-property-arrow" aria-hidden="true">{expanded.includes(6) ? "⌃" : "⌄"}</span>
          </button>
          <div className="server-property-reveal" data-open={expanded.includes(6)} aria-hidden={!expanded.includes(6)} ref={element => { if (element) element.inert = !expanded.includes(6); }}>
            <div className="server-property-clip"><div className="server-property-body space-y-4">

          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
              Resource Pack URL (Direct .zip download link)
            </label>
            <input
              type="text"
              value={properties["resource-pack"] || ""}
              onChange={(e) => handleUpdateProp("resource-pack", e.target.value)}
              className="w-full text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md px-2.5 py-1.5 text-[var(--text-primary)] outline-none font-mono text-[11px]"
              placeholder="https://example.com/pack.zip"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
              Resource Pack Prompt (Message shown to player)
            </label>
            <input
              type="text"
              value={properties["resource-pack-prompt"] || ""}
              onChange={(e) => handleUpdateProp("resource-pack-prompt", e.target.value)}
              className="w-full text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md px-2.5 py-1.5 text-[var(--text-primary)] outline-none"
              placeholder="Please download our server resource pack!"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <div>
              <div className="text-xs font-medium">Require Resource Pack</div>
              <div className="text-[10px] text-[var(--text-secondary)]">Disconnect players who decline the download</div>
            </div>
            <input
              type="checkbox"
              checked={properties["require-resource-pack"] === "true"}
              onChange={(e) => handleUpdateProp("require-resource-pack", e.target.checked ? "true" : "false")}
              className="w-4 h-4 accent-[var(--accent)] cursor-pointer"
            />
          </div>

          </div></div></div>
        </section>
        <section className="server-property-section">
          <button type="button" className="server-property-toggle" aria-expanded={expanded.includes(7)} onClick={() => setExpanded(old => old.includes(7) ? old.filter(id => id !== 7) : [...old, 7])}>
            <Server className="w-4 h-4 text-[var(--accent)]" /><span>{fr ? "Informations et port" : "Information and port"}</span><span className="server-property-arrow" aria-hidden="true">{expanded.includes(7) ? "⌃" : "⌄"}</span>
          </button>
          <div className="server-property-reveal" data-open={expanded.includes(7)} aria-hidden={!expanded.includes(7)} ref={element => { if (element) element.inert = !expanded.includes(7); }}>
            <div className="server-property-clip"><div className="server-property-body space-y-4">

          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-1">
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                Server Port
              </label>
              <input
                type="number"
                value={properties["server-port"] || "25565"}
                onChange={(e) => handleUpdateProp("server-port", e.target.value)}
                className="w-full text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md px-2.5 py-1.5 text-[var(--text-primary)] outline-none font-mono"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                Server Display Name
              </label>
              <input
                type="text"
                value={serverName}
                onChange={(e) => setServerName(e.target.value)}
                className="w-full text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md px-2.5 py-1.5 text-[var(--text-primary)] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
              MOTD (Message of the Day)
            </label>
            <input
              type="text"
              value={properties["motd"] || "A Minecraft Server"}
              onChange={(e) => handleUpdateProp("motd", e.target.value)}
              className="w-full text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md px-2.5 py-1.5 text-[var(--text-primary)] outline-none font-mono"
            />
          </div>

          </div></div></div>
        </section>
        <section className="server-property-section">
          <button type="button" className="server-property-toggle" aria-expanded={expanded.includes(8)} onClick={() => setExpanded(old => old.includes(8) ? old.filter(id => id !== 8) : [...old, 8])}>
            <RotateCcw className="w-4 h-4 text-[var(--warning)]" /><span>{fr ? "Maintenance" : "Maintenance"}</span><span className="server-property-arrow" aria-hidden="true">{expanded.includes(8) ? "⌃" : "⌄"}</span>
          </button>
          <div className="server-property-reveal" data-open={expanded.includes(8)} aria-hidden={!expanded.includes(8)} ref={element => { if (element) element.inert = !expanded.includes(8); }}>
            <div className="server-property-clip"><div className="server-property-body space-y-4">

          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
            If your server jar is corrupted or fails to start, you can re-install the core engine. This preserves your world saves, player data, and plugins.
          </p>

          <button
            type="button"
            onClick={() => setShowReinstallModal(true)}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-md border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] text-xs text-[var(--text-primary)] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[var(--warning)]" />
            Reinstall Server Core JAR
          </button>

          </div></div></div>
        </section>
      </div>

      <footer className="server-properties-footer">
        <div className="flex items-center gap-3">
          {saveSuccess && (
            <span className="flex items-center gap-1.5 text-xs text-[var(--success)] font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {fr ? "Modifications enregistrées" : "Settings saved."}
            </span>
          )}
          <button
            onClick={handleSaveAll}
            disabled={saving}
            className="obs-button obs-primary"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? (fr ? "Enregistrement…" : "Saving...") : (fr ? "Enregistrer" : "Save")}
          </button>
        </div>
      </footer>

      {/* Reinstall Confirmation Modal */}
      {showReinstallModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-96 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--warning)]">
              <AlertTriangle className="w-4 h-4" />
              Reinstall Server Core
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              This will re-download the clean core server JAR (<span className="font-semibold text-[var(--text-primary)]">{server.type.toUpperCase()} {server.version}</span>) into the server directory.
            </p>

            <p className="text-[11px] text-[var(--success)]">
              Your existing worlds, player inventories, and plugins will NOT be modified.
            </p>

            {reinstallStatus && (
              <div className="p-2.5 rounded bg-[var(--bg-subtle)] text-xs font-mono text-[var(--text-primary)] flex items-center gap-2">
                {isReinstalling && <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent)]" />}
                {reinstallStatus}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
              <button
                onClick={() => setShowReinstallModal(false)}
                disabled={isReinstalling}
                className="px-3 py-1.5 rounded-md border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleReinstall}
                disabled={isReinstalling}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[var(--warning)] hover:opacity-90 text-black text-xs font-medium transition-opacity disabled:opacity-50"
              >
                {isReinstalling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                Confirm Reinstall
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
