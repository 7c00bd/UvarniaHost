import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  X,
  Settings,
  FolderOpen,
  HardDrive,
  ShieldCheck,
  Languages,
  Palette,
  Check,
  ZapOff,
  Activity,
  Zap,
  Sparkles,
  Cpu,
  Shield,
  Info,
  ChevronRight,
  Trash2,
  AlertTriangle,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { useLanguage } from "../../context/LanguageContext";
import { useAnimation, AnimationMode } from "../../context/AnimationContext";
import { useSettings } from "../../context/SettingsContext";
import { SUPPORTED_LANGUAGES } from "../../i18n";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type SettingsCategory = "system" | "appearance" | "animations" | "language" | "about" | "uninstall";

interface AppStorageUsage {
  total_mb: number;
  servers_mb: number;
  runtimes_mb: number;
  tools_mb: number;
  cache_mb: number;
  appdata_path: string;
  is_installed_bundle: boolean;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const { theme, setTheme, themes } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const isFr = language === "fr";
  const { mode: animationMode, setMode: setAnimationMode } = useAnimation();
  const { ramSafety, setRamSafety, hostRam, safeMaxRamMb } = useSettings();

  const [activeCategory, setActiveCategory] = useState<SettingsCategory>("system");
  const [testActive, setTestActive] = useState(false);

  // Storage & Uninstaller state
  const [storageUsage, setStorageUsage] = useState<AppStorageUsage | null>(null);
  const [loadingStorage, setLoadingStorage] = useState(false);
  const [cleaningCache, setCleaningCache] = useState(false);
  const [cacheCleanedMessage, setCacheCleanedMessage] = useState<string | null>(null);
  const [showUninstallModal, setShowUninstallModal] = useState(false);
  const [uninstalling, setUninstalling] = useState(false);

  useEffect(() => {
    if (activeCategory === "uninstall") {
      setLoadingStorage(true);
      invoke<AppStorageUsage>("get_storage_usage")
        .then((data) => setStorageUsage(data))
        .catch((err) => console.error("Failed to fetch storage usage", err))
        .finally(() => setLoadingStorage(false));
    }
  }, [activeCategory]);

  if (!isOpen) return null;

  const handleOpenFolder = async () => {
    try {
      await invoke("open_appdata_directory");
    } catch (err) {
      console.error("Failed to open AppData directory", err);
    }
  };

  const handleCleanCache = async () => {
    try {
      setCleaningCache(true);
      const updated = await invoke<AppStorageUsage>("clean_temporary_cache");
      setStorageUsage(updated);
      setCacheCleanedMessage(isFr ? "Cache et fichiers temporaires nettoyés avec succès !" : "Temporary cache cleaned successfully!");
      setTimeout(() => setCacheCleanedMessage(null), 3500);
    } catch (err) {
      console.error("Failed to clean cache", err);
    } finally {
      setCleaningCache(false);
    }
  };

  const handleUninstall = async () => {
    try {
      setUninstalling(true);
      await invoke("uninstall_application");
    } catch (err) {
      console.error("Failed to execute uninstallation", err);
      setUninstalling(false);
    }
  };

  const formatMb = (mb: number) => {
    if (mb >= 1024) {
      return `${(mb / 1024).toFixed(2)} Go`;
    }
    return `${Math.round(mb)} Mo`;
  };

  const handleTriggerTest = () => {
    setTestActive(true);
    setTimeout(() => setTestActive(false), 600);
  };

  const totalHostGb = Math.round((hostRam.total_ram_mb || 16384) / 1024);
  const safeHostGb = Math.round(safeMaxRamMb / 1024);
  const availableGb = Math.round((hostRam.available_ram_mb || 8192) / 1024);

