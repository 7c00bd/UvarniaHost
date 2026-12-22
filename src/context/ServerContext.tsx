/*  */import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { ServerInstance, LogEntry, ServerStatus, ServerLiveMetrics } from "../types/server";

interface StoredProfile {
  id: string;
  name: string;
  version: string;
  server_type: string;
  port: number;
  min_ram_mb: number;
  max_ram_mb: number;
  directory: string;
  java_path: string;
  cpu_cores?: number;
  custom_jvm_args?: string;
  auto_stop_minutes?: number;
}

interface ServerContextType {
  initialized: boolean;
  servers: ServerInstance[];
  activeServer: ServerInstance | null;
  activeServerId: string | null;
  logs: Record<string, LogEntry[]>;
  setActiveServerId: (id: string) => void;
  addServer: (server: ServerInstance) => void;
  renameServer: (id: string, newName: string) => Promise<void>;
  updateServerConfig: (id: string, updates: Partial<ServerInstance>) => Promise<void>;
  deleteServer: (id: string) => Promise<void>;
  startServer: (id: string) => Promise<void>;
  stopServer: (id: string) => Promise<void>;
  restartServer: (id: string) => Promise<void>;
  forceStopServer: (id: string) => Promise<void>;
  reinstallServer: (id: string) => Promise<void>;
  sendServerCommand: (id: string, command: string) => Promise<void>;
  clearLogs: (id: string) => void;
}

const ServerContext = createContext<ServerContextType | undefined>(undefined);

