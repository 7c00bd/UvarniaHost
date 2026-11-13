import React, { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  X,
  Compass,
  Layers,
  Swords,
  CheckCircle2,
  AlertCircle,
  Loader2,
  TreePine,
  Maximize2,
  Box,
  Flame,
  Moon,
  Sparkles,
  Map,
  ChevronDown,
  ChevronUp,
  Settings2,
  Eye,
  Gift,
} from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

interface CreateWorldModalProps {
  isOpen: boolean;
  serverDirectory: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const CreateWorldModal: React.FC<CreateWorldModalProps> = ({
  isOpen,
  serverDirectory,
  onClose,
  onSuccess,
}) => {
  const { t } = useLanguage();
  const [worldName, setWorldName] = useState("");
  const [seed, setSeed] = useState("");
  const [worldType, setWorldType] = useState("normal");
  const [difficulty, setDifficulty] = useState("normal");
  const [gamemode, setGamemode] = useState("survival");
  const [hardcore, setHardcore] = useState(false);
  const [generateStructures, setGenerateStructures] = useState(true);
  const [setActive, setSetActive] = useState(true);

  // Advanced options
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [bonusChest, setBonusChest] = useState(false);
  const [spawnMonsters, setSpawnMonsters] = useState(true);
  const [spawnAnimals, setSpawnAnimals] = useState(true);
  const [spawnNpcs, setSpawnNpcs] = useState(true);
  const [viewDistance, setViewDistance] = useState(10);
  const [generatorSettings, setGeneratorSettings] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = worldName.trim();
    if (!clean) {
      setError(t.createWorldModal.worldName + " est requis.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await invoke("create_new_world", {
        serverDir: serverDirectory,
        worldName: clean,
        seed: seed.trim() ? seed.trim() : null,
        worldType,
        difficulty,
        hardcore,
        generateStructures,
        bonusChest,
        spawnMonsters,
        spawnAnimals,
        spawnNpcs,
        generatorSettings: generatorSettings.trim() ? generatorSettings.trim() : null,
        viewDistance,
        setActive,
      });

      onSuccess();
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  const worldTypesConfig = [
    {
      id: "normal",
      label: t.createWorldModal.types.normal,
      desc: t.createWorldModal.typesDesc.normal,
      icon: TreePine,
      badgeColor: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    },
    {
      id: "flat",
      label: t.createWorldModal.types.flat,
      desc: t.createWorldModal.typesDesc.flat,
      icon: Layers,
      badgeColor: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    },
    {
      id: "void",
      label: t.createWorldModal.types.void,
      desc: t.createWorldModal.typesDesc.void,
      icon: Box,
      badgeColor: "text-cyan-400 bg-cyan-500/10 border-cyan-500/20",
    },
    {
      id: "large_biomes",
      label: t.createWorldModal.types.largeBiomes,
      desc: t.createWorldModal.typesDesc.largeBiomes,
      icon: Map,
      badgeColor: "text-blue-400 bg-blue-500/10 border-blue-500/20",
    },
    {
      id: "amplified",
      label: t.createWorldModal.types.amplified,
      desc: t.createWorldModal.typesDesc.amplified,
      icon: Maximize2,
      badgeColor: "text-indigo-400 bg-indigo-500/10 border-indigo-500/20",
    },
    {
      id: "the_nether",
      label: t.createWorldModal.types.nether,
      desc: t.createWorldModal.typesDesc.nether,
      icon: Flame,
      badgeColor: "text-rose-400 bg-rose-500/10 border-rose-500/20",
    },
    {
      id: "the_end",
      label: t.createWorldModal.types.theEnd,
      desc: t.createWorldModal.typesDesc.theEnd,
      icon: Moon,
      badgeColor: "text-purple-400 bg-purple-500/10 border-purple-500/20",
    },
    {
      id: "single_biome",
      label: t.createWorldModal.types.singleBiome,
      desc: t.createWorldModal.typesDesc.singleBiome,
      icon: Sparkles,
      badgeColor: "text-teal-400 bg-teal-500/10 border-teal-500/20",
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md backdrop-anim">
      <div className="relative w-full max-w-2xl flex flex-col rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden text-xs modal-anim">
        
        {/* Titlebar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-color)] bg-[var(--bg-base)]/50">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-[var(--accent)]/10 border border-[var(--accent)]/20 text-[var(--accent)]">
              <Compass className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-sm text-[var(--text-primary)]">
                {t.createWorldModal.title}
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {t.createWorldModal.subtitle}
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {error && (
            <div className="p-3.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* World Name */}
          <div>
            <label className="text-[11px] font-medium text-[var(--text-secondary)] block mb-1.5">
              {t.createWorldModal.worldName} *
            </label>
            <input
              type="text"
              required
              value={worldName}
              onChange={(e) => setWorldName(e.target.value)}
              placeholder="Ex: survival_s2, nether_hub, void_skyblock"
              className="w-full px-3 py-2 bg-[var(--bg-base)] border border-[var(--border-color)] rounded-lg text-[var(--text-primary)] font-mono text-xs outline-none focus:border-[var(--accent)]"
            />
            <span className="text-[10px] text-[var(--text-secondary)] mt-1 block">
              {t.createWorldModal.worldNameDesc}
            </span>
          </div>

          {/* Seed */}
          <div>
            <label className="text-[11px] font-medium text-[var(--text-secondary)] block mb-1.5">
              {t.createWorldModal.seed}
            </label>
            <input
              type="text"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              placeholder={t.createWorldModal.seedPlaceholder}
              className="w-full px-3 py-2 bg-[var(--bg-base)] border border-[var(--border-color)] rounded-lg text-[var(--text-primary)] font-mono text-xs outline-none focus:border-[var(--accent)]"
            />
          </div>

          {/* World Type & Dimension Selection Grid */}
          <div>
            <label className="text-[11px] font-medium text-[var(--text-secondary)] block mb-2">
              {t.createWorldModal.worldType}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {worldTypesConfig.map((item) => {
                const Icon = item.icon;
                const isSelected = worldType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setWorldType(item.id);
                      if (item.id === "void") {
                        setGenerateStructures(false);
                      }
                    }}
                    className={`p-2.5 rounded-xl border flex flex-col items-start gap-1.5 text-left transition-all interactive-card relative ${
                      isSelected
                        ? "border-[var(--accent)] ring-1 ring-[var(--accent)] bg-[var(--accent)]/10 shadow-sm"
                        : "border-[var(--border-color)] bg-[var(--bg-base)] hover:border-[var(--accent)]/40 hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="p-1 rounded-md bg-[var(--bg-subtle)]">
                        <Icon className="w-4 h-4 text-[var(--accent)]" />
                      </div>
                      {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent)]" />}
                    </div>
                    <span className="font-semibold text-xs text-[var(--text-primary)] line-clamp-1">
                      {item.label}
                    </span>
                    <span className="text-[10px] text-[var(--text-secondary)] line-clamp-2 leading-tight">
                      {item.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Gamemode & Difficulty */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="text-[11px] font-medium text-[var(--text-secondary)] block mb-1.5">
                {t.createWorldModal.gamemode}
              </label>
              <select
                value={gamemode}
                onChange={(e) => setGamemode(e.target.value)}
                className="w-full px-3 py-2 bg-[var(--bg-base)] border border-[var(--border-color)] rounded-lg text-[var(--text-primary)] text-xs outline-none focus:border-[var(--accent)]"
              >
                <option value="survival">Survival</option>
                <option value="creative">Creative</option>
                <option value="adventure">Adventure</option>
                <option value="spectator">Spectator</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-medium text-[var(--text-secondary)] block mb-1.5">
                {t.createWorldModal.difficulty}
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full px-3 py-2 bg-[var(--bg-base)] border border-[var(--border-color)] rounded-lg text-[var(--text-primary)] text-xs outline-none focus:border-[var(--accent)]"
              >
                <option value="peaceful">Peaceful</option>
                <option value="easy">Easy</option>
                <option value="normal">Normal</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>

          {/* Core Toggles */}
          <div className="space-y-2 pt-2 border-t border-[var(--border-color)]">
            <label className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--bg-base)] border border-[var(--border-color)] cursor-pointer">
              <div>
                <span className="font-medium text-[var(--text-primary)] block">
                  {t.createWorldModal.structures}
                </span>
                <span className="text-[10px] text-[var(--text-secondary)]">
                  {t.createWorldModal.structuresDesc}
                </span>
              </div>
              <input
                type="checkbox"
                checked={generateStructures}
                onChange={(e) => setGenerateStructures(e.target.checked)}
                className="rounded border-[var(--border-color)] text-[var(--accent)] focus:ring-0 bg-[var(--bg-subtle)] w-4 h-4 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--bg-base)] border border-[var(--border-color)] cursor-pointer">
              <div>
                <span className="font-medium text-rose-400 block flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5" />
                  {t.createWorldModal.hardcore}
                </span>
                <span className="text-[10px] text-[var(--text-secondary)]">
                  {t.createWorldModal.hardcoreDesc}
                </span>
              </div>
              <input
                type="checkbox"
                checked={hardcore}
                onChange={(e) => setHardcore(e.target.checked)}
                className="rounded border-[var(--border-color)] text-rose-500 focus:ring-0 bg-[var(--bg-subtle)] w-4 h-4 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--bg-base)] border border-[var(--border-color)] cursor-pointer">
              <div>
                <span className="font-medium text-emerald-400 block flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t.createWorldModal.setActive}
                </span>
                <span className="text-[10px] text-[var(--text-secondary)]">
                  {t.createWorldModal.setActiveDesc}
                </span>
              </div>
              <input
                type="checkbox"
                checked={setActive}
                onChange={(e) => setSetActive(e.target.checked)}
                className="rounded border-[var(--border-color)] text-emerald-500 focus:ring-0 bg-[var(--bg-subtle)] w-4 h-4 cursor-pointer"
              />
            </label>
          </div>

          {/* Section: Options Avancées (Collapsible Accordion) */}
          <div className="pt-2 border-t border-[var(--border-color)]">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="w-full flex items-center justify-between p-2.5 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-base)] text-[var(--text-primary)] border border-[var(--border-color)] transition-colors"
            >
              <div className="flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-[var(--accent)]" />
                <span className="font-semibold text-xs">{t.createWorldModal.advancedTitle}</span>
              </div>
              {showAdvanced ? (
                <ChevronUp className="w-4 h-4 text-[var(--text-secondary)]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[var(--text-secondary)]" />
              )}
            </button>

            {showAdvanced && (
              <div className="mt-3 space-y-3 p-3.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-base)]/50 modal-anim">
                {/* Bonus Chest */}
                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <span className="font-medium text-xs text-[var(--text-primary)] flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5 text-amber-400" />
                      {t.createWorldModal.bonusChest}
                    </span>
                    <span className="text-[10px] text-[var(--text-secondary)] block">
                      {t.createWorldModal.bonusChestDesc}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={bonusChest}
                    onChange={(e) => setBonusChest(e.target.checked)}
                    className="rounded border-[var(--border-color)] text-[var(--accent)] focus:ring-0 bg-[var(--bg-subtle)] w-4 h-4 cursor-pointer"
                  />
                </label>

                {/* Spawns entities toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[var(--border-color)]">
                  <label className="flex items-center justify-between p-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] cursor-pointer">
                    <span className="text-[11px] text-[var(--text-primary)]">
                      {t.createWorldModal.spawnMonsters}
                    </span>
                    <input
                      type="checkbox"
                      checked={spawnMonsters}
                      onChange={(e) => setSpawnMonsters(e.target.checked)}
                      className="rounded border-[var(--border-color)] text-[var(--accent)] focus:ring-0 bg-[var(--bg-base)] w-3.5 h-3.5 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between p-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] cursor-pointer">
                    <span className="text-[11px] text-[var(--text-primary)]">
                      {t.createWorldModal.spawnAnimals}
                    </span>
                    <input
                      type="checkbox"
                      checked={spawnAnimals}
                      onChange={(e) => setSpawnAnimals(e.target.checked)}
                      className="rounded border-[var(--border-color)] text-[var(--accent)] focus:ring-0 bg-[var(--bg-base)] w-3.5 h-3.5 cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between p-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] cursor-pointer">
                    <span className="text-[11px] text-[var(--text-primary)]">
                      {t.createWorldModal.spawnNpcs}
                    </span>
                    <input
                      type="checkbox"
                      checked={spawnNpcs}
                      onChange={(e) => setSpawnNpcs(e.target.checked)}
                      className="rounded border-[var(--border-color)] text-[var(--accent)] focus:ring-0 bg-[var(--bg-base)] w-3.5 h-3.5 cursor-pointer"
                    />
                  </label>
                </div>

                {/* View Distance Slider */}
                <div className="pt-2 border-t border-[var(--border-color)] space-y-1.5">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-[var(--text-secondary)] flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-[var(--accent)]" /> {t.createWorldModal.viewDistance}
                    </span>
                    <span className="font-semibold text-[var(--text-primary)] font-mono">
                      {viewDistance} chunks
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={16}
                    value={viewDistance}
                    onChange={(e) => setViewDistance(Number(e.target.value))}
                    className="w-full accent-[var(--accent)] cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-[var(--text-secondary)]">
                    <span>4 (Ultra léger)</span>
                    <span>10 (Défaut standard)</span>
                    <span>16 (Max)</span>
                  </div>
                </div>

                {/* Custom generator settings input */}
                <div className="pt-2 border-t border-[var(--border-color)]">
                  <label className="text-[11px] font-medium text-[var(--text-secondary)] block mb-1">
                    {t.createWorldModal.generatorSettings}
                  </label>
                  <input
                    type="text"
                    value={generatorSettings}
                    onChange={(e) => setGeneratorSettings(e.target.value)}
                    placeholder={t.createWorldModal.generatorSettingsPlaceholder}
                    className="w-full px-2.5 py-1.5 bg-[var(--bg-base)] border border-[var(--border-color)] rounded-lg text-[var(--text-primary)] font-mono text-[11px] outline-none focus:border-[var(--accent)]"
                  />
                  <span className="text-[10px] text-[var(--text-secondary)] mt-1 block">
                    Utilisé pour les couches extra-plates ou la configuration du vide (`minecraft:air;minecraft:the_void`).
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--border-color)]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium transition-colors"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {t.createWorldModal.generating}
                </>
              ) : (
                <>
                  <Compass className="w-3.5 h-3.5" />
                  {t.createWorldModal.generateButton}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
