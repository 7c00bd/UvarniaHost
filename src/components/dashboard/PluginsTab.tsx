import React, { useState, useEffect } from "react";
import { open } from "@tauri-apps/plugin-shell";
import { useLanguage } from "../../context/LanguageContext";
import { invoke } from "@tauri-apps/api/core";
import { Puzzle, Search, Download, Trash2, ToggleLeft, ToggleRight, Check, Loader2 } from "lucide-react";

interface ModrinthHit {
  project_id: string;
  title: string;
  description: string;
  categories: string[];
  downloads: number;
  icon_url: string | null;
}

interface InstalledAddon {
  name: string;
  filename: string;
  size_bytes: number;
  is_enabled: boolean;
}

interface PluginsTabProps {
  serverDirectory: string;
  serverType: string;
  serverVersion: string;
}

export const PluginsTab: React.FC<PluginsTabProps> = ({ serverDirectory, serverType, serverVersion }) => {
  const { language } = useLanguage();
  const fr = language === "fr";
  const [gallery, setGallery] = useState<"modrinth" | "curseforge">("modrinth");
  const [curseKey, setCurseKey] = useState("");
  const [curseResults, setCurseResults] = useState<{id: number; title: string; description: string; website_url: string}[]>([]);
  const [curseQuery, setCurseQuery] = useState("");
  const [galleryError, setGalleryError] = useState("");
  const [galleryBusy, setGalleryBusy] = useState(false);
  const hybrid = serverType === "mohist" || serverType === "custom";
  const [hybridPlugins, setHybridPlugins] = useState(serverType === "custom");
  const isPluginMode = hybrid ? hybridPlugins : serverType === "paper" || serverType === "vanilla";
  const [activeSubTab, setActiveSubTab] = useState<"catalog" | "installed">("catalog");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<ModrinthHit[]>([]);
  const [installedAddons, setInstalledAddons] = useState<InstalledAddon[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingInstalled, setIsLoadingInstalled] = useState(false);
  const [installingId, setInstallingId] = useState<string | null>(null);

  const fetchInstalled = async () => {
    setIsLoadingInstalled(true);
    try {
      const data = await invoke<InstalledAddon[]>("list_installed_addons", {
        serverDir: serverDirectory,
        isPlugin: isPluginMode,
      });
      setInstalledAddons(data);
    } catch (err) {
      console.error("Failed to list installed addons", err);
    } finally {
      setIsLoadingInstalled(false);
    }
  };

  useEffect(() => {
    fetchInstalled();
    handleSearch("essentials");
  }, [serverDirectory, serverType, isPluginMode]);

  const handleSearch = async (query: string) => {
    setIsSearching(true);
    try {
      const results = await invoke<ModrinthHit[]>("search_modrinth", {
        query: query.trim() || "popular",
        projectType: isPluginMode ? "plugin" : "mod",
      });
      setSearchResults(results);
    } catch (err) {
      console.error("Failed to query Modrinth", err);
    } finally {
      setIsSearching(false);
    }
  };

  const handleInstall = async (hit: ModrinthHit) => {
    setInstallingId(hit.project_id);
    try {
      await invoke("install_modrinth_addon", {
        serverDir: serverDirectory,
        projectId: hit.project_id,
        isPlugin: isPluginMode,
      });
      await fetchInstalled();
    } catch (err) {
      console.error("Failed to install addon", err);
    } finally {
      setInstallingId(null);
    }
  };

  const handleToggle = async (addon: InstalledAddon) => {
    try {
      await invoke("toggle_addon", {
        serverDir: serverDirectory,
        isPlugin: isPluginMode,
        filename: addon.filename,
      });
      await fetchInstalled();
    } catch (err) {
      console.error("Failed to toggle addon", err);
    }
  };

  const handleDelete = async (filename: string) => {
    try {
      await invoke("delete_addon", {
        serverDir: serverDirectory,
        isPlugin: isPluginMode,
        filename,
      });
      await fetchInstalled();
    } catch (err) {
      console.error("Failed to delete addon", err);
    }
  };

  const importJar = async () => {
    setGalleryError("");
    try {
      const source = await invoke<string | null>("pick_file_dialog", { title: "Minecraft JAR", filter: "Minecraft JAR (*.jar)|*.jar" });
      if (!source) return;
      await invoke("import_addon_file", { serverDir: serverDirectory, source, isPlugin: isPluginMode });
      await fetchInstalled();
      setActiveSubTab("installed");
    } catch (error) { setGalleryError(String(error)); }
  };

  const searchCurseForge = async () => {
    setGalleryBusy(true);
    setGalleryError("");
    try {
      setCurseResults(await invoke("search_curseforge", { query: curseQuery, apiKey: curseKey, isPlugin: isPluginMode }));
    } catch (error) { setGalleryError(String(error)); }
    finally { setGalleryBusy(false); }
  };

  const installCurseForge = async (projectId: number) => {
    setGalleryBusy(true);
    setGalleryError("");
    try {
      await invoke("install_curseforge_addon", { serverDir: serverDirectory, projectId, apiKey: curseKey, isPlugin: isPluginMode, gameVersion: serverVersion, serverType });
      await fetchInstalled();
      setActiveSubTab("installed");
    } catch (error) { setGalleryError(String(error)); }
    finally { setGalleryBusy(false); }
  };

  const openGallery = async (url: string) => {
    try { await open(url); } catch (error) { setGalleryError(String(error)); }
  };

  return (
    <div className="flex flex-col h-full bg-[var(--bg-base)] overflow-hidden">
      {/* Subtab Bar */}
      <div className="px-6 py-2.5 border-b border-[var(--border-color)] bg-[var(--bg-surface)] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setActiveSubTab("catalog")}
            className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
              activeSubTab === "catalog"
                ? "bg-[var(--accent)] text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            {fr ? "Galeries" : "Catalogs"}
          </button>
          <button
            onClick={() => {
              setActiveSubTab("installed");
              fetchInstalled();
            }}
            className={`px-3 py-1 rounded text-xs font-medium transition-colors flex items-center gap-1.5 ${
              activeSubTab === "installed"
                ? "bg-[var(--accent)] text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            Installed ({installedAddons.length})
          </button>
        </div>

        <div className="text-[11px] text-[var(--text-secondary)]">
          Target Folder: <span className="font-mono text-[var(--text-primary)]">/{isPluginMode ? "plugins" : "mods"}</span>
        </div>
      </div>

      {hybrid && <div className="addon-gallery-picker">
        <button type="button" className={isPluginMode ? "obs-button obs-primary" : "obs-button"} onClick={() => {setHybridPlugins(true); setCurseResults([]);}}>Plugins</button>
        <button type="button" className={!isPluginMode ? "obs-button obs-primary" : "obs-button"} onClick={() => {setHybridPlugins(false); setCurseResults([]);}}>Mods</button>
      </div>}
      {activeSubTab === "catalog" && <div className="addon-gallery-picker">
        <button type="button" className={gallery === "modrinth" ? "obs-button obs-primary" : "obs-button"} onClick={() => {setGallery("modrinth"); setGalleryError("");}}>Modrinth</button>
        <button type="button" className={gallery === "curseforge" ? "obs-button obs-primary" : "obs-button"} onClick={() => {setGallery("curseforge"); setGalleryError("");}}>CurseForge</button>
        <button type="button" className="obs-button" onClick={() => void importJar()}>{fr ? "Importer un JAR" : "Import JAR"}</button>
      </div>}
      {galleryError && <p className="px-4 py-2 text-red-400" role="alert">{galleryError}</p>}
      {activeSubTab === "catalog" && gallery === "curseforge" ? (
        <div className="addon-curse-gallery">
          <h2>CurseForge</h2>
          <p>{fr ? "Parcourez la galerie et importez un fichier JAR compatible. Une clé API CurseForge permet aussi de rechercher ici." : "Browse the gallery and import a compatible JAR. A CurseForge API key also enables search here."}</p>
          <button type="button" className="obs-button" onClick={() => void openGallery("https://www.curseforge.com/minecraft/" + (isPluginMode ? "bukkit-plugins" : "mc-mods"))}>{fr ? "Ouvrir la galerie CurseForge" : "Open CurseForge gallery"}</button>
          <label>{fr ? "Clé API CurseForge (facultative)" : "CurseForge API key (optional)"}<input type="password" autoComplete="off" value={curseKey} onChange={event => setCurseKey(event.target.value)} /></label>
          <div className="addon-search-line"><input value={curseQuery} onChange={event => setCurseQuery(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && curseKey && !galleryBusy) void searchCurseForge(); }} placeholder={fr ? "Rechercher…" : "Search…"} /><button type="button" className="obs-button obs-primary" disabled={!curseKey.trim() || galleryBusy} onClick={() => void searchCurseForge()}>{fr ? "Rechercher" : "Search"}</button></div>
          {curseResults.map(project => <article key={project.id} className="obs-panel addon-project"><strong>{project.title}</strong><span>{project.description}</span><div className="flex flex-wrap gap-2"><button type="button" className="obs-button obs-primary" disabled={galleryBusy || !curseKey.trim()} onClick={() => void installCurseForge(project.id)}>{fr ? "Installer" : "Install"}</button><button type="button" className="obs-button" onClick={() => void openGallery(project.website_url)}>{fr ? "Voir le projet" : "View project"}</button></div></article>)}
        </div>
      ) : activeSubTab === "catalog" ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Search Bar */}
          <div className="p-4 border-b border-[var(--border-color)] bg-[var(--bg-surface)] flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--text-secondary)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch(searchQuery)}
                placeholder={`Search ${isPluginMode ? "plugins" : "mods"} on Modrinth (e.g., LuckPerms, EssentialsX, WorldEdit)...`}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
            </div>
            <button
              onClick={() => handleSearch(searchQuery)}
              className="px-4 py-1.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium rounded-md flex items-center gap-1.5 transition-colors"
            >
              Search
            </button>
          </div>

          {/* Catalog Results Grid */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {isSearching ? (
              <div className="flex items-center justify-center py-12 text-xs text-[var(--text-secondary)]">
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Querying Modrinth repository...
              </div>
            ) : searchResults.length === 0 ? (
              <div className="text-center py-12 text-xs text-[var(--text-secondary)]">
                No matching {isPluginMode ? "plugins" : "mods"} found.
              </div>
            ) : (
              searchResults.map((hit) => {
                const isInstalled = installedAddons.some((a) =>
                  a.filename.toLowerCase().includes(hit.title.toLowerCase().replace(/\s+/g, ""))
                );

                return (
                  <div
                    key={hit.project_id}
                    className="p-3.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] flex items-center justify-between gap-4 hover:border-accent/50 transition-colors"
                  >
                    <div className="flex items-start gap-3 truncate">
                      {hit.icon_url ? (
                        <img
                          src={hit.icon_url}
                          alt=""
                          className="w-9 h-9 rounded-md object-cover bg-[var(--bg-subtle)] shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-md bg-[var(--bg-subtle)] flex items-center justify-center shrink-0">
                          <Puzzle className="w-4 h-4 text-[var(--text-secondary)]" />
                        </div>
                      )}
                      <div className="truncate">
                        <div className="font-semibold text-xs text-[var(--text-primary)] truncate">
                          {hit.title}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] truncate max-w-lg">
                          {hit.description}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                            {hit.downloads.toLocaleString()} downloads
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleInstall(hit)}
                      disabled={installingId === hit.project_id}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors shrink-0 disabled:opacity-50"
                    >
                      {installingId === hit.project_id ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Installing...
                        </>
                      ) : isInstalled ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Installed
                        </>
                      ) : (
                        <>
                          <Download className="w-3.5 h-3.5" />
                          Install
                        </>
                      )}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        /* Installed Addons List */
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {isLoadingInstalled ? (
            <div className="text-center py-12 text-xs text-[var(--text-secondary)]">Scanning folder...</div>
          ) : installedAddons.length === 0 ? (
            <div className="text-center py-12 text-xs text-[var(--text-secondary)]">
              No {isPluginMode ? "plugins" : "mods"} installed yet. Switch to the Catalog tab to add some.
            </div>
          ) : (
            installedAddons.map((addon) => (
              <div
                key={addon.filename}
                className="p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <Puzzle className={`w-4 h-4 ${addon.is_enabled ? "text-[var(--accent)]" : "text-[var(--text-secondary)]"}`} />
                  <div>
                    <div className="font-semibold text-xs text-[var(--text-primary)]">
                      {addon.name}
                    </div>
                    <div className="text-[10px] text-[var(--text-secondary)] font-mono">
                      {addon.filename} · {(addon.size_bytes / 1024 / 1024).toFixed(2)} MB
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggle(addon)}
                    className="flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-2 py-1 rounded transition-colors"
                    title={addon.is_enabled ? "Disable addon" : "Enable addon"}
                  >
                    {addon.is_enabled ? (
                      <ToggleRight className="w-5 h-5 text-[var(--success)]" />
                    ) : (
                      <ToggleLeft className="w-5 h-5 opacity-50" />
                    )}
                    <span className="text-[11px]">{addon.is_enabled ? "Enabled" : "Disabled"}</span>
                  </button>

                  <button
                    onClick={() => handleDelete(addon.filename)}
                    className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--danger)] rounded transition-colors"
                    title="Delete file"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
