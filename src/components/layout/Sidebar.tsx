import React, { useState } from "react";
import { Server, Plus, HardDrive, Settings, Terminal, Trash2, Edit2, Check, X } from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import { useLanguage } from "../../context/LanguageContext";
import { ServerInstance } from "../../types/server";

interface SidebarProps {
  servers: ServerInstance[];
  activeServerId: string | null;
  onSelectServer: (id: string) => void;
  onOpenCreateModal: () => void;
  onOpenSettings: () => void;
  onOpenRuntimes: () => void;
  onRenameServer?: (id: string, newName: string) => void;
  onDeleteServer?: (id: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  servers,
  activeServerId,
  onSelectServer,
  onOpenCreateModal,
  onOpenSettings,
  onOpenRuntimes,
  onRenameServer,
  onDeleteServer,
}) => {
  const { currentThemeMeta } = useTheme();
  const { t, language } = useLanguage();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState<string>("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const startRename = (server: ServerInstance, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(server.id);
    setEditName(server.name);
  };

  const confirmRename = (id: string, e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    if (editName.trim() && onRenameServer) {
      onRenameServer(id, editName.trim());
    }
    setEditingId(null);
  };

  const cancelRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(null);
  };

  const triggerDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDeleteConfirmId(id);
  };

  const confirmDelete = (id: string) => {
    if (onDeleteServer) onDeleteServer(id);
    setDeleteConfirmId(null);
  };

  return (
    <aside className="w-64 border-r border-[var(--border-color)] bg-[var(--bg-surface)] flex flex-col h-screen select-none">
      {/* Brand Header */}
      <div className="h-14 border-b border-[var(--border-color)] flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <Terminal className="w-5 h-5 text-[var(--accent)]" />
          <span className="font-semibold text-sm tracking-wide text-[var(--text-primary)]">UvarniaHost</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onOpenSettings}
            title={`${currentThemeMeta.name} · ${language.toUpperCase()}`}
            className="flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] text-[10px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <span
              className="w-2.5 h-2.5 rounded-full inline-block shrink-0 shadow-sm"
              style={{ backgroundColor: currentThemeMeta.color }}
            />
            <span className="uppercase font-semibold">{language}</span>
          </button>
        </div>
      </div>

      {/* Server Creation Trigger */}
      <div className="p-3">
        <button
          onClick={onOpenCreateModal}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          {t.nav.createServer}
        </button>
      </div>

      {/* Server Navigation List */}
      <div className="flex-1 overflow-y-auto px-2 space-y-1">
        <div className="px-2 py-1.5 text-[10px] font-semibold tracking-wider uppercase text-[var(--text-secondary)]">
          {t.sidebar.servers} ({servers.length})
        </div>
        {servers.map((server) => {
          const isActive = server.id === activeServerId;
          const isEditing = editingId === server.id;

          return (
            <div
              key={server.id}
              onClick={() => onSelectServer(server.id)}
              className={`group relative w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium cursor-pointer interactive-card ${
                isActive
                  ? "bg-[var(--bg-subtle)] text-[var(--text-primary)] border-l-2 border-[var(--accent)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              }`}
            >
              <div className="flex items-center gap-2.5 truncate flex-1 min-w-0 mr-2">
                <Server className="w-4 h-4 shrink-0 text-[var(--accent)]" />
                {isEditing ? (
                  <div className="flex items-center gap-1 w-full" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") confirmRename(server.id, e);
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      autoFocus
                      className="w-full text-xs px-1.5 py-0.5 bg-[var(--bg-base)] border border-[var(--accent)] rounded text-[var(--text-primary)] outline-none font-sans"
                    />
                    <button
                      onClick={(e) => confirmRename(server.id, e)}
                      className="p-1 hover:bg-[var(--bg-base)] text-[var(--success)] rounded"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                    <button
                      onClick={cancelRename}
                      className="p-1 hover:bg-[var(--bg-base)] text-[var(--text-secondary)] rounded"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="truncate flex-1">
                    <div className="truncate font-medium">{server.name}</div>
                    <div className="text-[10px] text-[var(--text-secondary)]">
                      {server.type.toUpperCase()} · {server.version}
                    </div>
                  </div>
                )}
              </div>

              {/* Status dot or Quick Action buttons on hover */}
              {!isEditing && (
                <div className="flex items-center gap-1 shrink-0">
                  <div className="hidden group-hover:flex items-center gap-0.5">
                    {onRenameServer && (
                      <button
                        onClick={(e) => startRename(server, e)}
                        className="p-1 hover:bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded transition-colors"
                        title="Rename Server"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                    )}
                    {onDeleteServer && (
                      <button
                        onClick={(e) => triggerDelete(server.id, e)}
                        className="p-1 hover:bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--danger)] rounded transition-colors"
                        title="Delete Server"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 group-hover:hidden ${
                      server.status === "running"
                        ? "bg-emerald-500 status-pulse-anim"
                        : server.status === "starting" || server.status === "stopping"
                        ? "bg-amber-500 animate-pulse"
                        : "bg-zinc-600"
                    }`}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-80 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--danger)]">
              <Trash2 className="w-4 h-4" />
              Delete Server
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Permanently delete this Minecraft server instance? All worlds and data will be erased.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-color)]">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-3 py-1.5 rounded-md border border-[var(--border-color)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => confirmDelete(deleteConfirmId)}
                className="px-3 py-1.5 rounded-md bg-[var(--danger)] hover:opacity-90 text-white text-xs font-medium transition-opacity"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Controls */}
      <div className="p-3 border-t border-[var(--border-color)] space-y-1">
        <button
          onClick={onOpenRuntimes}
          className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] rounded-md transition-colors"
        >
          <HardDrive className="w-4 h-4" />
          {t.nav.runtimes}
        </button>
        <button
          onClick={onOpenSettings}
          className="w-full flex items-center gap-2.5 px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] rounded-md transition-colors"
        >
          <Settings className="w-4 h-4" />
          {t.nav.settings}
        </button>
      </div>
    </aside>
  );
};
