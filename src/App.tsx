import React, { useState } from "react";
import { ThemeProvider } from "./context/ThemeContext";
import { LanguageProvider, useLanguage } from "./context/LanguageContext";
import { AnimationProvider } from "./context/AnimationContext";
import { ServerProvider, useServers } from "./context/ServerContext";
import { SettingsProvider } from "./context/SettingsContext";
import { AppUpdates } from "./components/layout/AppUpdates";
import { WindowFrame } from "./components/layout/WindowFrame";
import { StartupCover } from "./components/layout/StartupCover";
import brand from "./assets/brand.svg";
import { Overview } from "./components/dashboard/Overview";
import type { ServerInstance } from "./types/server";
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
import { Terminal, Sliders, FolderTree, Puzzle, Users, Globe, Map, ChartNoAxesColumn, Database, Wrench, Settings, Box, ChevronLeft, HardDrive, Bot } from "lucide-react";

type ActiveTab = "console" | "properties" | "worlds" | "files" | "plugins" | "players" | "network";

const MainContent: React.FC = () => {
  const {
    activeServer,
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

  const [page, setPage] = useState<"overview" | "servers" | "server" | "maintenance" | "ai">("overview");
  const [settingsSection, setSettingsSection] = useState<"system" | "uninstall">("system");
  const [activeTab, setActiveTab] = useState<ActiveTab>("console");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isRuntimesOpen, setIsRuntimesOpen] = useState(false);

  const openServer = (server: ServerInstance, tab: ActiveTab = "console") => {
    setActiveServerId(server.id);
    setActiveTab(tab);
    setPage("server");
  };

  const openSettings = (section: "system" | "uninstall") => {
    setSettingsSection(section);
    setIsSettingsOpen(true);
  };

  return (
    <div className="obs-shell">
      <aside className="obs-sidebar">
        <div className="obs-brand"><img src={brand} alt="" draggable={false} /><span>UvarniaHost</span></div>
        <nav className="obs-nav">
          <button type="button" aria-current={page === "overview" ? "page" : undefined} onClick={() => setPage("overview")}><ChartNoAxesColumn size={22} />{t.overview.title}</button>
          <button type="button" aria-current={page === "servers" || page === "server" ? "page" : undefined} onClick={() => setPage("servers")}><Database size={22} />{t.overview.servers}</button>
          <button type="button" aria-current={page === "maintenance" ? "page" : undefined} onClick={() => setPage("maintenance")}><Wrench size={22} />{t.overview.maintenance}</button>
          <button type="button" aria-current={page === "ai" ? "page" : undefined} onClick={() => setPage("ai")}><Bot size={22} />{t.overview.aiAgent}</button>
          <button type="button" onClick={() => openSettings("system")}><Settings size={22} />{t.nav.settings}</button>
        </nav>
        <AppUpdates />
      </aside>

      <main className="obs-main">
        {page === "ai" ? (
          <div className="obs-content">
            <header className="obs-heading"><h1>{t.overview.aiAgent}</h1></header>
            <section className="ai-agent-placeholder obs-panel">
              <Bot size={42} />
              <h2>{t.overview.comingSoon}</h2>
            </section>
          </div>
        ) : page === "maintenance" ? (
          <div className="obs-content">
            <header className="obs-heading"><h1>{t.overview.maintenance}</h1></header>
            <div className="obs-maintenance">
              <button type="button" className="obs-panel" onClick={() => openSettings("uninstall")}><HardDrive size={25} />{t.settings.maintenance}</button>
              <button type="button" className="obs-panel" onClick={() => setIsRuntimesOpen(true)}><Box size={25} />{t.nav.runtimes}</button>
            </div>
          </div>
        ) : page === "server" && activeServer ? (
          <>
            <div className="obs-detail-top"><button type="button" className="obs-button" onClick={() => setPage("servers")}><ChevronLeft size={17} />{t.overview.servers}</button></div>
            <ServerHeader
              server={activeServer}
              onStart={() => startServer(activeServer.id)}
              onStop={() => stopServer(activeServer.id)}
              onForceStop={() => forceStopServer(activeServer.id)}
              onRestart={async () => {
                await stopServer(activeServer.id);
                setTimeout(() => startServer(activeServer.id), 1500);
              }}
              onDelete={async () => {
                await deleteServer(activeServer.id);
                setPage("servers");
              }}
              onRename={(newName) => renameServer(activeServer.id, newName)}
            />

            <div className="server-detail-workspace">
            {/* Navigation Tabs */}
            <div className="server-detail-nav">
              <button
                onClick={() => setActiveTab("console")}
                aria-current={activeTab === "console" ? "page" : undefined} className="server-detail-tab"
              >
                <Terminal className="w-3.5 h-3.5" />
                {t.nav.console}
              </button>
              <button
                onClick={() => setActiveTab("properties")}
                aria-current={activeTab === "properties" ? "page" : undefined} className="server-detail-tab"
              >
                <Sliders className="w-3.5 h-3.5" />
                {t.nav.properties}
              </button>
              <button
                onClick={() => setActiveTab("worlds")}
                aria-current={activeTab === "worlds" ? "page" : undefined} className="server-detail-tab"
              >
                <Map className="w-3.5 h-3.5" />
                {t.nav.worlds}
              </button>
              <button
                onClick={() => setActiveTab("files")}
                aria-current={activeTab === "files" ? "page" : undefined} className="server-detail-tab"
              >
                <FolderTree className="w-3.5 h-3.5" />
                {t.nav.files}
              </button>
              <button
                onClick={() => setActiveTab("plugins")}
                aria-current={activeTab === "plugins" ? "page" : undefined} className="server-detail-tab"
              >
                <Puzzle className="w-3.5 h-3.5" />
                {t.nav.plugins}
              </button>
              <button
                onClick={() => setActiveTab("players")}
                aria-current={activeTab === "players" ? "page" : undefined} className="server-detail-tab"
              >
                <Users className="w-3.5 h-3.5" />
                {t.nav.players}
              </button>
              <button
                onClick={() => setActiveTab("network")}
                aria-current={activeTab === "network" ? "page" : undefined} className="server-detail-tab"
              >
                <Globe className="w-3.5 h-3.5" />
                {t.nav.network}
              </button>
            </div>

            {/* Tab Views */}
            <div key={activeTab} className="server-detail-content panel-enter">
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
                <PluginsTab serverDirectory={activeServer.directory} serverType={activeServer.type} serverVersion={activeServer.version} />
              )}
              {activeTab === "players" && (
                <PlayersTab
                  serverId={activeServer.id}
                  serverDirectory={activeServer.directory}
                  isServerRunning={activeServer.status === "running"}
                />
              )}
              {activeTab === "network" && <NetworkTab key={activeServer.id + ":" + activeServer.port} serverId={activeServer.id} serverPort={activeServer.port} />}
            </div>
            </div>
          </>
        ) : (
          <Overview key={page} overview={page === "overview"}
            onCreate={() => setIsCreateModalOpen(true)}
            onOpen={openServer}
            onFiles={(server) => openServer(server, "files")}
          />
        )}
      </main>

      <CreateServerModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onServerCreated={(server) => {
          addServer(server);
          setActiveTab("console");
          setPage("server");
        }}
      />

      <SettingsModal
        key={settingsSection}
        initialCategory={settingsSection}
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
              <WindowFrame><StartupCover><MainContent /></StartupCover></WindowFrame>
            </ServerProvider>
          </SettingsProvider>
        </AnimationProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}
