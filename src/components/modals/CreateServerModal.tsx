import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { X, Layers, Cpu, Server, Check, ArrowRight, Loader2, Sparkles, Box, Wrench, Puzzle } from "lucide-react";
import { ServerInstance, ServerType } from "../../types/server";
import { useLanguage } from "../../context/LanguageContext";
import { useSettings } from "../../context/SettingsContext";

interface CreateServerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onServerCreated: (server: ServerInstance) => void;
}

interface MojangManifest {
  versions: { id: string; type: string }[];
}

const FALLBACK_VERSIONS: Record<ServerType, string[]> = {
  paper: ["1.21.4", "1.21.3", "1.21.1", "1.20.6", "1.20.4", "1.20.2", "1.20.1", "1.19.4", "1.19.2", "1.18.2", "1.16.5"],
  mohist: ["1.20.2", "1.20.1", "1.19.4", "1.19.2", "1.18.2", "1.16.5", "1.12.2", "1.7.10"],
  vanilla: ["1.21.4", "1.21.3", "1.21.1", "1.20.4", "1.20.1", "1.19.4", "1.18.2", "1.16.5", "1.12.2", "1.8.9"],
  fabric: ["1.21.4", "1.21.3", "1.21.1", "1.20.4", "1.20.2", "1.20.1", "1.19.4", "1.19.2", "1.18.2"],
  forge: ["1.20.4", "1.20.2", "1.20.1", "1.19.4", "1.19.2", "1.18.2", "1.16.5", "1.12.2", "1.7.10"],
  custom: ["Custom 1.21", "Custom 1.20.4", "Custom 1.16.5", "Custom Legacy"],
};

