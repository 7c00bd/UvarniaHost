import React, { useState } from "react";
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

type SettingsCategory = "system" | "appearance" | "animations" | "language" | "about";

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const { theme, setTheme, themes } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const { mode: animationMode, setMode: setAnimationMode } = useAnimation();
  const { ramSafety, setRamSafety, hostRam, safeMaxRamMb } = useSettings();

  const [activeCategory, setActiveCategory] = useState<SettingsCategory>("system");
  const [testActive, setTestActive] = useState(false);

  if (!isOpen) return null;

  const handleOpenFolder = async () => {
    try {
      await invoke("open_appdata_directory");
    } catch (err) {
      console.error("Failed to open AppData directory", err);
    }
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
        <div className="px-6 py-3.5 border-b border-[var(--border-color)] flex items-center justify-between bg-[var(--bg-base)]/60">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-[var(--accent)]/10 border border-[var(--accent)]/20 text-[var(--accent)]">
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
          <div className="w-60 shrink-0 border-r border-[var(--border-color)] bg-[var(--bg-base)]/40 p-3 space-y-1 overflow-y-auto">
            <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Catégories
            </div>

            {categories.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-all group ${
                    isActive
                      ? "bg-[var(--accent)] text-white shadow-md font-semibold"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-[var(--accent)]"}`} />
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
                      <div className="p-2 rounded-lg bg-[var(--accent)]/10 text-[var(--accent)] shrink-0">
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
                            ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/50 bg-[var(--accent)]/10 shadow-md"
                            : "border-[var(--border-color)] bg-[var(--bg-base)] hover:border-[var(--accent)]/50 hover:bg-[var(--bg-subtle)]"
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
                            ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/50 bg-[var(--accent)]/10 shadow-md"
                            : "border-[var(--border-color)] bg-[var(--bg-base)] hover:border-[var(--accent)]/40 hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <div className="flex items-center gap-2">
                            <div className={`p-1.5 rounded-lg ${
                              isSelected ? "bg-[var(--accent)]/20 text-[var(--accent)]" : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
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
                            ? "border-[var(--accent)] bg-[var(--accent)]/10 ring-2 ring-[var(--accent)]/50 shadow-md"
                            : "border-[var(--border-color)] bg-[var(--bg-base)] hover:border-[var(--accent)]/40 hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="font-bold text-xs text-[var(--text-primary)]">
                            {lang.nativeName}
                          </span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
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
                    <div className="p-2.5 rounded-xl bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/20">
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
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-[var(--border-color)] flex justify-end bg-[var(--bg-base)]/50">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold transition-colors shadow-sm"
          >
            {t.settings.done}
          </button>
        </div>
      </div>
    </div>
  );
};
