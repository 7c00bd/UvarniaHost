import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Play,
  Square,
  Power,
  MoreHorizontal,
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
  const actions = React.useRef<HTMLDetailsElement>(null);
  const [slowStop, setSlowStop] = useState(false);

  useEffect(() => {
    if (actions.current) actions.current.open = false;
    setSlowStop(false);
    if (server.status !== "stopping") return;
    const timer = window.setTimeout(() => setSlowStop(true), 10000);
    return () => window.clearTimeout(timer);
  }, [server.id, server.status]);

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
                title={t.common.save}
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleCancelRename}
                className="p-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                title={t.common.cancel}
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
                title={t.header.renameServer}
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
              title={t.header.stop}
            >
              <Square className="w-3.5 h-3.5" />
              {server.status === "stopping" ? t.header.stopping : t.header.stop}
            </button>

            {server.status === "stopping" && slowStop && (
            <button
              onClick={onForceStop}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--danger)] hover:bg-rose-700 text-white text-xs font-medium transition-colors"
              title={t.header.forceStop}
            >
              <Power className="w-3.5 h-3.5" />
              {t.header.forceStop}
            </button>

            )}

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

        <details ref={actions} className="relative"
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.currentTarget.open = false;
              event.currentTarget.querySelector("summary")?.focus();
            }
          }}>
          <summary title={t.header.moreActions} aria-label={t.header.moreActions}
            className="list-none cursor-pointer rounded-md border border-[var(--border-color)] p-2 hover:bg-[var(--bg-subtle)]">
            <MoreHorizontal className="w-4 h-4" />
          </summary>
          <div className="absolute end-0 top-full z-40 mt-1 min-w-max rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] p-1 shadow-lg">
            {server.status !== "stopped" && (
              <button onClick={() => { if (actions.current) actions.current.open = false; onForceStop(); }}
                className="flex w-full items-center gap-2 rounded px-3 py-2 text-xs hover:bg-[var(--bg-subtle)]">
                <Power className="h-4 w-4" /> {t.header.forceStop}
              </button>
            )}
            <button onClick={() => { if (actions.current) actions.current.open = false; setShowConfirmDelete(true); }}
              className="flex w-full items-center gap-2 rounded px-3 py-2 text-xs text-[var(--danger)] hover:bg-[var(--bg-subtle)]">
              <Trash2 className="h-4 w-4" /> {t.header.deleteServer}
            </button>
          </div>
        </details>
      </div>

      {showConfirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-96 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--danger)]">
              <Trash2 className="w-4 h-4" />
              {t.header.deleteServer}
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              <span className="text-[var(--text-primary)] font-semibold font-mono">{server.name}</span> — {t.header.deleteWarning}
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
              <button
                onClick={() => setShowConfirmDelete(false)}
                className="px-3 py-1.5 rounded-md border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] text-xs transition-colors"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={() => {
                  setShowConfirmDelete(false);
                  onDelete();
                }}
                className="px-3 py-1.5 rounded-md bg-[var(--danger)] hover:opacity-90 text-white text-xs font-medium transition-opacity"
              >
                {t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