export const ServerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [initialized, setInitialized] = useState(false);
  const [servers, setServers] = useState<ServerInstance[]>([]);
  const serversRef = useRef(servers);
  serversRef.current = servers;
  const restartRequests = useRef(new Map<string, symbol>());
  const [activeServerId, setActiveServerId] = useState<string | null>(null);
  const [logs, setLogs] = useState<Record<string, LogEntry[]>>({});

  // Auto-stop empty tracking (seconds empty)
  const emptyTimers = useRef<Record<string, number>>({});

  useEffect(() => {
    // 1. Load persisted servers from disk
    invoke<StoredProfile[]>("load_server_profiles")
      .then((profiles) => {
        const loaded: ServerInstance[] = profiles.map((p) => ({
          id: p.id,
          name: p.name,
          version: p.version,
          type: p.server_type as any,
          status: "stopped",
          port: p.port,
          minRamMb: p.min_ram_mb,
          maxRamMb: p.max_ram_mb,
          directory: p.directory,
          javaPath: p.java_path,
          cpuCores: p.cpu_cores,
          customJvmArgs: p.custom_jvm_args,
          autoStopMinutes: p.auto_stop_minutes,
        }));
        setServers(loaded);
        if (loaded.length > 0) setActiveServerId(loaded[0].id);
      })
      .catch(console.error)
      .finally(() => setInitialized(true));

    // 2. Listen to real-time log streaming over Tauri IPC
    const unlistenLogs = listen<LogEntry>("server-log", (event) => {
      const log = event.payload;
      setLogs((prev) => ({
        ...prev,
        [log.server_id]: [...(prev[log.server_id] || []).slice(-1000), log],
      }));

      if (log.message.includes("Done (") || log.message.includes("Server started.")) {
        setServers((prev) => prev.map((server) =>
          server.id === log.server_id && server.status === "starting"
            ? { ...server, status: "running" }
            : server,
        ));
      }
    });

    // 3. Listen to server state transitions from backend
    const unlistenStatus = listen<[string, ServerStatus]>("server-status-changed", (event) => {
      const [id, newStatus] = event.payload;
      if (restartRequests.current.has(id)) {
        if (newStatus === "stopped" || newStatus === "crashed") return;
        if (newStatus === "starting") restartRequests.current.delete(id);
      }
      setServers((prev) =>
        prev.map((s) => s.id !== id || (newStatus === "running" && s.status !== "starting")
          ? s
          : { ...s, status: newStatus })
      );
    });

    return () => {
      unlistenLogs.then((f) => f());
      unlistenStatus.then((f) => f());
    };
  }, []);

  // Some server distributions change the boot log; check the Minecraft status protocol too.
  useEffect(() => {
    const starting = servers.filter((server) => server.status === "starting");
    if (starting.length === 0) return;
    let active = true;
    let inFlight = false;
    const probe = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        await Promise.all(starting.map(async (server) => {
          try {
            const metrics = await invoke<ServerLiveMetrics>("query_server_metrics", {
              serverId: server.id,
              port: server.port,
              requireManagedProcess: true,
            });
            if (active && metrics.is_online) {
              setServers((current) => current.map((entry) =>
                entry === server ? { ...entry, status: "running" } : entry,
              ));
            }
          } catch {
            // The process may still be starting or the server may have exited.
          }
        }));
      } finally {
        inFlight = false;
      }
    };
    void probe();
    const timer = window.setInterval(probe, 3000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [servers]);

  // Periodic Auto-Stop Checker: if server is running, has autoStopMinutes set > 0, and has 0 players
  useEffect(() => {
    const interval = setInterval(async () => {
      for (const s of servers) {
        if (s.status === "running" && s.autoStopMinutes && s.autoStopMinutes > 0) {
          try {
            const metrics = await invoke<ServerLiveMetrics>("query_server_metrics", {
              serverId: s.id,
              pid: null,
              port: s.port,
            });

            if (metrics.is_online) {
              if (metrics.online_players === 0) {
                emptyTimers.current[s.id] = (emptyTimers.current[s.id] || 0) + 15;
                const thresholdSec = s.autoStopMinutes * 60;
                if (emptyTimers.current[s.id] >= thresholdSec) {
                  console.log(`Auto-stopping server ${s.name} after ${s.autoStopMinutes} min without players.`);
                  stopServer(s.id);
                  emptyTimers.current[s.id] = 0;
                }
              } else {
                emptyTimers.current[s.id] = 0;
              }
            }
          } catch {
            // Metrics ping silent
          }
        } else {
          emptyTimers.current[s.id] = 0;
        }
      }
    }, 15000);

    return () => clearInterval(interval);
  }, [servers]);

  const addServer = (server: ServerInstance) => {
    setServers((prev) => [...prev, server]);
    setActiveServerId(server.id);
  };

  const renameServer = async (id: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    try {
      await invoke("rename_server_profile", { serverId: id, newName: trimmed });
      setServers((prev) =>
        prev.map((s) => (s.id === id ? { ...s, name: trimmed } : s))
      );
    } catch (err) {
      console.error("Failed to rename server", err);
    }
  };

  const updateServerConfig = async (id: string, updates: Partial<ServerInstance>) => {
    const current = servers.find((s) => s.id === id);
    if (!current) return;

    const updated: ServerInstance = { ...current, ...updates };
    setServers((prev) => prev.map((s) => (s.id === id ? updated : s)));

    try {
      const stored: StoredProfile = {
        id: updated.id,
        name: updated.name,
        version: updated.version,
        server_type: updated.type,
        port: updated.port,
        min_ram_mb: updated.minRamMb,
        max_ram_mb: updated.maxRamMb,
        directory: updated.directory,
        java_path: updated.javaPath,
        cpu_cores: updated.cpuCores,
        custom_jvm_args: updated.customJvmArgs,
        auto_stop_minutes: updated.autoStopMinutes,
      };
      await invoke("save_server_profile", { profile: stored });
    } catch (err) {
      console.error("Failed to save updated server config", err);
    }
  };

  const deleteServer = async (id: string) => {
    restartRequests.current.delete(id);
    try {
      await invoke("delete_server_profile", { serverId: id });
      setServers((prev) => {
        const next = prev.filter((s) => s.id !== id);
        if (activeServerId === id) {
          setActiveServerId(next.length > 0 ? next[0].id : null);
        }
        return next;
      });
    } catch (err) {
      console.error("Failed to delete server", err);
    }
  };

  const reinstallServer = async (id: string) => {
    try {
      await invoke("reinstall_server", { serverId: id });
    } catch (err) {
      console.error("Failed to reinstall server", err);
      throw err;
    }
  };

  const startServer = async (id: string, restartToken?: symbol) => {
    if (restartRequests.current.get(id) !== restartToken) return;
    const target = serversRef.current.find((s) => s.id === id);
    if (!target) return;

    // Set status to STARTING (orange indicator)
    setServers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: "starting" } : s))
    );

    try {
      await invoke("start_server", {
        serverId: target.id,
        javaPath: target.javaPath,
        serverDir: target.directory,
        serverJar: "server.jar",
        minRamMb: target.minRamMb,
        maxRamMb: target.maxRamMb,
        cpuCores: target.cpuCores || null,
        customJvmArgs: target.customJvmArgs || null,
      });

      // Keep status as "starting" until the server completes booting (emitted via server-status-changed or log Done)
    } catch (err) {
      console.error("Start failed", err);
      setServers((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status: "stopped" } : s))
      );
    }
  };

  const stopServer = async (id: string) => {
    restartRequests.current.delete(id);
    setServers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: "stopping" } : s))
    );
    try {
      await invoke("stop_server", { serverId: id });
    } catch (err) {
      console.error("Stop failed", err);
    }
  };

  const restartServer = async (id: string) => {
    if (restartRequests.current.has(id) || serversRef.current.find(server => server.id === id)?.status !== "running") return;
    const request = Symbol(id);
    restartRequests.current.set(id, request);
    setServers(previous => previous.map(server =>
      server.id === id ? { ...server, status: "stopping" } : server
    ));
    try {
      await invoke("stop_server_and_wait", { serverId: id });
      if (restartRequests.current.get(id) === request) {
        await startServer(id, request);
      }
    } catch (error) {
      if (restartRequests.current.get(id) === request) {
        console.error("Restart failed", error);
        const entry: LogEntry = { server_id: id, level: "ERROR", message: String(error), timestamp: Date.now() };
        setLogs(previous => ({ ...previous, [id]: [...(previous[id] || []).slice(-1000), entry] }));
      }
    } finally {
      if (restartRequests.current.get(id) === request) restartRequests.current.delete(id);
    }
  };

  const forceStopServer = async (id: string) => {
    restartRequests.current.delete(id);
    setServers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: "stopping" } : s))
    );
    try {
      await invoke("kill_server", { serverId: id });
    } catch (err) {
      console.error("Force stop failed", err);
    } finally {
      setServers((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status: "stopped" } : s))
      );
    }
  };

  const sendServerCommand = async (id: string, command: string) => {
    await invoke("send_server_command", { serverId: id, command });
  };

  const clearLogs = (id: string) => {
    setLogs((prev) => ({ ...prev, [id]: [] }));
  };

  const activeServer = servers.find((s) => s.id === activeServerId) || null;

  return (
    <ServerContext.Provider
      value={{
        initialized,
        servers,
        activeServer,
        activeServerId,
        logs,
        setActiveServerId,
        addServer,
        renameServer,
        updateServerConfig,
        deleteServer,
        startServer,
        stopServer,
        restartServer,
        forceStopServer,
        reinstallServer,
        sendServerCommand,
        clearLogs,
      }}
    >
      {children}
    </ServerContext.Provider>
  );
};

export const useServers = () => {
  const context = useContext(ServerContext);
  if (!context) throw new Error("useServers must be used within ServerProvider");
  return context;
};
