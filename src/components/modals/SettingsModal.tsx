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
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { useLanguage } from "../../context/LanguageContext";
import { useAnimation, AnimationMode } from "../../context/AnimationContext";
import { SUPPORTED_LANGUAGES } from "../../i18n";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const { theme, setTheme, themes } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const { mode: animationMode, setMode: setAnimationMode } = useAnimation();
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
      <div className="w-full max-w-xl max-h-[90vh] rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden flex flex-col text-xs modal-anim">
        
        {/* Titlebar */}
        <div className="px-6 py-4 border-b border-[var(--border-color)] flex items-center justify-between bg-[var(--bg-base)]/50">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-[var(--accent)]/10 border border-[var(--accent)]/20 text-[var(--accent)]">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-sm text-[var(--text-primary)]">
                {t.settings.title}
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {t.settings.languageTitle} · {t.settings.themeTitle} · {t.settings.animationTitle}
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

        {/* Content */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          
          {/* Section 1: Language Selection (7 Languages) */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Languages className="w-4 h-4 text-[var(--accent)]" />
              <div>
                <h4 className="font-semibold text-xs text-[var(--text-primary)]">
                  {t.settings.languageTitle}
                </h4>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {t.settings.languageDesc}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 stagger-in">
              {SUPPORTED_LANGUAGES.map((lang) => {
                const isSelected = language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => setLanguage(lang.code)}
                    className={`p-2.5 rounded-xl border flex flex-col items-start gap-1 text-left interactive-card ${
                      isSelected
                        ? "border-[var(--accent)] bg-[var(--accent)]/10 shadow-sm"
                        : "border-[var(--border-color)] bg-[var(--bg-base)] hover:border-[var(--accent)]/40 hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-semibold text-xs text-[var(--text-primary)]">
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

          {/* Section 2: 8 Color Themes Picker */}
          <div className="space-y-3 pt-4 border-t border-[var(--border-color)]">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-[var(--accent)]" />
              <div>
                <h4 className="font-semibold text-xs text-[var(--text-primary)]">
                  {t.settings.themeTitle}
                </h4>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  {t.settings.themeDesc}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 stagger-in">
              {themes.map((th) => {
                const isSelected = theme === th.id;
                return (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => setTheme(th.id)}
                    className={`p-3 rounded-xl border flex flex-col gap-2 text-left relative overflow-hidden interactive-card ${
                      isSelected
                        ? "border-[var(--accent)] ring-1 ring-[var(--accent)] bg-[var(--accent)]/10 shadow-md"
                        : "border-[var(--border-color)] bg-[var(--bg-base)] hover:border-[var(--accent)]/50 hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="flex items-center gap-2 min-w-0">
                        {/* Swatch preview */}
                        <div
                          className="w-4 h-4 rounded-full border border-black/20 shadow-inner shrink-0"
                          style={{ backgroundColor: th.color }}
                        />
                        <span className="font-medium text-[11px] text-[var(--text-primary)] truncate">
                          {th.name}
                        </span>
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                    </div>

                    {/* Preview palette bar */}
                    <div
                      className="h-2 w-full rounded border border-black/20 overflow-hidden flex"
                      style={{ backgroundColor: th.bgPreview }}
                    >
                      <div className="h-full w-1/3" style={{ backgroundColor: th.color }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 3: Animation System Mode */}
          <div className="space-y-3 pt-4 border-t border-[var(--border-color)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                <div>
                  <h4 className="font-semibold text-xs text-[var(--text-primary)]">
                    {t.settings.animationTitle}
                  </h4>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {t.settings.animationDesc}
                  </p>
                </div>
              </div>

              {/* Live interactive test trigger button */}
              <button
                type="button"
                onClick={handleTriggerTest}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg border text-[11px] font-medium transition-all ${
                  testActive
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white shadow-lg shadow-[var(--accent-glow)] scale-105"
                    : "border-[var(--border-color)] bg-[var(--bg-base)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                }`}
              >
                <Activity className={`w-3.5 h-3.5 ${testActive ? "animate-spin" : "text-[var(--accent)]"}`} />
                {t.settings.testAnimation}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {animationCards.map((card) => {
                const Icon = card.icon;
                const isSelected = animationMode === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setAnimationMode(card.id)}
                    className={`p-3 rounded-xl border flex flex-col gap-1.5 text-left interactive-card ${
                      isSelected
                        ? "border-[var(--accent)] ring-1 ring-[var(--accent)] bg-[var(--accent)]/10 shadow-sm"
                        : "border-[var(--border-color)] bg-[var(--bg-base)] hover:border-[var(--accent)]/40 hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="flex items-center gap-2">
                        <div className={`p-1.5 rounded-lg ${
                          isSelected ? "bg-[var(--accent)]/20 text-[var(--accent)]" : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                        }`}>
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-semibold text-xs text-[var(--text-primary)]">
                          {card.label}
                        </span>
                      </div>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                    </div>
                    <p className="text-[10px] text-[var(--text-secondary)] leading-relaxed">
                      {card.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 4: Root Data Directory */}
          <div className="space-y-2 pt-4 border-t border-[var(--border-color)]">
            <div className="p-3.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-base)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--text-primary)] flex items-center gap-2">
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
              <div className="p-2 rounded bg-[var(--bg-subtle)] text-[11px] font-mono text-[var(--text-secondary)] truncate">
                %APPDATA%/MinecraftServerManager
              </div>
            </div>
          </div>

          {/* Section 5: About Engine */}
          <div className="p-3.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-base)] space-y-1">
            <div className="font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--success)]" />
              {t.settings.aboutTitle}
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {t.settings.aboutDesc}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-[var(--border-color)] flex justify-end bg-[var(--bg-base)]/50">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors"
          >
            {t.settings.done}
          </button>
        </div>
      </div>
    </div>
  );
};