  const categories = [
    {
      id: "system" as SettingsCategory,
      label: "Système & RAM",
      desc: "Allocation mémoire et stockage",
      icon: Cpu,
    },
    {
      id: "appearance" as SettingsCategory,
      label: t.settings.themeTitle,
      desc: "Thèmes de couleur et interface",
      icon: Palette,
    },
    {
      id: "animations" as SettingsCategory,
      label: t.settings.animationTitle,
      desc: "Fluidité et dynamique des effets",
      icon: Sparkles,
    },
    {
      id: "language" as SettingsCategory,
      label: t.settings.languageTitle,
      desc: "Langue de l'application",
      icon: Languages,
    },
    {
      id: "about" as SettingsCategory,
      label: "À propos",
      desc: "Moteur et versions",
      icon: Info,
    },
    {
      id: "uninstall" as SettingsCategory,
      label: isFr ? "Désinstallation" : "Uninstall",
      desc: isFr ? "Suppression propre et traces AppData" : "Full removal & AppData traces",
      icon: Trash2,
      danger: true,
    },
  ];

  const animationCards: {
    id: AnimationMode;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: "none",
      label: t.settings.animationModes.none,
      desc: t.settings.animationModes.noneDesc,
      icon: ZapOff,
    },
    {
      id: "normal",
      label: t.settings.animationModes.normal,
      desc: t.settings.animationModes.normalDesc,
      icon: Activity,
    },
    {
      id: "enhanced",
      label: t.settings.animationModes.enhanced,
      desc: t.settings.animationModes.enhancedDesc,
      icon: Zap,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md backdrop-anim">
      <div className="w-full max-w-4xl h-[640px] max-h-[92vh] rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden flex flex-col text-xs modal-anim">
        
        {/* Titlebar */}
        <div className="px-6 py-3.5 border-b border-[var(--border-color)] flex items-center justify-between bg-background/60">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-accent/10 border border-accent/20 text-accent">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[var(--text-primary)]">
                {t.settings.title}
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)] font-mono">
                UvarniaHost Configuration Engine
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main Body: Left Sidebar + Right Content */}
        <div className="flex-1 flex overflow-hidden">
          
          {/* Left Sidebar Category Tabs */}
          <div className="w-60 shrink-0 border-r border-[var(--border-color)] bg-background/40 p-3 space-y-1 overflow-y-auto">
            <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Catégories
            </div>

            {categories.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              const isDanger = (cat as any).danger;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-all group ${
                    isActive
                      ? isDanger
                        ? "bg-rose-600 text-white shadow-md font-semibold"
                        : "bg-[var(--accent)] text-white shadow-md font-semibold"
                      : isDanger
                      ? "text-rose-400/90 hover:text-rose-300 hover:bg-rose-500/10"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${
                      isActive ? "text-white" : isDanger ? "text-rose-400" : "text-[var(--accent)]"
                    }`} />
                    <div className="truncate">
                      <div className="text-xs truncate">{cat.label}</div>
                      <div className={`text-[10px] truncate ${isActive ? "text-white/80" : "text-[var(--text-secondary)]"}`}>
                        {cat.desc}
                      </div>
                    </div>
                  </div>
                  {isActive && <ChevronRight className="w-3.5 h-3.5 text-white/80 shrink-0" />}
                </button>
              );
            })}
          </div>

          {/* Right Content Area */}
          <div className="flex-1 p-6 overflow-y-auto space-y-6 bg-[var(--bg-surface)]">
            
            {/* TAB 1: SYSTÈME & RAM */}
            {activeCategory === "system" && (
              <div className="space-y-5">
                <div>
                  <h4 className="font-bold text-sm text-[var(--text-primary)]">
                    Système & Sécurité d'Allocation RAM
                  </h4>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    Gérez les limites de ressources allouées à vos serveurs Minecraft pour préserver les performances de Windows.
                  </p>
                </div>

                {/* Sécurité RAM Card */}
                <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-base)] space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-lg bg-accent/10 text-accent shrink-0">
                        <Shield className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-[var(--text-primary)]">
                            Sécurité RAM (Limite à 75% du PC)
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                              ramSafety
                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                            }`}
                          >
                            {ramSafety ? "Active (Recommandé)" : "Désactivée"}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                          {ramSafety
                            ? `Bride la sélection maximale de RAM à 3/4 de votre machine (${safeHostGb} Go max sur vos ${totalHostGb} Go). Les curseurs dans la création et les propriétés sont automatiquement sécurisés.`
                            : "Sécurité levée : vous pouvez désormais sélectionner jusqu'à 32 Go sur n'importe quel serveur (attention aux plantages si vous dépassez la mémoire physique disponible)."}
                        </p>
                      </div>
                    </div>

                    {/* Toggle Switch */}
                    <button
                      type="button"
                      onClick={() => setRamSafety(!ramSafety)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        ramSafety ? "bg-[var(--accent)]" : "bg-[var(--bg-subtle)] border border-[var(--border-color)]"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                          ramSafety ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Diagnostics Matériel */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-base)]">
                    <span className="text-[10px] text-[var(--text-secondary)] uppercase font-semibold block">
                      RAM Physique Totale
                    </span>
                    <span className="font-mono text-base font-bold text-[var(--text-primary)] mt-0.5 block">
                      {totalHostGb} Go
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-base)]">
                    <span className="text-[10px] text-[var(--text-secondary)] uppercase font-semibold block">
                      Plafond Sécurisé (3/4)
                    </span>
                    <span className="font-mono text-base font-bold text-[var(--accent)] mt-0.5 block">
                      {safeHostGb} Go max
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-base)]">
                    <span className="text-[10px] text-[var(--text-secondary)] uppercase font-semibold block">
                      RAM Libre Estimée
                    </span>
                    <span className="font-mono text-base font-bold text-emerald-400 mt-0.5 block">
                      ~{availableGb} Go
                    </span>
                  </div>
                </div>

                {/* Root Data Directory */}
                <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-base)] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs text-[var(--text-primary)] flex items-center gap-2">
                      <HardDrive className="w-4 h-4 text-[var(--accent)]" />
                      {t.settings.storageTitle}
                    </span>
                    <button
                      onClick={handleOpenFolder}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] transition-colors"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                      {t.settings.openInExplorer}
                    </button>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {t.settings.storageDesc}
                  </p>
                  <div className="p-2 rounded-lg bg-[var(--bg-subtle)] text-[11px] font-mono text-[var(--text-secondary)] truncate border border-[var(--border-color)]">
                    %APPDATA%/MinecraftServerManager
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: APPARENCE & THÈMES */}
            {activeCategory === "appearance" && (
              <div className="space-y-4">
                <div>
                  <h4 className="font-bold text-sm text-[var(--text-primary)]">
                    {t.settings.themeTitle}
                  </h4>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    {t.settings.themeDesc}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {themes.map((th) => {
                    const isSelected = theme === th.id;
                    return (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => setTheme(th.id)}
                        className={`p-3.5 rounded-xl border flex flex-col gap-2.5 text-left transition-all ${
                          isSelected
                            ? "border-accent ring-2 ring-accent/50 bg-accent/10 shadow-md"
                            : "border-[var(--border-color)] bg-[var(--bg-base)] hover:border-accent/50 hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className="w-4 h-4 rounded-full border border-black/20 shadow-inner shrink-0"
                              style={{ backgroundColor: th.color }}
                            />
                            <span className="font-semibold text-xs text-[var(--text-primary)] truncate">
                              {th.name}
                            </span>
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                        </div>

                        {/* Preview bar */}
                        <div
                          className="h-2.5 w-full rounded-md border border-black/20 overflow-hidden flex"
                          style={{ backgroundColor: th.bgPreview }}
                        >
                          <div className="h-full w-1/3" style={{ backgroundColor: th.color }} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: ANIMATIONS */}
            {activeCategory === "animations" && (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-sm text-[var(--text-primary)]">
                      {t.settings.animationTitle}
                    </h4>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      {t.settings.animationDesc}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleTriggerTest}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${
                      testActive
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white shadow-lg shadow-[var(--accent-glow)] scale-105"
                        : "border-[var(--border-color)] bg-[var(--bg-base)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                    }`}
                  >
                    <Activity className={`w-3.5 h-3.5 ${testActive ? "animate-spin" : "text-[var(--accent)]"}`} />
                    {t.settings.testAnimation}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {animationCards.map((card) => {
                    const Icon = card.icon;
                    const isSelected = animationMode === card.id;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => setAnimationMode(card.id)}
                        className={`p-4 rounded-xl border flex flex-col gap-2 text-left transition-all ${
                          isSelected
                            ? "border-accent ring-2 ring-accent/50 bg-accent/10 shadow-md"
                            : "border-[var(--border-color)] bg-[var(--bg-base)] hover:border-accent/40 hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <div className="flex items-center gap-2">
                            <div className={`p-1.5 rounded-lg ${
                              isSelected ? "bg-accent/20 text-accent" : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                            }`}>
                              <Icon className="w-4 h-4" />
                            </div>
                            <span className="font-semibold text-xs text-[var(--text-primary)]">
                              {card.label}
                            </span>
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                          {card.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 4: LANGUES */}
            {activeCategory === "language" && (
              <div className="space-y-4">
                <div>
                  <h4 className="font-bold text-sm text-[var(--text-primary)]">
                    {t.settings.languageTitle}
                  </h4>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    {t.settings.languageDesc}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {SUPPORTED_LANGUAGES.map((lang) => {
                    const isSelected = language === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => setLanguage(lang.code)}
                        className={`p-3 rounded-xl border flex flex-col items-start gap-1 text-left transition-all ${
                          isSelected
                            ? "border-accent bg-accent/10 ring-2 ring-accent/50 shadow-md"
                            : "border-[var(--border-color)] bg-[var(--bg-base)] hover:border-accent/40 hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="font-bold text-xs text-[var(--text-primary)]">
                            {lang.nativeName}
                          </span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-accent" />}
                        </div>
                        <span className="text-[10px] text-[var(--text-secondary)]">
                          {lang.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 5: À PROPOS */}
            {activeCategory === "about" && (
              <div className="space-y-4">
                <div>
                  <h4 className="font-bold text-sm text-[var(--text-primary)]">
                    {t.settings.aboutTitle}
                  </h4>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    Informations sur le moteur de virtualisation et d'exécution UvarniaHost.
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-base)] space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-xl bg-accent/10 text-accent border border-accent/20">
                      <ShieldCheck className="w-6 h-6 text-[var(--success)]" />
                    </div>
                    <div>
                      <div className="font-bold text-sm text-[var(--text-primary)]">
                        UvarniaHost Desktop Engine
                      </div>
                      <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                        Version 0.1.0 · Build release native Windows
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                    {t.settings.aboutDesc}
                  </p>

                  <div className="pt-2 border-t border-[var(--border-color)] grid grid-cols-2 gap-2 text-[11px] font-mono">
                    <div>
                      <span className="text-[var(--text-secondary)]">Framework :</span>{" "}
                      <span className="text-[var(--text-primary)]">Tauri v2 + Rust</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-secondary)]">Frontend :</span>{" "}
                      <span className="text-[var(--text-primary)]">React 18 + Vite</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-secondary)]">Runtime :</span>{" "}
                      <span className="text-[var(--text-primary)]">Tokio Asynchrone</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-secondary)]">JVM :</span>{" "}
                      <span className="text-[var(--text-primary)]">Adoptium OpenJDK</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: DÉSINSTALLATION & NETTOYAGE */}
            {activeCategory === "uninstall" && (
              <div className="space-y-5">
                <div>
                  <h4 className="font-bold text-sm text-text-primary">
                    {isFr ? "Désinstallation & Nettoyage des Données" : "Uninstallation & Storage Cleanup"}
                  </h4>
                  <p className="text-[11px] text-text-secondary mt-0.5">
                    {isFr
                      ? "Visualisez l'espace disque consommé par vos serveurs et effectuez une désinstallation propre sans laisser de traces résiduelles."
                      : "Review storage usage by your servers and run a clean uninstallation leaving zero residual traces."}
                  </p>
                </div>

                {/* Storage breakdown card */}
                <div className="p-4 rounded-xl border border-border bg-base space-y-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5 font-bold text-xs text-text-primary">
                      <HardDrive className="w-4 h-4 text-accent" />
                      <span>{isFr ? "Espace Disque Utilisé dans AppData" : "Disk Space Used in AppData"}</span>
                    </div>
                    {loadingStorage ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
                    ) : (
                      <span className="font-mono font-bold text-xs text-accent">
                        {storageUsage ? formatMb(storageUsage.total_mb) : "..."}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-lg bg-surface border border-border space-y-1">
                      <div className="text-[10px] text-text-secondary font-medium">
                        {isFr ? "Serveurs & Mondes" : "Servers & Worlds"}
                      </div>
                      <div className="font-mono font-bold text-xs text-text-primary">
                        {storageUsage ? formatMb(storageUsage.servers_mb) : "..."}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-surface border border-border space-y-1">
                      <div className="text-[10px] text-text-secondary font-medium">
                        {isFr ? "Runtimes Java" : "Java Runtimes"}
                      </div>
                      <div className="font-mono font-bold text-xs text-text-primary">
                        {storageUsage ? formatMb(storageUsage.runtimes_mb) : "..."}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-surface border border-border space-y-1">
                      <div className="text-[10px] text-text-secondary font-medium">
                        {isFr ? "Outils & Playit" : "Tools & Playit"}
                      </div>
                      <div className="font-mono font-bold text-xs text-text-primary">
                        {storageUsage ? formatMb(storageUsage.tools_mb) : "..."}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-surface border border-border space-y-1">
                      <div className="text-[10px] text-text-secondary font-medium">
                        {isFr ? "Cache Local" : "Local Cache"}
                      </div>
                      <div className="font-mono font-bold text-xs text-text-primary">
                        {storageUsage ? formatMb(storageUsage.cache_mb) : "..."}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-border flex items-center justify-between text-[11px] text-text-secondary">
                    <div className="flex items-center gap-1.5 truncate max-w-md font-mono text-[10px]">
                      <span>AppData :</span>
                      <span className="text-text-primary truncate">{storageUsage?.appdata_path}</span>
                    </div>
                    <button
                      onClick={handleOpenFolder}
                      className="flex items-center gap-1 text-accent hover:underline shrink-0 text-xs font-medium"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      {isFr ? "Ouvrir le dossier" : "Open Folder"}
                    </button>
                  </div>
                </div>

                {/* Nettoyage du cache */}
                <div className="p-4 rounded-xl border border-border bg-base space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="font-bold text-xs text-text-primary flex items-center gap-2">
                        <RefreshCw className="w-4 h-4 text-accent" />
                        {isFr ? "Nettoyer les fichiers temporaires et le cache" : "Clean Temporary Cache"}
                      </div>
                      <p className="text-[11px] text-text-secondary mt-1 leading-relaxed">
                        {isFr
                          ? "Supprime les caches locaux et temporaires pour libérer de l'espace sans toucher à vos serveurs ni vos sauvegardes de mondes."
                          : "Deletes local caches and temporary files to free up disk space without affecting your Minecraft servers or worlds."}
                      </p>
                    </div>
                    <button
                      onClick={handleCleanCache}
                      disabled={cleaningCache}
                      className="px-3.5 py-2 rounded-lg border border-border bg-subtle hover:bg-surface text-text-primary text-xs font-medium transition-colors shrink-0 flex items-center gap-1.5"
                    >
                      {cleaningCache ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                      {isFr ? "Nettoyer le cache" : "Clean Cache"}
                    </button>
                  </div>

                  {cacheCleanedMessage && (
                    <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>{cacheCleanedMessage}</span>
                    </div>
                  )}
                </div>

                {/* Zone de danger : Désinstallation complète */}
                <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/5 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 shrink-0">
                      <Trash2 className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <div className="font-bold text-xs text-rose-400">
                        {isFr ? "Désinstallation Complète d'UvarniaHost (Clean Wipe)" : "Complete Uninstallation (Clean Wipe)"}
                      </div>
                      <p className="text-[11px] text-text-secondary leading-relaxed">
                        {isFr
                          ? "Supprime définitivement l'ensemble des données créées par le logiciel pour une désinstallation propre à 100% sans laisser aucun résidu :"
                          : "Permanently removes all data created by the software for a 100% clean uninstallation without leaving any residues:"}
                      </p>
                      <ul className="text-[11px] text-text-secondary list-disc list-inside space-y-0.5 pt-0.5">
                        <li>{isFr ? "Tous les serveurs et mondes Minecraft dans AppData" : "All Minecraft servers and worlds in AppData"}</li>
                        <li>{isFr ? "Tous les runtimes Java téléchargés (Java 8, 17, 21...)" : "All downloaded Java runtimes (Java 8, 17, 21...)"}</li>
                        <li>{isFr ? "L'agent de tunneling Playit et ses configurations" : "Playit tunneling agent and configs"}</li>
                        <li>{isFr ? "Tous les caches, données locales et profils Webview2" : "All caches, local storage, and Webview2 profiles"}</li>
                      </ul>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-rose-500/20 flex justify-end">
                    <button
                      onClick={() => setShowUninstallModal(true)}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-sm"
                    >
                      <Trash2 className="w-4 h-4" />
                      {isFr ? "Désinstaller complètement le logiciel" : "Completely Uninstall Application"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-[var(--border-color)] flex justify-end bg-background/50">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors shadow-sm"
          >
            {t.settings.done}
          </button>
        </div>

        {/* Modal de confirmation de désinstallation */}
        {showUninstallModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <div className="w-full max-w-md p-6 rounded-2xl border border-rose-500/30 bg-surface shadow-2xl space-y-4 modal-anim text-xs">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-text-primary">
                    {isFr ? "Confirmer la désinstallation complète" : "Confirm Full Uninstallation"}
                  </h4>
                  <p className="text-[11px] text-rose-400 font-medium">
                    {isFr ? "Action irréversible · Suppression définitive" : "Irreversible action · Permanent deletion"}
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-base border border-border text-[11px] text-text-secondary leading-relaxed space-y-2">
                <p>
                  {isFr
                    ? "En confirmant, UvarniaHost va se fermer immédiatement et lancer un processus de suppression propre en arrière-plan."
                    : "By confirming, UvarniaHost will immediately close and execute a clean background wipe."}
                </p>
                <p className="text-text-primary font-semibold">
                  {isFr
                    ? "Tous vos serveurs, mondes, runtimes et fichiers de configuration dans AppData seront définitivement effacés."
                    : "All your servers, worlds, runtimes, and AppData config files will be permanently deleted."}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowUninstallModal(false)}
                  disabled={uninstalling}
                  className="px-4 py-2 rounded-lg border border-border bg-subtle hover:bg-base text-text-secondary hover:text-text-primary transition-colors text-xs font-medium"
                >
                  {isFr ? "Annuler" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={handleUninstall}
                  disabled={uninstalling}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-md disabled:opacity-50"
                >
                  {uninstalling ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isFr ? "Désinstallation en cours..." : "Uninstalling..."}</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      <span>{isFr ? "Oui, tout supprimer et désinstaller" : "Yes, Wipe Everything & Uninstall"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
