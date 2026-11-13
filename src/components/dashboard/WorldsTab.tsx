import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Globe,
  Plus,
  Upload,
  Download,
  Trash2,
  FolderOpen,
  RefreshCw,
  Flame,
  Moon,
  Compass,
  Check,
  Copy,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  HardDrive,
  Clock,
  RotateCcw,
  ArrowRight,
} from "lucide-react";
import { WorldInfo } from "../../types/server";
import { useLanguage } from "../../context/LanguageContext";
import { UploadWorldModal } from "../modals/UploadWorldModal";
import { CreateWorldModal } from "../modals/CreateWorldModal";

interface WorldsTabProps {
  serverId?: string;
  serverDirectory: string;
  isServerRunning: boolean;
}

type DimensionFilter = "all" | "overworld" | "nether" | "the_end";

export const WorldsTab: React.FC<WorldsTabProps> = ({
  serverDirectory,
  isServerRunning,
}) => {
  const { t } = useLanguage();
  const [worlds, setWorlds] = useState<WorldInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Dimension filter: all, overworld, nether, the_end
  const [dimensionFilter, setDimensionFilter] = useState<DimensionFilter>("all");

  // Modals state
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadTargetName, setUploadTargetName] = useState("world");
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  // Action states
  const [copiedSeed, setCopiedSeed] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Delete modal state
  const [worldToDelete, setWorldToDelete] = useState<WorldInfo | null>(null);
  const [deleteDimensions, setDeleteDimensions] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);

  // Reset dimension modal state
  const [resetDimTarget, setResetDimTarget] = useState<{
    worldName: string;
    dimType: string;
    dimName: string;
  } | null>(null);
  const [isResettingDim, setIsResettingDim] = useState(false);

  const fetchWorlds = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await invoke<WorldInfo[]>("list_worlds", {
        serverDir: serverDirectory,
      });
      setWorlds(data);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorlds();
  }, [serverDirectory]);

  const handleSetActiveWorld = async (worldName: string) => {
    setActionLoading(`activate_${worldName}`);
    try {
      await invoke("set_active_world", {
        serverDir: serverDirectory,
        worldName,
      });
      await fetchWorlds();
    } catch (err) {
      setError(String(err));
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleFlag = async (
    world: WorldInfo,
    flag: "force_upgrade" | "erase_cache",
    newVal: boolean
  ) => {
    try {
      await invoke("set_world_flags", {
        serverDir: serverDirectory,
        worldName: world.name,
        forceUpgrade: flag === "force_upgrade" ? newVal : world.force_upgrade,
        eraseCache: flag === "erase_cache" ? newVal : world.erase_cache,
      });
      setWorlds((prev) =>
        prev.map((w) =>
          w.name === world.name
            ? {
                ...w,
                [flag]: newVal,
              }
            : w
        )
      );
    } catch (err) {
      setError(String(err));
    }
  };

  const handleExportWorld = async (worldName: string) => {
    setActionLoading(`export_world_${worldName}`);
    try {
      const path = await invoke<string>("export_world_zip", {
        serverDir: serverDirectory,
        worldName,
      });
      setExportNotice(`${t.worlds.exportedSuccess} : ${path}`);
    } catch (err) {
      setError(String(err));
    } finally {
      setActionLoading(null);
    }
  };

  const handleExportDimension = async (worldName: string, dimType: string) => {
    setActionLoading(`export_dim_${worldName}_${dimType}`);
    try {
      const path = await invoke<string>("export_dimension_zip", {
        serverDir: serverDirectory,
        worldName,
        dimensionType: dimType,
      });
      setExportNotice(`Dimension exportée avec succès : ${path}`);
    } catch (err) {
      setError(String(err));
    } finally {
      setActionLoading(null);
    }
  };

  const handleResetDimensionConfirm = async () => {
    if (!resetDimTarget) return;
    setIsResettingDim(true);
    try {
      await invoke("reset_dimension", {
        serverDir: serverDirectory,
        worldName: resetDimTarget.worldName,
        dimensionType: resetDimTarget.dimType,
      });
      setResetDimTarget(null);
      await fetchWorlds();
    } catch (err) {
      setError(String(err));
    } finally {
      setIsResettingDim(false);
    }
  };

  const handleDeleteDimension = async (worldName: string, dimType: string) => {
    setActionLoading(`delete_dim_${worldName}_${dimType}`);
    try {
      await invoke("delete_dimension", {
        serverDir: serverDirectory,
        worldName,
        dimensionType: dimType,
      });
      await fetchWorlds();
    } catch (err) {
      setError(String(err));
    } finally {
      setActionLoading(null);
    }
  };

  const handleOpenExplorer = async (relativePath: string) => {
    try {
      await invoke("open_world_in_explorer", {
        serverDir: serverDirectory,
        worldName: relativePath,
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!worldToDelete) return;
    setIsDeleting(true);
    try {
      await invoke("delete_world", {
        serverDir: serverDirectory,
        worldName: worldToDelete.name,
        deleteDimensions,
      });
      setWorldToDelete(null);
      await fetchWorlds();
    } catch (err) {
      setError(String(err));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCopySeed = (seedText: string) => {
    navigator.clipboard.writeText(seedText);
    setCopiedSeed(seedText);
    setTimeout(() => setCopiedSeed(null), 2000);
  };

  const formatDate = (timestamp?: number | null) => {
    if (!timestamp) return "Non disponible";
    const date = new Date(timestamp);
    return date.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="flex flex-col h-full bg-[var(--bg-base)] overflow-hidden">
      {/* Top Header */}
      <div className="px-6 py-4 border-b border-[var(--border-color)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-sm tracking-wide text-[var(--text-primary)]">
              {t.worlds.title}
            </h2>
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[var(--bg-subtle)] border border-[var(--border-color)] text-[var(--text-secondary)]">
              {worlds.length} {t.worlds.countBadge}
            </span>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
            {t.worlds.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsCreateOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.worlds.newWorld}
          </button>

          <button
            onClick={() => {
              setUploadTargetName("world");
              setIsUploadOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] text-xs font-medium transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-400" />
            {t.worlds.importWorld}
          </button>

          <button
            onClick={fetchWorlds}
            className="p-1.5 rounded-lg border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
            title={t.worlds.refresh}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Dimension Filter Bar */}
      <div className="px-6 py-2.5 border-b border-[var(--border-color)] bg-[var(--bg-base)]/80 flex items-center gap-2 overflow-x-auto text-xs">
        <span className="text-[11px] text-[var(--text-secondary)] font-medium mr-1">
          Filtre dimension :
        </span>
        <button
          onClick={() => setDimensionFilter("all")}
          className={`px-3 py-1 rounded-lg border transition-all flex items-center gap-1.5 ${
            dimensionFilter === "all"
              ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)] font-semibold shadow-sm"
              : "border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          {t.worlds.filterAll}
        </button>
        <button
          onClick={() => setDimensionFilter("overworld")}
          className={`px-3 py-1 rounded-lg border transition-all flex items-center gap-1.5 ${
            dimensionFilter === "overworld"
              ? "border-emerald-500 bg-emerald-500/10 text-emerald-400 font-semibold shadow-sm"
              : "border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Compass className="w-3.5 h-3.5 text-emerald-400" />
          {t.worlds.filterOverworld}
        </button>
        <button
          onClick={() => setDimensionFilter("nether")}
          className={`px-3 py-1 rounded-lg border transition-all flex items-center gap-1.5 ${
            dimensionFilter === "nether"
              ? "border-rose-500 bg-rose-500/10 text-rose-400 font-semibold shadow-sm"
              : "border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Flame className="w-3.5 h-3.5 text-rose-400" />
          {t.worlds.filterNether}
        </button>
        <button
          onClick={() => setDimensionFilter("the_end")}
          className={`px-3 py-1 rounded-lg border transition-all flex items-center gap-1.5 ${
            dimensionFilter === "the_end"
              ? "border-purple-500 bg-purple-500/10 text-purple-400 font-semibold shadow-sm"
              : "border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          }`}
        >
          <Moon className="w-3.5 h-3.5 text-purple-400" />
          {t.worlds.filterTheEnd}
        </button>
      </div>

      {/* Online Server Notice */}
      {isServerRunning && (
        <div className="px-6 py-2.5 bg-amber-500/10 border-b border-amber-500/20 text-amber-300 flex items-center gap-2 text-xs">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{t.worlds.runningWarning}</span>
        </div>
      )}

      {/* Notice Export ZIP */}
      {exportNotice && (
        <div className="px-6 py-2.5 bg-emerald-500/10 border-b border-emerald-500/20 text-emerald-300 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-mono text-[11px]">{exportNotice}</span>
          </div>
          <button
            onClick={() => setExportNotice(null)}
            className="text-emerald-400 hover:text-emerald-200 text-[11px] underline"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Error alert */}
      {error && (
        <div className="m-4 p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400 text-xs flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="underline text-[10px]">
            Masquer
          </button>
        </div>
      )}

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-[var(--text-secondary)] gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-[var(--accent)]" />
            <span className="text-xs font-mono">Lecture et analyse des mondes du serveur...</span>
          </div>
        ) : worlds.length === 0 ? (
          <div className="py-20 text-center text-[var(--text-secondary)] font-mono space-y-2">
            <Globe className="w-10 h-10 mx-auto opacity-30 text-[var(--text-secondary)]" />
            <p className="font-semibold text-[var(--text-primary)]">Aucun monde détecté</p>
            <p className="text-xs text-[var(--text-secondary)]">
              Générez un nouveau monde ou importez une archive ZIP pour commencer.
            </p>
          </div>
        ) : (
          worlds.map((world) => {
            const filteredDims = world.dimensions.filter((dim) => {
              if (dimensionFilter === "all") return true;
              return dim.dimension_type === dimensionFilter;
            });

            return (
              <div
                key={world.name}
                className={`rounded-2xl border transition-all p-5 space-y-4 interactive-card ${
                  world.is_active
                    ? "border-[var(--accent)]/50 bg-[var(--bg-surface)] shadow-lg shadow-[var(--accent-glow)]"
                    : "border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[var(--accent)]/30"
                }`}
              >
                {/* Row 1: World Identity, Active badge, stats, and Activation/Delete Buttons */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-2.5 rounded-xl border ${
                        world.is_active
                          ? "bg-[var(--accent)]/10 border-[var(--accent)]/30 text-[var(--accent)]"
                          : "bg-[var(--bg-subtle)] border-[var(--border-color)] text-[var(--text-secondary)]"
                      }`}
                    >
                      <Globe className="w-5 h-5" />
                    </div>

                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="font-bold text-base font-mono text-[var(--text-primary)]">
                          {world.display_name}
                        </h3>

                        {world.name !== world.display_name && (
                          <span className="text-[10px] font-mono text-[var(--text-secondary)]">
                            (Dossier: {world.name})
                          </span>
                        )}

                        {world.is_active ? (
                          <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3 status-pulse-anim" />
                            {t.worlds.activeWorld}
                          </span>
                        ) : (
                          <button
                            onClick={() => handleSetActiveWorld(world.name)}
                            disabled={actionLoading !== null}
                            className="flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-semibold tracking-wider bg-[var(--accent)]/10 hover:bg-[var(--accent)] text-[var(--accent)] hover:text-white border border-[var(--accent)]/30 transition-colors"
                          >
                            <ArrowRight className="w-3 h-3" />
                            {t.worlds.activateWorld}
                          </button>
                        )}

                        {world.hardcore && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-rose-500/10 text-rose-400 border border-rose-500/30">
                            Hardcore
                          </span>
                        )}

                        {world.mc_version && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[var(--bg-subtle)] border border-[var(--border-color)] text-[var(--text-secondary)]">
                            {world.mc_version}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-4 text-[11px] text-[var(--text-secondary)] mt-1 flex-wrap font-mono">
                        <div className="flex items-center gap-1">
                          <HardDrive className="w-3 h-3 text-[var(--accent)]" />
                          <span>Total : {world.formatted_size}</span>
                        </div>

                        {world.gamemode && (
                          <span className="capitalize">
                            Mode : {world.gamemode}
                          </span>
                        )}

                        {world.difficulty && (
                          <span className="capitalize">
                            Difficulté : {world.difficulty}
                          </span>
                        )}

                        {world.last_modified && (
                          <div className="flex items-center gap-1 text-[10px]">
                            <Clock className="w-3 h-3" />
                            <span>{formatDate(world.last_modified)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Seed & Global World Actions */}
                  <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
                    {world.seed && (
                      <button
                        onClick={() => handleCopySeed(world.seed!)}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] font-mono text-[11px] transition-colors"
                        title="Copier la graine (seed)"
                      >
                        <span className="text-[var(--text-secondary)] text-[10px]">Seed:</span>
                        <span>{world.seed}</span>
                        {copiedSeed === world.seed ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3 text-[var(--text-secondary)]" />
                        )}
                      </button>
                    )}

                    {/* Export Entire World ZIP */}
                    <button
                      onClick={() => handleExportWorld(world.name)}
                      disabled={actionLoading !== null}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] text-xs font-medium transition-colors"
                      title="Télécharger le monde complet (toutes dimensions)"
                    >
                      <Download className="w-3.5 h-3.5 text-blue-400" />
                      <span>{t.worlds.downloadZip}</span>
                    </button>

                    {/* Delete Entire World */}
                    <button
                      onClick={() => setWorldToDelete(world)}
                      className="p-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)] hover:bg-rose-500/10 hover:border-rose-500/30 text-[var(--text-secondary)] hover:text-rose-400 transition-colors"
                      title={t.worlds.deleteWorld}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Row 2: SEPARATED DIMENSIONS SECTION */}
                <div className="space-y-2 pt-2 border-t border-[var(--border-color)]">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                      Dimensions du Monde ({world.dimensions.length})
                    </span>
                    <span className="text-[10px] text-[var(--text-secondary)]">
                      Accédez et gérez distinctement l'Overworld, le Nether et l'End
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {filteredDims.map((dim) => {
                      const isNether = dim.dimension_type === "nether";
                      const isEnd = dim.dimension_type === "the_end";

                      const dimIcon = isNether ? Flame : isEnd ? Moon : Compass;
                      const IconComponent = dimIcon;

                      const themeAccent = isNether
                        ? "border-rose-500/30 bg-rose-500/5 text-rose-400"
                        : isEnd
                        ? "border-purple-500/30 bg-purple-500/5 text-purple-400"
                        : "border-emerald-500/30 bg-emerald-500/5 text-emerald-400";

                      return (
                        <div
                          key={dim.relative_path}
                          className="flex flex-col justify-between p-3.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-base)] space-y-3"
                        >
                          {/* Dim Header */}
                          <div>
                            <div className="flex items-center justify-between mb-1.5">
                              <div className="flex items-center gap-2">
                                <div className={`p-1.5 rounded-lg border ${themeAccent}`}>
                                  <IconComponent className="w-4 h-4" />
                                </div>
                                <div>
                                  <h4 className="font-bold text-xs text-[var(--text-primary)]">
                                    {dim.name}
                                  </h4>
                                  <span className="font-mono text-[10px] text-[var(--text-secondary)] block">
                                    {dim.relative_path}
                                  </span>
                                </div>
                              </div>

                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium ${
                                  dim.exists_on_disk
                                    ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-color)]"
                                    : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                }`}
                              >
                                {dim.formatted_size}
                              </span>
                            </div>

                            <div className="flex items-center gap-3 text-[10px] text-[var(--text-secondary)] font-mono mt-2">
                              <span>
                                {dim.exists_on_disk
                                  ? `${dim.region_count} ${t.worlds.regionsCount}`
                                  : t.worlds.notGenerated}
                              </span>
                            </div>
                          </div>

                          {/* Dim Actions Toolbar */}
                          <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-[var(--border-color)]">
                            <div className="flex items-center gap-1">
                              {/* Download Dimension ZIP */}
                              <button
                                onClick={() => handleExportDimension(world.name, dim.dimension_type)}
                                disabled={!dim.exists_on_disk || actionLoading !== null}
                                className="flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] disabled:opacity-40 transition-colors"
                                title={`Télécharger l'archive ZIP de la dimension ${dim.name}`}
                              >
                                <Download className="w-3 h-3" />
                                <span>ZIP</span>
                              </button>

                              {/* Upload / Replace Dimension */}
                              <button
                                onClick={() => {
                                  setUploadTargetName(dim.relative_path);
                                  setIsUploadOpen(true);
                                }}
                                className="flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-emerald-400 text-[11px] transition-colors"
                                title={`Remplacer ou importer un fichier pour la dimension ${dim.name}`}
                              >
                                <Upload className="w-3 h-3" />
                                <span>Envoyer</span>
                              </button>

                              {/* Open Folder in Explorer */}
                              <button
                                onClick={() => handleOpenExplorer(dim.relative_path)}
                                className="p-1 rounded-md border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                                title={`Ouvrir le dossier ${dim.relative_path} dans l'explorateur`}
                              >
                                <FolderOpen className="w-3 h-3" />
                              </button>
                            </div>

                            {/* Reset Dimension (For Nether, End, or Overworld) */}
                            {dim.exists_on_disk && (
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() =>
                                    setResetDimTarget({
                                      worldName: world.name,
                                      dimType: dim.dimension_type,
                                      dimName: dim.name,
                                    })
                                  }
                                  className="flex items-center gap-1 px-2 py-1 rounded-md border border-rose-500/20 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-[11px] font-medium transition-colors"
                                  title={`Réinitialiser et purger les régions de la dimension ${dim.name}`}
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>{t.worlds.resetDimension}</span>
                                </button>
                                {dim.dimension_type !== "overworld" && (
                                  <button
                                    onClick={() => handleDeleteDimension(world.name, dim.dimension_type)}
                                    disabled={actionLoading !== null}
                                    className="p-1 rounded-md border border-[var(--border-color)] hover:border-rose-500/40 hover:bg-rose-500/10 text-[var(--text-secondary)] hover:text-rose-400 transition-colors"
                                    title={`Supprimer la dimension ${dim.name}`}
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Row 3: Active World Switches (Force Upgrade & Erase Cache) */}
                {world.is_active && (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-3 border-t border-[var(--border-color)]">
                    <div className="flex items-center gap-6 flex-wrap">
                      {/* Switch 1: Forcer la mise à jour (--forceUpgrade) */}
                      <label className="flex items-center gap-2.5 cursor-pointer select-none">
                        <span className="text-xs font-medium text-[var(--text-primary)]">
                          {t.worlds.forceUpgrade}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleFlag(world, "force_upgrade", !world.force_upgrade)
                          }
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            world.force_upgrade ? "bg-[var(--accent)]" : "bg-[var(--bg-subtle)]"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                              world.force_upgrade ? "translate-x-4" : "translate-x-0"
                            }`}
                          />
                        </button>
                        <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                          (--forceUpgrade)
                        </span>
                      </label>

                      {/* Switch 2: Optimiser / Purger le cache (--eraseCache) */}
                      <label className="flex items-center gap-2.5 cursor-pointer select-none">
                        <span className="text-xs font-medium text-[var(--text-primary)]">
                          {t.worlds.eraseCache}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleFlag(world, "erase_cache", !world.erase_cache)
                          }
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            world.erase_cache ? "bg-[var(--accent)]" : "bg-[var(--bg-subtle)]"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                              world.erase_cache ? "translate-x-4" : "translate-x-0"
                            }`}
                          />
                        </button>
                        <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                          (--eraseCache)
                        </span>
                      </label>
                    </div>

                    <button
                      onClick={() => handleOpenExplorer(world.name)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium transition-colors"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      {t.worlds.files}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* MODAL 1: Reset Dimension Modal */}
      {resetDimTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md backdrop-anim">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-2xl p-6 space-y-4 modal-anim text-xs">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-sm text-[var(--text-primary)]">
                  {t.worlds.resetDimensionTitle} : {resetDimTarget.dimName}
                </h3>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Monde : {resetDimTarget.worldName}
                </p>
              </div>
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {t.worlds.resetDimensionDesc}
            </p>

            <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-300 text-[11px]">
              Toutes les constructions situées dans cette dimension ({resetDimTarget.dimName}) seront réinitialisées. Les autres dimensions resteront intactes.
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
              <button
                type="button"
                onClick={() => setResetDimTarget(null)}
                className="px-4 py-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium transition-colors"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={isResettingDim}
                onClick={handleResetDimensionConfirm}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium transition-colors disabled:opacity-50"
              >
                {isResettingDim && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirmer la réinitialisation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Delete Entire World Confirmation */}
      {worldToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md backdrop-anim">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-2xl p-6 space-y-4 modal-anim text-xs">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-sm text-[var(--text-primary)]">
                  {t.worlds.deleteConfirmTitle}
                </h3>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Monde : {worldToDelete.name}
                </p>
              </div>
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {t.worlds.deleteConfirmDesc}
            </p>

            <label className="flex items-center gap-2.5 p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)] cursor-pointer">
              <input
                type="checkbox"
                checked={deleteDimensions}
                onChange={(e) => setDeleteDimensions(e.target.checked)}
                className="rounded border-[var(--border-color)] text-rose-500 focus:ring-0 bg-[var(--bg-subtle)]"
              />
              <span className="text-xs text-[var(--text-primary)]">
                {t.worlds.deleteDimensions}
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
              <button
                type="button"
                onClick={() => setWorldToDelete(null)}
                className="px-4 py-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium transition-colors"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleDeleteConfirm}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium transition-colors disabled:opacity-50"
              >
                {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload World Modal */}
      <UploadWorldModal
        isOpen={isUploadOpen}
        defaultTargetName={uploadTargetName}
        serverDirectory={serverDirectory}
        onClose={() => setIsUploadOpen(false)}
        onSuccess={() => {
          fetchWorlds();
        }}
      />

      {/* Create World Modal */}
      <CreateWorldModal
        isOpen={isCreateOpen}
        serverDirectory={serverDirectory}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={() => {
          fetchWorlds();
        }}
      />
    </div>
  );
};
