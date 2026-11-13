import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  X,
  Upload,
  FolderArchive,
  Folder,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { WorldValidationResult } from "../../types/server";
import { useLanguage } from "../../context/LanguageContext";

interface UploadWorldModalProps {
  isOpen: boolean;
  serverDirectory: string;
  defaultTargetName?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const UploadWorldModal: React.FC<UploadWorldModalProps> = ({
  isOpen,
  serverDirectory,
  defaultTargetName = "world",
  onClose,
  onSuccess,
}) => {
  const { t } = useLanguage();
  const [importMode, setImportMode] = useState<"zip" | "folder">("zip");
  const [selectedPath, setSelectedPath] = useState<string>("");
  const [validation, setValidation] = useState<WorldValidationResult | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [targetWorldName, setTargetWorldName] = useState(defaultTargetName);
  const [overwrite, setOverwrite] = useState(false);
  const [setActive, setSetActive] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (defaultTargetName) {
      setTargetWorldName(defaultTargetName);
    }
  }, [defaultTargetName, isOpen]);

  if (!isOpen) return null;

  const handleValidatePath = async (filePath: string, mode: "zip" | "folder") => {
    setIsValidating(true);
    setError(null);
    try {
      if (mode === "zip") {
        const res = await invoke<WorldValidationResult>("validate_world_archive", {
          zipPath: filePath,
        });
        setValidation(res);
        if (res.detected_name && (!targetWorldName || targetWorldName === "world")) {
          setTargetWorldName(res.detected_name.toLowerCase().replace(/[^a-z0-9_-]/g, "_"));
        }
      } else {
        const res = await invoke<WorldValidationResult>("validate_world_folder", {
          folderPath: filePath,
        });
        setValidation(res);
        if (res.detected_name && (!targetWorldName || targetWorldName === "world")) {
          setTargetWorldName(res.detected_name.toLowerCase().replace(/[^a-z0-9_-]/g, "_"));
        }
      }
    } catch (err) {
      setError(String(err));
      setValidation(null);
    } finally {
      setIsValidating(false);
    }
  };

  const handleBrowseZip = async () => {
    try {
      const path = await invoke<string | null>("pick_file_dialog", {
        title: "Sélectionner une archive de monde Minecraft (.zip)",
        filter: "Minecraft World ZIP (*.zip)|*.zip|All Files (*.*)|*.*",
      });
      if (path) {
        setSelectedPath(path);
        handleValidatePath(path, "zip");
      }
    } catch (err) {
      setError(String(err));
    }
  };

  const handleBrowseFolder = async () => {
    try {
      const path = await invoke<string | null>("pick_folder_dialog", {
        title: "Sélectionner le dossier du monde Minecraft (contenant level.dat)",
      });
      if (path) {
        setSelectedPath(path);
        handleValidatePath(path, "folder");
      }
    } catch (err) {
      setError(String(err));
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // On Tauri WebView2, (file as any).path holds full path
      const fullPath = (file as unknown as { path?: string }).path;
      if (fullPath) {
        setSelectedPath(fullPath);
        handleValidatePath(fullPath, "zip");
      } else {
        setError("Impossible de déterminer le chemin local du fichier. Veuillez utiliser le bouton 'Parcourir les fichiers'.");
      }
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPath || !validation || !validation.is_valid) return;

    const clean = targetWorldName.trim();
    if (!clean) {
      setError("Le nom de destination du monde est requis.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      if (importMode === "zip") {
        await invoke("import_world_archive", {
          serverDir: serverDirectory,
          zipPath: selectedPath,
          targetWorldName: clean,
          overwrite,
          setActive,
        });
      } else {
        await invoke("import_world_from_folder", {
          serverDir: serverDirectory,
          sourceFolder: selectedPath,
          targetWorldName: clean,
          overwrite,
          setActive,
        });
      }
      onSuccess();
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md backdrop-anim">
      <div className="relative w-full max-w-xl flex flex-col rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden text-xs modal-anim">
        
        {/* Titlebar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-color)] bg-[var(--bg-base)]/50">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-[var(--accent)]/10 border border-[var(--accent)]/20 text-[var(--accent)]">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-sm text-[var(--text-primary)]">{t.uploadWorldModal.title}</h3>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {t.uploadWorldModal.subtitle}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleImport} className="p-6 space-y-5">
          {/* Format Picker Toggle */}
          <div className="flex rounded-lg bg-[var(--bg-base)] border border-[var(--border-color)] p-1 gap-1">
            <button
              type="button"
              onClick={() => {
                setImportMode("zip");
                setSelectedPath("");
                setValidation(null);
              }}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md font-medium text-xs transition-colors ${
                importMode === "zip"
                  ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] shadow-sm border border-[var(--border-color)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <FolderArchive className="w-3.5 h-3.5" />
              {t.uploadWorldModal.zipTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setImportMode("folder");
                setSelectedPath("");
                setValidation(null);
              }}
              className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-md font-medium text-xs transition-colors ${
                importMode === "folder"
                  ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] shadow-sm border border-[var(--border-color)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Folder className="w-3.5 h-3.5" />
              {t.uploadWorldModal.folderTab}
            </button>
          </div>

          {/* Source Selection Zone */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium text-zinc-300 flex items-center justify-between">
              <span>{importMode === "zip" ? t.uploadWorldModal.zipTab : t.uploadWorldModal.folderTab}</span>
              {selectedPath && (
                <span className="font-mono text-[10px] text-zinc-500 truncate max-w-xs">
                  {selectedPath}
                </span>
              )}
            </label>

            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={selectedPath}
                placeholder={
                  importMode === "zip"
                    ? "Aucun fichier ZIP sélectionné..."
                    : "Aucun dossier sélectionné..."
                }
                className="flex-1 px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-zinc-200 font-mono text-[11px] outline-none"
              />
              <button
                type="button"
                onClick={importMode === "zip" ? handleBrowseZip : handleBrowseFolder}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-medium rounded-lg flex items-center gap-1.5 transition-colors shrink-0"
              >
                <Folder className="w-3.5 h-3.5 text-zinc-400" />
                Parcourir...
              </button>
            </div>

            {/* Hidden fallback file input for drag & drop or direct pick */}
            {importMode === "zip" && (
              <input
                type="file"
                id="world-zip-input"
                accept=".zip"
                onChange={handleFileInputChange}
                className="hidden"
              />
            )}
          </div>

          {/* Validation Feedback & Inspector Panel */}
          {isValidating && (
            <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-950/60 flex items-center gap-3 text-zinc-400">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)] shrink-0" />
              <span>Analyse et vérification de l'intégrité du monde...</span>
            </div>
          )}

          {validation && (
            <div
              className={`p-4 rounded-xl border space-y-3 ${
                validation.is_valid
                  ? "border-emerald-500/30 bg-emerald-500/5 text-zinc-300"
                  : "border-rose-500/30 bg-rose-500/5 text-rose-300"
              }`}
            >
              <div className="flex items-center gap-2">
                {validation.is_valid ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span className="font-semibold text-xs text-zinc-100">
                  {validation.is_valid
                    ? "Monde Minecraft vérifié et compatible"
                    : "Format de monde non conforme"}
                </span>
              </div>

              {validation.is_valid ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1 text-[11px] font-mono">
                  <div className="p-2 rounded bg-zinc-900/60 border border-zinc-800">
                    <span className="text-zinc-500 block text-[10px]">Nom détecté:</span>
                    <span className="text-zinc-200 font-semibold truncate block">
                      {validation.detected_name}
                    </span>
                  </div>

                  <div className="p-2 rounded bg-zinc-900/60 border border-zinc-800">
                    <span className="text-zinc-500 block text-[10px]">Version:</span>
                    <span className="text-zinc-200 font-semibold truncate block">
                      {validation.mc_version || (validation.data_version ? `Data v${validation.data_version}` : "Inconnue")}
                    </span>
                  </div>

                  <div className="p-2 rounded bg-zinc-900/60 border border-zinc-800">
                    <span className="text-zinc-500 block text-[10px]">Graine (Seed):</span>
                    <span className="text-zinc-200 font-semibold truncate block">
                      {validation.seed || "Non spécifiée"}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-rose-400">
                  {validation.error || "Aucun fichier 'level.dat' valide n'a été trouvé dans l'archive."}
                </p>
              )}

              {validation.warning && (
                <div className="flex items-start gap-2 text-[11px] text-amber-400 pt-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{validation.warning}</span>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400 flex items-center gap-2 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Import Configuration Options */}
          <div className="space-y-4 pt-1 border-t border-zinc-800/80">
            <div>
              <label className="text-[11px] font-medium text-[var(--text-secondary)] block mb-1.5">
                {t.uploadWorldModal.destinationName}
              </label>
              <input
                type="text"
                value={targetWorldName}
                onChange={(e) => setTargetWorldName(e.target.value)}
                placeholder="Ex: world, survival_s2, adventure"
                className="w-full px-3 py-2 bg-[var(--bg-base)] border border-[var(--border-color)] rounded-lg text-[var(--text-primary)] font-mono text-xs outline-none focus:border-[var(--accent)]"
              />
              <span className="text-[10px] text-[var(--text-secondary)] mt-1 block">
                {t.uploadWorldModal.destinationDesc}
              </span>
            </div>

            <div className="space-y-2.5">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={setActive}
                  onChange={(e) => setSetActive(e.target.checked)}
                  className="rounded border-[var(--border-color)] text-[var(--accent)] focus:ring-0 bg-[var(--bg-subtle)]"
                />
                <span className="text-xs text-[var(--text-primary)]">
                  {t.uploadWorldModal.setActive}
                </span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={overwrite}
                  onChange={(e) => setOverwrite(e.target.checked)}
                  className="rounded border-[var(--border-color)] text-rose-500 focus:ring-0 bg-[var(--bg-subtle)]"
                />
                <span className="text-xs text-[var(--text-primary)]">
                  {t.uploadWorldModal.overwrite}
                </span>
              </label>
            </div>
          </div>

          {/* Actions */}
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
              disabled={isSubmitting || !validation || !validation.is_valid}
              className="flex items-center gap-2 px-5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 text-white text-xs font-medium transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {t.uploadWorldModal.importing}
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t.uploadWorldModal.importButton}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