export const CreateServerModal: React.FC<CreateServerModalProps> = ({
  isOpen,
  onClose,
  onServerCreated,
}) => {
  const { t } = useLanguage();
  const { ramSafety, safeMaxRamMb } = useSettings();
  const [step, setStep] = useState<"configure" | "provisioning" | "failed">("configure");
  const [serverName, setServerName] = useState("Minecraft Server");
  const [serverType, setServerType] = useState<ServerType>("paper");
  const [versionList, setVersionList] = useState<string[]>(FALLBACK_VERSIONS.paper);
  const [selectedVersion, setSelectedVersion] = useState<string>("1.21.4");
  const [serverPort, setServerPort] = useState<number>(25565);
  const [customJarPath, setCustomJarPath] = useState<string>("");
  const [allocatedRamMb, setAllocatedRamMb] = useState<number>(4096);
  const attemptId = React.useRef("");
  const [stage, setStage] = useState<"javaStage" | "installStage" | "profileStage">("javaStage");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [isLoadingVersions, setIsLoadingVersions] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    fetchVersions(serverType);
  }, [isOpen, serverType]);

  useEffect(() => {
    const unlistenRuntime = listen<string>("runtime-download-progress", (e) => {
      setStatusMessage(e.payload);
    });
    const unlistenInstaller = listen<string>("installer-progress", (e) => {
      setStatusMessage(e.payload);
    });

    return () => {
      unlistenRuntime.then((f) => f());
      unlistenInstaller.then((f) => f());
    };
  }, []);

  const fetchVersions = async (type: ServerType) => {
    if (type === "custom") {
      setVersionList(FALLBACK_VERSIONS.custom);
      setSelectedVersion("Custom 1.21");
      return;
    }

    setIsLoadingVersions(true);
    // Instant fallback population to prevent any empty dropdown
    const initialFallback = FALLBACK_VERSIONS[type] || [];
    setVersionList(initialFallback);
    setSelectedVersion(initialFallback[0] || "");

    try {
      if (type === "paper") {
        const versions = await invoke<string[]>("fetch_papermc_versions");
        if (versions && versions.length > 0) {
          setVersionList(versions);
          setSelectedVersion(versions[0]);
        }
      } else if (type === "vanilla") {
        const manifest = await invoke<MojangManifest>("fetch_mojang_manifest");
        const releases = manifest.versions
          .filter((v) => v.type === "release")
          .map((v) => v.id);
        if (releases && releases.length > 0) {
          setVersionList(releases);
          setSelectedVersion(releases[0]);
        }
      } else if (type === "fabric") {
        const versions = await invoke<string[]>("fetch_fabric_versions");
        if (versions && versions.length > 0) {
          setVersionList(versions);
          setSelectedVersion(versions[0]);
        }
      } else if (type === "forge") {
        const versions = await invoke<string[]>("fetch_forge_versions");
        if (versions && versions.length > 0) {
          setVersionList(versions);
          setSelectedVersion(versions[0]);
        }
      } else if (type === "mohist") {
        const versions = await invoke<string[]>("fetch_mohist_versions");
        if (versions && versions.length > 0) {
          setVersionList(versions);
          setSelectedVersion(versions[0]);
        }
      }
    } catch (err) {
      console.warn("Live API fetch fallback used for:", type, err);
    } finally {
      setIsLoadingVersions(false);
    }
  };

  const handleCreate = async () => {
    setStep("provisioning");
    setStatusMessage("");
    setStage("javaStage");

    try {
      if (!attemptId.current) attemptId.current = `srv-${Date.now()}`;
      const serverId = attemptId.current;

      // 1. Ensure required Java JRE is installed
      const javaPath = await invoke<string>("ensure_java_runtime", {
        mcVersion: selectedVersion,
      });

      // 2. Download executable jar and create directory structure
      setStage("installStage");
      setStatusMessage("");
      const jarPath = await invoke<string>("install_server", {
        serverId,
        serverType,
        mcVersion: selectedVersion,
        customJarPath: customJarPath.trim() ? customJarPath.trim() : null,
      });

      const serverDir = jarPath.substring(0, Math.max(jarPath.lastIndexOf("\\"), jarPath.lastIndexOf("/")));

      const newServer: ServerInstance = {
        id: serverId,
        name: serverName,
        version: selectedVersion,
        type: serverType,
        status: "stopped",
        port: serverPort,
        minRamMb: Math.max(1024, Math.floor(allocatedRamMb / 2)),
        maxRamMb: allocatedRamMb,
        directory: serverDir,
        javaPath,
      };

      setStage("profileStage");
      setStatusMessage("");
      // 3. Persist to storage
      await invoke("save_server_profile", {
        profile: {
          id: newServer.id,
          name: newServer.name,
          version: newServer.version,
          server_type: newServer.type,
          port: newServer.port,
          min_ram_mb: newServer.minRamMb,
          max_ram_mb: newServer.maxRamMb,
          directory: newServer.directory,
          java_path: newServer.javaPath,
        },
      });

      attemptId.current = "";
      setStep("configure");
      onServerCreated(newServer);
      onClose();
    } catch (err) {
      console.error("Provisioning failure", err);
      setStatusMessage(String(err));
      setStep("failed");
    }
  };

  if (!isOpen) return null;

  const platforms: { id: ServerType; label: string; icon: any; desc: string }[] = [
    { id: "paper", label: "Paper", icon: Layers, desc: t.createModal.paper },
    { id: "mohist", label: "Mohist", icon: Puzzle, desc: t.createModal.mohist },
    { id: "vanilla", label: "Vanilla", icon: Box, desc: t.createModal.vanilla },
    { id: "fabric", label: "Fabric", icon: Sparkles, desc: t.createModal.fabric },
    { id: "forge", label: "Forge", icon: Wrench, desc: t.createModal.forge },
    { id: "custom", label: t.createModal.customLabel, icon: Server, desc: t.createModal.custom },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm backdrop-anim">
      <div className="w-[560px] rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden flex flex-col modal-anim">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border-color)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-[var(--accent)]" />
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              {t.createModal.title}
            </span>
          </div>
          {step !== "provisioning" && (
            <button
              onClick={() => { attemptId.current = ""; setStep("configure"); onClose(); }}
              className="p-1 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {step === "configure" ? (
          <div className="p-5 space-y-4 text-xs max-h-[85vh] overflow-y-auto">
            <div>
                <label htmlFor="server-name" className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  {t.createModal.serverName}
                </label>
                <input
                  id="server-name"
                  type="text"
                  value={serverName}
                  onChange={(e) => setServerName(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
            </div>

            {/* 5 Platforms Selection */}
            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                {t.createModal.platform}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {platforms.map((p) => {
                  const Icon = p.icon;
                  const isSelected = serverType === p.id;
                  return (
                    <button
                      key={p.id}
                      aria-pressed={isSelected}
                      type="button"
                      onClick={() => setServerType(p.id)}
                      className={`flex flex-col items-start p-2.5 rounded-md border text-left transition-colors ${
                        isSelected
                          ? "border-accent bg-accent/10 text-accent"
                          : "border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-1">
                        <div className="flex items-center gap-1.5 font-medium text-xs">
                          <Icon className="w-3.5 h-3.5" />
                          {p.desc}
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
                      </div>
                      <div className="text-[10px] text-[var(--text-secondary)] leading-normal">
                        {p.label}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Version Picker or Custom Inputs */}
            {serverType === "custom" ? (
              <div className="space-y-3 p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)]">
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                    {t.common.version}
                  </label>
                  <input
                    type="text"
                    value={selectedVersion}
                    onChange={(e) => setSelectedVersion(e.target.value)}
                    placeholder="Purpur 1.21.4"
                    className="w-full px-2.5 py-1.5 text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md text-[var(--text-primary)] outline-none focus:border-[var(--accent)] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                    {t.createModal.jarPath}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customJarPath}
                      onChange={(e) => setCustomJarPath(e.target.value)}
                      placeholder="server.jar"
                      className="flex-1 px-2.5 py-1.5 text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md text-[var(--text-primary)] outline-none focus:border-[var(--accent)] font-mono"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
                    {t.createModal.version} ({serverType.toUpperCase()})
                  </label>
                  {isLoadingVersions && (
                    <span className="text-[10px] text-[var(--accent)] flex items-center gap-1">
                      <Loader2 className="w-2.5 h-2.5 animate-spin" /> {t.common.loading}
                    </span>
                  )}
                </div>
                <select
                  value={selectedVersion}
                  onChange={(e) => setSelectedVersion(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md text-[var(--text-primary)] outline-none focus:border-[var(--accent)] font-mono"
                >
                  {versionList.map((ver) => (
                    <option key={ver} value={ver}>
                      {ver}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* RAM Allocation */}
            <div className="pt-2 border-t border-[var(--border-color)] space-y-1.5">
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-[var(--text-secondary)] flex items-center gap-1.5 font-medium">
                  <Cpu className="w-3.5 h-3.5 text-[var(--accent)]" /> {t.createModal.allocatedRam}
                </span>
                <span className="font-semibold text-[var(--text-primary)] font-mono text-xs">
                  {allocatedRamMb / 1024} Go ({allocatedRamMb} Mo)
                </span>
              </div>

              <input
                type="range"
                min={1024}
                max={32768}
                step={1024}
                value={allocatedRamMb}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (ramSafety && val > safeMaxRamMb) {
                    setAllocatedRamMb(safeMaxRamMb);
                  } else {
                    setAllocatedRamMb(val);
                  }
                }}
                className="w-full accent-[var(--accent)] cursor-pointer"
              />

              <div className="flex justify-between items-center text-[10px] text-[var(--text-secondary)] font-mono">
                <span>1 Go</span>
                <span className={ramSafety && allocatedRamMb >= safeMaxRamMb ? "text-amber-400 font-medium" : ""}>
                  {ramSafety ? `Limite 3/4 : ${Math.round(safeMaxRamMb / 1024)} Go` : "32 Go Max débloqué"}
                </span>
                <span>32 Go</span>
              </div>
            </div>

            <details>
              <summary className="cursor-pointer py-2 font-medium">{t.properties.categories.advanced}</summary>
              <div className="max-w-40">
                <label htmlFor="server-port" className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  {t.createModal.port}
                </label>
                <input
                  id="server-port"
                  type="number"
                  value={serverPort}
                  onChange={(e) => setServerPort(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </div>
            </details>

            {/* Action Buttons */}
            <div className="pt-3 flex justify-end gap-2 border-t border-[var(--border-color)]">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-md border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] transition-colors"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={!selectedVersion}
                onClick={handleCreate}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-medium transition-colors disabled:opacity-50"
              >
                {t.createModal.installCreate}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          /* Automated Provisioning Progress View */
          <div className="p-8 flex flex-col items-center justify-center text-center space-y-4">
            {step === "failed" ? <span role="alert">{t.common.error}</span> : <Loader2 className="w-8 h-8 text-[var(--accent)] animate-spin" />}
            <div>
              <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                {t.createModal[stage]}
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)] mt-1 font-mono">
                {statusMessage}
              </p>
              {step === "failed" && (
                <button onClick={handleCreate} className="mt-4 rounded-md bg-[var(--accent)] px-4 py-2 text-white">
                  {t.createModal.retry}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
