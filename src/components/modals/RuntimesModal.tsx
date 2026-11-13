import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { X, HardDrive, Download, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { RuntimeInfo } from "../../types/server";

interface RuntimesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RuntimesModal: React.FC<RuntimesModalProps> = ({ isOpen, onClose }) => {
  const [runtimes, setRuntimes] = useState<RuntimeInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [installingVersion, setInstallingVersion] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>("");

  const loadRuntimes = async () => {
    setLoading(true);
    try {
      const data = await invoke<RuntimeInfo[]>("get_installed_runtimes");
      setRuntimes(data);
    } catch (err) {
      console.error("Failed to load runtimes", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadRuntimes();
    }
  }, [isOpen]);

  useEffect(() => {
    const unlisten = listen<string>("runtime-download-progress", (e) => {
      setStatusMessage(e.payload);
    });
    return () => {
      unlisten.then((f) => f());
    };
  }, []);

  const handleInstall = async (version: number) => {
    setInstallingVersion(version);
    setStatusMessage(`Requesting OpenJDK ${version}...`);
    try {
      await invoke("install_specific_runtime", { version });
      await loadRuntimes();
      setStatusMessage(`OpenJDK ${version} installed successfully.`);
    } catch (err) {
      console.error("Install failed", err);
      setStatusMessage(`Failed: ${err}`);
    } finally {
      setInstallingVersion(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-[500px] rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border-color)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[var(--accent)]" />
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Managed Java Runtimes (OpenJDK)
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-3 text-xs">
          <p className="text-[11px] text-[var(--text-secondary)]">
            UvarniaHost automatically matches each Minecraft version with its required headless Java environment.
          </p>

          {statusMessage && (
            <div className="p-2.5 rounded bg-[var(--bg-subtle)] text-[11px] font-mono text-[var(--text-primary)] flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--accent)] shrink-0" />
              <span className="truncate">{statusMessage}</span>
            </div>
          )}

          <div className="space-y-2 mt-2">
            {loading ? (
              <div className="text-center py-6 text-[var(--text-secondary)]">Checking runtime store...</div>
            ) : (
              runtimes.map((rt) => (
                <div
                  key={rt.version}
                  className="p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)] flex items-center justify-between"
                >
                  <div>
                    <div className="font-semibold text-[var(--text-primary)]">
                      Java {rt.version} (OpenJDK)
                    </div>
                    <div className="text-[10px] text-[var(--text-secondary)]">
                      {rt.version === 8 && "Recommended for Minecraft <= 1.16.5"}
                      {rt.version === 11 && "Standard LTS runtime"}
                      {rt.version === 16 && "Required for Minecraft 1.17"}
                      {rt.version === 17 && "Required for Minecraft 1.18 - 1.20.4"}
                      {rt.version === 21 && "Required for Minecraft 1.20.5+"}
                    </div>
                  </div>

                  <div>
                    {rt.is_installed ? (
                      <span className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[var(--success)]/10 text-[var(--success)] text-[11px] font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Installed
                      </span>
                    ) : (
                      <button
                        onClick={() => handleInstall(rt.version)}
                        disabled={installingVersion !== null}
                        className="flex items-center gap-1.5 px-3 py-1 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded text-[11px] font-medium transition-colors disabled:opacity-50"
                      >
                        {installingVersion === rt.version ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Download className="w-3 h-3" />
                        )}
                        Install
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[var(--border-color)] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-md bg-[var(--bg-subtle)] hover:bg-[var(--border-color)] text-[var(--text-primary)] text-xs font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

