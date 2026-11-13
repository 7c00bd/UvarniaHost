import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Play,
  Square,
  Power,
  RotateCw,
  Cpu,
  HardDrive,
  Users,
  Activity,
  Trash2,
  Edit2,
  Check,
  X,
} from "lucide-react";
import { ServerInstance, ServerLiveMetrics } from "../../types/server";
import { useLanguage } from "../../context/LanguageContext";

interface ServerHeaderProps {
  server: ServerInstance;
  onStart: () => void;
  onStop: () => void;
  onForceStop: () => void;
  onRestart: () => void;
  onDelete: () => void;
  onRename: (newName: string) => void;
}

export const ServerHeader: React.FC<ServerHeaderProps> = ({
  server,
  onStart,
  onStop,
  onForceStop,
  onRestart,
  onDelete,
  onRename,
}) => {
  const { t } = useLanguage();
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(server.name);
  const [metrics, setMetrics] = useState<ServerLiveMetrics>({
    cpu_usage_percent: 0,
    memory_used_mb: 0,
    is_online: false,
    online_players: 0,
    max_players: 0,
    latency_ms: 0,
    version_name: "",
  });

  useEffect(() => {
    setNameInput(server.name);
  }, [server.name]);

  useEffect(() => {
    let isMounted = true;

    if (server.status !== "running") {
      setMetrics({
        cpu_usage_percent: 0,
        memory_used_mb: 0,
        is_online: false,
        online_players: 0,
        max_players: 0,
        latency_ms: 0,
        version_name: "",
      });
      return;
    }

    const poll = async () => {
      try {
        const res = await invoke<ServerLiveMetrics>("query_server_metrics", {
          serverId: server.id,
          pid: null,
          port: server.port,
        });
        if (isMounted) setMetrics(res);
      } catch (err) {
        // Fallback when server is stopped or metrics endpoint is silent
      }
    };

    poll();
    const interval = setInterval(poll, 3000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [server.status, server.id, server.port]);

  const handleSaveRename = () => {
    const trimmed = nameInput.trim();
    if (trimmed && trimmed !== server.name) {
      onRename(trimmed);
    } else {
      setNameInput(server.name);
    }
    setIsEditingName(false);
  };

  const handleCancelRename = () => {
    setNameInput(server.name);
    setIsEditingName(false);
  };

  return (
    <header className="h-16 border-b border-[var(--border-color)] bg-[var(--bg-surface)] px-6 flex items-center justify-between">
      {/* Title & Metadata */}
      <div>
        <div className="flex items-center gap-2">
          {isEditingName ? (
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSaveRename();
                  if (e.key === "Escape") handleCancelRename();
                }}
                autoFocus
                className="px-2 py-0.5 text-xs font-semibold bg-[var(--bg-subtle)] border border-[var(--accent)] rounded text-[var(--text-primary)] outline-none"
              />
              <button
                onClick={handleSaveRename}
                className="p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--success)]"
                title="Save name"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleCancelRename}
                className="p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                title="Cancel"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 group">
              <h1 className="text-sm font-semibold text-[var(--text-primary)]">{server.name}</h1>
              <button
                onClick={() => setIsEditingName(true)}
                className="opacity-0 group-hover:opacity-100 p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded transition-opacity"
                title="Rename Server"
              >
                <Edit2 className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Status Badge */}
          {server.status === "starting" && (
            <span className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              {t.header.starting}
            </span>
          )}
          {server.status === "running" && (
            <span className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 status-pulse-anim" />
              {t.common.active}
            </span>
          )}
          {server.status === "stopping" && (
            <span className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              {t.header.stopping}
            </span>
          )}
          {server.status === "stopped" && (
            <span className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-color)]">
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-600" />
              {t.common.inactive}
            </span>
          )}

          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-secondary)] uppercase">
            {server.type} {server.version}
          </span>
        </div>
        <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-4 mt-0.5 font-mono">
          <span>Port: {server.port}</span>
          <span>RAM: {server.maxRamMb / 1024} GB</span>
          {server.cpuCores && server.cpuCores > 0 && (
            <span>CPU: {server.cpuCores} cores</span>
          )}
        </div>
      </div>

      {/* Live Metrics Readout */}
      {server.status === "running" && (
        <div className="hidden lg:flex items-center gap-6 px-4 py-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)] text-xs">
          <div className="flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span className="text-[var(--text-secondary)]">CPU:</span>
            <span className="font-mono font-medium">{metrics.cpu_usage_percent.toFixed(1)}%</span>
          </div>

          <div className="flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span className="text-[var(--text-secondary)]">RAM:</span>
            <span className="font-mono font-medium">
              {metrics.memory_used_mb} / {server.maxRamMb} MB
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span className="text-[var(--text-secondary)]">Players:</span>
            <span className="font-mono font-medium">
              {metrics.is_online ? `${metrics.online_players}/${metrics.max_players}` : "0"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span className="text-[var(--text-secondary)]">Ping:</span>
            <span className="font-mono font-medium">{metrics.latency_ms}ms</span>
          </div>
        </div>
      )}

      {/* Process Control Buttons */}
      <div className="flex items-center gap-2">
        {server.status === "stopped" ? (
          <button
            onClick={onStart}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[var(--success)] hover:opacity-90 text-white text-xs font-medium transition-opacity"
          >
            <Play className="w-3.5 h-3.5" />
            {t.header.start}
          </button>
        ) : (
          <>
            {/* Graceful Stop */}
            <button
              onClick={onStop}
              disabled={server.status === "stopping"}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium transition-colors disabled:opacity-50"
              title="Graceful Stop"
            >
              <Square className="w-3.5 h-3.5" />
              {server.status === "stopping" ? t.header.stopping : t.header.stop}
            </button>

            {/* Force Stop / Kill */}
            <button
              onClick={onForceStop}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--danger)] hover:bg-rose-700 text-white text-xs font-medium transition-colors"
              title="Force terminate process"
            >
              <Power className="w-3.5 h-3.5" />
              {t.header.forceStop}
            </button>

            {server.status === "running" && (
              <button
                onClick={onRestart}
                className="p-2 border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-md transition-colors"
                title={t.header.restart}
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            )}
          </>
        )}

        <button
          onClick={() => setShowConfirmDelete(true)}
          className="p-2 border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--danger)] hover:border-[var(--danger)]/50 rounded-md transition-colors ml-1"
          title={t.header.deleteServer}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {showConfirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-96 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--danger)]">
              <Trash2 className="w-4 h-4" />
              Delete Server Instance
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Are you sure you want to delete <span className="text-[var(--text-primary)] font-semibold font-mono">{server.name}</span>? This permanently removes the server directory, worlds, player data, and configurations.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
              <button
                onClick={() => setShowConfirmDelete(false)}
                className="px-3 py-1.5 rounded-md border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowConfirmDelete(false);
                  onDelete();
                }}
                className="px-3 py-1.5 rounded-md bg-[var(--danger)] hover:opacity-90 text-white text-xs font-medium transition-opacity"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
