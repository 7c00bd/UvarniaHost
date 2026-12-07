import React, { useState } from "react";
import { ThemeProvider } from "./context/ThemeContext";
import { LanguageProvider, useLanguage } from "./context/LanguageContext";
import { AnimationProvider } from "./context/AnimationContext";
import { ServerProvider, useServers } from "./context/ServerContext";
import { SettingsProvider } from "./context/SettingsContext";
import { Sidebar } from "./components/layout/Sidebar";
import { ServerHeader } from "./components/layout/ServerHeader";
import { ConsoleTab } from "./components/dashboard/ConsoleTab";
import { PropertiesTab } from "./components/dashboard/PropertiesTab";
import { FileExplorerTab } from "./components/dashboard/FileExplorerTab";
import { PluginsTab } from "./components/dashboard/PluginsTab";
import { PlayersTab } from "./components/dashboard/PlayersTab";
import { WorldsTab } from "./components/dashboard/WorldsTab";
import { NetworkTab } from "./components/dashboard/NetworkTab";
import { CreateServerModal } from "./components/modals/CreateServerModal";
import { SettingsModal } from "./components/modals/SettingsModal";
import { RuntimesModal } from "./components/modals/RuntimesModal";
import { Terminal, Sliders, FolderTree, Puzzle, Users, Globe, ServerOff, Map } from "lucide-react";

type ActiveTab = "console" | "properties" | "worlds" | "files" | "plugins" | "players" | "network";

const MainContent: React.FC = () => {
  const {
    servers,
    activeServer,
    activeServerId,
    logs,
    setActiveServerId,
    addServer,
    renameServer,
    deleteServer,
    startServer,
    stopServer,
    forceStopServer,
    sendServerCommand,
    clearLogs,
  } = useServers();

  const { t } = useLanguage();

  const [activeTab, setActiveTab] = useState<ActiveTab>("console");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isRuntimesOpen, setIsRuntimesOpen] = useState(false);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--bg-base)]">
      <Sidebar
        servers={servers}
        activeServerId={activeServerId}
        onSelectServer={setActiveServerId}
        onOpenCreateModal={() => setIsCreateModalOpen(true)}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenRuntimes={() => setIsRuntimesOpen(true)}
        onRenameServer={renameServer}
        onDeleteServer={deleteServer}
      />

      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        {activeServer ? (
          <>
            <ServerHeader
              server={activeServer}
              onStart={() => startServer(activeServer.id)}
              onStop={() => stopServer(activeServer.id)}
              onForceStop={() => forceStopServer(activeServer.id)}
              onRestart={async () => {
                await stopServer(activeServer.id);
                setTimeout(() => startServer(activeServer.id), 1500);
              }}
              onDelete={() => deleteServer(activeServer.id)}
              onRename={(newName) => renameServer(activeServer.id, newName)}
            />

            {/* Navigation Tabs */}
            <div className="border-b border-[var(--border-color)] bg-[var(--bg-surface)] px-4 flex gap-4 overflow-x-auto shrink-0 whitespace-nowrap">
              <button
                onClick={() => setActiveTab("console")}
                className={`flex items-center gap-2 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                  activeTab === "console"
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                {t.nav.console}
              </button>
              <button
                onClick={() => setActiveTab("properties")}
                className={`flex items-center gap-2 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                  activeTab === "properties"
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                {t.nav.properties}
              </button>
              <button
                onClick={() => setActiveTab("worlds")}
                className={`flex items-center gap-2 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                  activeTab === "worlds"
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Map className="w-3.5 h-3.5" />
                {t.nav.worlds}
              </button>
              <button
                onClick={() => setActiveTab("files")}
                className={`flex items-center gap-2 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                  activeTab === "files"
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <FolderTree className="w-3.5 h-3.5" />
                {t.nav.files}
              </button>
              <button
                onClick={() => setActiveTab("plugins")}
                className={`flex items-center gap-2 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                  activeTab === "plugins"
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Puzzle className="w-3.5 h-3.5" />
                {t.nav.plugins}
              </button>
              <button
                onClick={() => setActiveTab("players")}
                className={`flex items-center gap-2 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                  activeTab === "players"
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                {t.nav.players}
              </button>
              <button
                onClick={() => setActiveTab("network")}
                className={`flex items-center gap-2 py-2.5 text-xs font-medium border-b-2 transition-colors ${
                  activeTab === "network"
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                {t.nav.network}
              </button>
            </div>

            {/* Tab Views */}
            <div key={activeTab} className="flex-1 overflow-hidden panel-enter">
              {activeTab === "console" && (
                <ConsoleTab
                  logs={logs[activeServer.id] || []}
                  onSendCommand={(cmd) => sendServerCommand(activeServer.id, cmd)}
                  onClearLogs={() => clearLogs(activeServer.id)}
                />
              )}
              {activeTab === "properties" && (
                <PropertiesTab server={activeServer} />
              )}
              {activeTab === "worlds" && (
                <WorldsTab
                  serverId={activeServer.id}
                  serverDirectory={activeServer.directory}
                  isServerRunning={activeServer.status !== "stopped"}
                />
              )}
              {activeTab === "files" && (
                <FileExplorerTab serverDirectory={activeServer.directory} />
              )}
              {activeTab === "plugins" && (
                <PluginsTab serverDirectory={activeServer.directory} serverType={activeServer.type} />
              )}
              {activeTab === "players" && (
                <PlayersTab
                  serverId={activeServer.id}
                  serverDirectory={activeServer.directory}
                  isServerRunning={activeServer.status === "running"}
                />
              )}
              {activeTab === "network" && <NetworkTab serverPort={activeServer.port} />}
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <ServerOff className="w-10 h-10 text-[var(--text-secondary)] opacity-40" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">No Server Selected</h2>
            <p className="text-xs text-[var(--text-secondary)] max-w-sm">
              Select an existing server from the left sidebar or create a new local Minecraft instance.
            </p>
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="mt-2 px-3 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors"
            >
              Create First Server
            </button>
          </div>
        )}
      </main>

      <CreateServerModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onServerCreated={addServer}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

      <RuntimesModal
        isOpen={isRuntimesOpen}
        onClose={() => setIsRuntimesOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <LanguageProvider>
      <ThemeProvider>
        <AnimationProvider>
          <SettingsProvider>
            <ServerProvider>
              <MainContent />
            </ServerProvider>
          </SettingsProvider>
        </AnimationProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}
