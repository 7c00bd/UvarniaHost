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
  RotateCcw,
  Sliders,
  X,
  ArrowRight,
  ShieldAlert,
} from "lucide-react";
import { WorldInfo, WorldDimensionInfo } from "../../types/server";
import { useLanguage } from "../../context/LanguageContext";
import { UploadWorldModal } from "../modals/UploadWorldModal";
import { CreateWorldModal } from "../modals/CreateWorldModal";

interface WorldsTabProps {
  serverId?: string;
  serverDirectory: string;
  isServerRunning: boolean;
}

export const WorldsTab: React.FC<WorldsTabProps> = ({
  serverDirectory,
  isServerRunning,
}) => {
  const { t } = useLanguage();
  const [worlds, setWorlds] = useState<WorldInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modals state
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadTargetName, setUploadTargetName] = useState("world");
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  // Selected world for details/options modal
  const [detailsWorld, setDetailsWorld] = useState<WorldInfo | null>(null);
  const [copiedSeed, setCopiedSeed] = useState(false);

  // Notifications & loading indicators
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
      setExportNotice(`Archive créée : ${path}`);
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
    setCopiedSeed(true);
    setTimeout(() => setCopiedSeed(false), 2000);
  };

  const getDimensionIcon = (dimType: string) => {
    switch (dimType) {
      case "nether":
        return <Flame className="w-4 h-4 text-rose-400" />;
      case "the_end":
        return <Moon className="w-4 h-4 text-purple-400" />;
      default:
        return <Compass className="w-4 h-4 text-emerald-400" />;
    }
  };

  return (
    <div className="flex flex-col h-full bg-[var(--bg-base)] overflow-hidden">
      {/* Top Header */}
      <div className="px-6 py-4 border-b border-[var(--border-color)] bg-[var(--bg-surface)] flex items-center justify-between gap-4">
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
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.worlds.newWorld}
          </button>

          <button
            onClick={() => {
              setUploadTargetName("world");
              setIsUploadOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-base)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] text-xs font-medium transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-400" />
            {t.worlds.importWorld}
          </button>

          <button
            onClick={fetchWorlds}
            className="p-1.5 rounded-md border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
            title={t.worlds.refresh}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Online Server Warning */}
      {isServerRunning && (
        <div className="px-6 py-2 bg-amber-500/10 border-b border-amber-500/20 text-amber-300 flex items-center gap-2 text-xs">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{t.worlds.runningWarning}</span>
        </div>
      )}

      {/* Export Notice */}
      {exportNotice && (
        <div className="px-6 py-2 bg-emerald-500/10 border-b border-emerald-500/20 text-emerald-300 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-mono text-[11px] truncate max-w-2xl">{exportNotice}</span>
          </div>
          <button
            onClick={() => setExportNotice(null)}
            className="text-emerald-400 hover:text-emerald-200 text-[11px] underline shrink-0"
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

      {/* Main Content List */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-[var(--text-secondary)] gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-[var(--accent)]" />
            <span className="text-xs font-mono">Chargement des mondes...</span>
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
            return (
              <div
                key={world.name}
                className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] overflow-hidden shadow-sm transition-all"
              >
                {/* World Header Bar */}
                <div className="px-5 py-3.5 bg-subtle/50 border-b border-[var(--border-color)] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-2 rounded-lg border ${
                        world.is_active
                          ? "bg-accent/10 border-accent/30 text-accent"
                          : "bg-[var(--bg-base)] border-[var(--border-color)] text-[var(--text-secondary)]"
                      }`}
                    >
                      <Globe className="w-4 h-4" />
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm font-mono text-[var(--text-primary)]">
                          {world.display_name}
                        </span>

                        {world.is_active ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            {t.worlds.activeWorld}
                          </span>
                        ) : (
                          <button
                            onClick={() => handleSetActiveWorld(world.name)}
                            disabled={actionLoading !== null}
                            className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold tracking-wider bg-accent/10 hover:bg-accent text-accent hover:text-white border border-accent/30 transition-colors"
                          >
                            <ArrowRight className="w-3 h-3" />
                            {t.worlds.activateWorld}
                          </button>
                        )}

                        {world.hardcore && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold uppercase bg-rose-500/10 text-rose-400 border border-rose-500/20">
                            Hardcore
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)] font-mono mt-0.5">
                        <span>Taille : {world.formatted_size}</span>
                        {world.gamemode && (
                          <span className="capitalize">· {world.gamemode}</span>
                        )}
                        {world.difficulty && (
                          <span className="capitalize">· {world.difficulty}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* World Top Actions: Options, Global ZIP, Delete */}
                  <div className="flex items-center gap-2">
                    {world.previous_world && (
                      <button disabled={isServerRunning || actionLoading !== null}
                        className="rounded-md border border-[var(--border-color)] px-2.5 py-1.5 text-start disabled:opacity-50"
                        onClick={async () => {
                          setActionLoading("restore");
                          try {
                            await invoke("restore_previous_world", { serverDir: serverDirectory, worldName: world.name });
                            await fetchWorlds();
                          } catch (err) { setError(String(err)); }
                          finally { setActionLoading(null); }
                        }}>
                        {t.worlds.restorePrevious}
                        <small className="block text-[var(--text-secondary)]">
                          {new Date(world.previous_world[0]).toLocaleDateString()} · {world.previous_world[1]}
                        </small>
                      </button>
                    )}
                    <button
                      onClick={() => setDetailsWorld(world)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-base)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium transition-colors"
                      title="Afficher les détails et options du monde"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Options</span>
                    </button>

                    <button
                      onClick={() => handleExportWorld(world.name)}
                      disabled={actionLoading !== null}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-base)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium transition-colors"
                      title="Télécharger l'archive ZIP complète du monde"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t.worlds.downloadZip}</span>
                    </button>

                    <button
                      onClick={() => setWorldToDelete(world)}
                      className="p-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-base)] hover:bg-rose-500/10 hover:border-rose-500/30 text-[var(--text-secondary)] hover:text-rose-400 transition-colors"
                      title={t.worlds.deleteWorld}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Dimensions Rows List */}
                <div className="divide-y divide-[var(--border-color)]">
                  {world.dimensions.map((dim: WorldDimensionInfo) => {
                    return (
                      <div
                        key={dim.relative_path}
                        className="px-5 py-3 flex flex-wrap items-center justify-between gap-4 hover:bg-subtle/30 transition-colors"
                      >
                        {/* Left: Dimension icon + name + folder + region count */}
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <div className="p-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-base)] shrink-0">
                            {getDimensionIcon(dim.dimension_type)}
                          </div>

                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-xs text-[var(--text-primary)]">
                                {dim.name}
                              </span>
                              <span className="font-mono text-[10px] text-[var(--text-secondary)]">
                                ({dim.relative_path})
                              </span>
                            </div>

                            <div className="flex items-center gap-2 text-[10px] font-mono text-[var(--text-secondary)] mt-0.5">
                              <span>{dim.formatted_size}</span>
                              <span>·</span>
                              <span>
                                {dim.exists_on_disk
                                  ? `${dim.region_count} ${t.worlds.regionsCount}`
                                  : t.worlds.notGenerated}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Middle: Active world switches (Forcer la màj & Optimiser) */}
                        {world.is_active && dim.dimension_type === "overworld" && (
                          <div className="flex items-center gap-5 text-xs text-[var(--text-secondary)]">
                            <label className="flex items-center gap-2 cursor-pointer select-none">
                              <span className="text-[11px] font-medium text-[var(--text-primary)]">
                                {t.worlds.forceUpgrade}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleFlag(world, "force_upgrade", !world.force_upgrade)
                                }
                                className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                  world.force_upgrade ? "bg-[var(--accent)]" : "bg-[var(--bg-subtle)] border-[var(--border-color)]"
                                }`}
                              >
                                <span
                                  className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                                    world.force_upgrade ? "translate-x-3" : "translate-x-0"
                                  }`}
                                />
                              </button>
                            </label>

                            <label className="flex items-center gap-2 cursor-pointer select-none">
                              <span className="text-[11px] font-medium text-[var(--text-primary)]">
                                {t.worlds.eraseCache}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleToggleFlag(world, "erase_cache", !world.erase_cache)
                                }
                                className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                  world.erase_cache ? "bg-emerald-500" : "bg-[var(--bg-subtle)] border-[var(--border-color)]"
                                }`}
                              >
                                <span
                                  className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                                    world.erase_cache ? "translate-x-3" : "translate-x-0"
                                  }`}
                                />
                              </button>
                            </label>
                          </div>
                        )}

                        {/* Right: Dimension Actions Buttons */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          {/* Download ZIP */}
                          <button
                            onClick={() => handleExportDimension(world.name, dim.dimension_type)}
                            disabled={!dim.exists_on_disk || actionLoading !== null}
                            className="flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-base)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] font-medium disabled:opacity-40 transition-colors"
                            title={`Télécharger l'archive ZIP de ${dim.name}`}
                          >
                            <Download className="w-3 h-3" />
                            <span>Télécharger</span>
                          </button>

                          {/* Upload / Replace */}
                          <button
                            onClick={() => {
                              setUploadTargetName(dim.relative_path);
                              setIsUploadOpen(true);
                            }}
                            className="flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-base)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-emerald-400 text-[11px] font-medium transition-colors"
                            title={`Remplacer ou importer les fichiers de ${dim.name}`}
                          >
                            <Upload className="w-3 h-3" />
                            <span>Envoyer</span>
                          </button>

                          {/* Open in Explorer */}
                          <button
                            onClick={() => handleOpenExplorer(dim.relative_path)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-base)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] font-medium transition-colors"
                            title={`Ouvrir le dossier ${dim.relative_path} dans l'explorateur`}
                          >
                            <FolderOpen className="w-3 h-3" />
                            <span>Fichiers</span>
                          </button>

                          {/* Reset Dimension */}
                          {dim.exists_on_disk && (
                            <button
                              onClick={() =>
                                setResetDimTarget({
                                  worldName: world.name,
                                  dimType: dim.dimension_type,
                                  dimName: dim.name,
                                })
                              }
                              className="flex items-center gap-1 px-2 py-1 rounded border border-rose-500/20 bg-rose-500/5 hover:bg-rose-500/15 text-rose-400 text-[11px] font-medium transition-colors"
                              title={`Réinitialiser et purger les régions de ${dim.name}`}
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Réinitialiser</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* World Options / Details Modal */}
      {detailsWorld && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm backdrop-anim">
          <div className="w-full max-w-md rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 space-y-4 shadow-2xl modal-anim">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-color)]">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-[var(--accent)]" />
                <h3 className="font-bold text-sm text-[var(--text-primary)]">
                  Options & Détails · {detailsWorld.display_name}
                </h3>
              </div>
              <button
                onClick={() => setDetailsWorld(null)}
                className="p-1 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* Seed */}
              <div>
                <label className="text-[11px] text-[var(--text-secondary)] font-medium block mb-1">
                  Graine de génération (Seed)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={detailsWorld.seed || "Non spécifiée"}
                    className="flex-1 px-3 py-1.5 rounded-md bg-[var(--bg-base)] border border-[var(--border-color)] font-mono text-xs text-[var(--text-primary)] select-all outline-none"
                  />
                  {detailsWorld.seed && (
                    <button
                      onClick={() => handleCopySeed(detailsWorld.seed!)}
                      className="px-3 py-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-base)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] flex items-center gap-1 text-xs"
                    >
                      {copiedSeed ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400">Copié</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                          <span>Copier</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Grid of properties */}
              <div className="grid grid-cols-2 gap-2 pt-2">
                <div className="p-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)]">
                  <span className="text-[10px] text-[var(--text-secondary)] uppercase font-semibold block">
                    Mode de Jeu
                  </span>
                  <span className="font-mono text-xs font-medium text-[var(--text-primary)] capitalize">
                    {detailsWorld.gamemode || "Par défaut"}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)]">
                  <span className="text-[10px] text-[var(--text-secondary)] uppercase font-semibold block">
                    Difficulté
                  </span>
                  <span className="font-mono text-xs font-medium text-[var(--text-primary)] capitalize">
                    {detailsWorld.difficulty || "Normal"}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)]">
                  <span className="text-[10px] text-[var(--text-secondary)] uppercase font-semibold block">
                    Version MC
                  </span>
                  <span className="font-mono text-xs font-medium text-[var(--text-primary)]">
                    {detailsWorld.mc_version || "Inconnue"}
                  </span>
                </div>

                <div className="p-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)]">
                  <span className="text-[10px] text-[var(--text-secondary)] uppercase font-semibold block">
                    Taille Totale
                  </span>
                  <span className="font-mono text-xs font-medium text-[var(--text-primary)]">
                    {detailsWorld.formatted_size}
                  </span>
                </div>
              </div>

              {/* Directory info */}
              <div className="p-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)] space-y-1">
                <span className="text-[10px] text-[var(--text-secondary)] uppercase font-semibold block">
                  Dossier sur le serveur
                </span>
                <span className="font-mono text-[11px] text-[var(--text-primary)] break-all select-all block">
                  {serverDirectory}/{detailsWorld.name}
                </span>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setDetailsWorld(null)}
                className="px-4 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {worldToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm backdrop-anim">
          <div className="w-full max-w-md rounded-xl border border-rose-500/30 bg-[var(--bg-surface)] p-5 space-y-4 shadow-2xl modal-anim">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-[var(--text-primary)]">
                  {t.worlds.deleteConfirmTitle}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Monde : <span className="font-mono font-semibold text-[var(--text-primary)]">{worldToDelete.name}</span>
                </p>
              </div>
            </div>

            <p className="text-xs text-[var(--text-secondary)]">
              {t.worlds.deleteConfirmDesc}
            </p>

            <label className="flex items-center gap-2 p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)] text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={deleteDimensions}
                onChange={(e) => setDeleteDimensions(e.target.checked)}
                className="accent-[var(--danger)]"
              />
              <span className="text-[var(--text-primary)] font-medium">
                {t.worlds.deleteDimensions}
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setWorldToDelete(null)}
                disabled={isDeleting}
                className="px-3 py-1.5 rounded-md border border-[var(--border-color)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={handleDeleteConfirm}
                disabled={isDeleting}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium transition-colors shadow-sm"
              >
                {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Supprimer</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Dimension Modal */}
      {resetDimTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm backdrop-anim">
          <div className="w-full max-w-md rounded-xl border border-rose-500/30 bg-[var(--bg-surface)] p-5 space-y-4 shadow-2xl modal-anim">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-[var(--text-primary)]">
                  {t.worlds.resetDimensionTitle}
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Dimension : <span className="font-mono font-semibold text-[var(--text-primary)]">{resetDimTarget.dimName}</span>
                </p>
              </div>
            </div>

            <p className="text-xs text-[var(--text-secondary)]">
              {t.worlds.resetDimensionDesc}
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setResetDimTarget(null)}
                disabled={isResettingDim}
                className="px-3 py-1.5 rounded-md border border-[var(--border-color)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
              >
                Annuler
              </button>
              <button
                onClick={handleResetDimensionConfirm}
                disabled={isResettingDim}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium transition-colors shadow-sm"
              >
                {isResettingDim && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Purger et Réinitialiser</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload World Modal */}
      <UploadWorldModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        serverDirectory={serverDirectory}
        onSuccess={fetchWorlds}
        defaultTargetName={uploadTargetName}
      />

      {/* Create World Modal */}
      <CreateWorldModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        serverDirectory={serverDirectory}
        onSuccess={fetchWorlds}
      />
    </div>
  );
};
