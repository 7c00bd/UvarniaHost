import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Users,
  Shield,
  CheckCircle2,
  Ban,
  UserPlus,
  Trash2,
  RefreshCw,
  Search,
  ExternalLink,
  Clock,
} from "lucide-react";
import { PlayerProfileModal } from "./PlayerProfileModal";

interface PlayerEntry {
  name: string;
  uuid?: string;
}

interface PlayerLists {
  whitelist: PlayerEntry[];
  ops: PlayerEntry[];
  banned: PlayerEntry[];
}

interface PlayerOverview {
  uuid: string;
  name: string;
  is_op: boolean;
  is_whitelisted: boolean;
  is_banned: boolean;
  play_time_seconds: number;
  last_seen_timestamp?: number | null;
}

interface PlayersTabProps {
  serverId: string;
  serverDirectory: string;
  isServerRunning: boolean;
}

type CategoryType = "all" | "ops" | "whitelist" | "banned";

export const PlayersTab: React.FC<PlayersTabProps> = ({
  serverId,
  serverDirectory,
  isServerRunning,
}) => {
  const [activeCategory, setActiveCategory] = useState<CategoryType>("all");
  const [allPlayers, setAllPlayers] = useState<PlayerOverview[]>([]);
  const [playerLists, setPlayerLists] = useState<PlayerLists>({
    whitelist: [],
    ops: [],
    banned: [],
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [newPlayerName, setNewPlayerName] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Inspector Profile Modal state
  const [selectedPlayer, setSelectedPlayer] = useState<{ uuid: string; name: string } | null>(null);

  const fetchAllData = async () => {
    setIsLoading(true);
    try {
      const [lists, all] = await Promise.all([
        invoke<PlayerLists>("get_player_lists", { serverDir: serverDirectory }),
        invoke<PlayerOverview[]>("get_all_players", { serverDir: serverDirectory }),
      ]);
      setPlayerLists(lists);
      setAllPlayers(all);
    } catch (err) {
      console.error("Failed to read players data", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, [serverDirectory]);

  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPlayerName.trim();
    if (!clean) return;

    const action =
      activeCategory === "ops"
        ? "op"
        : activeCategory === "banned"
        ? "ban"
        : "whitelist_add";

    try {
      await invoke("execute_player_action", {
        serverId,
        serverDir: serverDirectory,
        action,
        username: clean,
        isRunning: isServerRunning,
      });
      setNewPlayerName("");
      setTimeout(fetchAllData, 500);
    } catch (err) {
      console.error("Failed to execute player action", err);
    }
  };

  const handleRemoveFromList = async (username: string, category: "ops" | "whitelist" | "banned", e: React.MouseEvent) => {
    e.stopPropagation();
    const action =
      category === "ops"
        ? "deop"
        : category === "whitelist"
        ? "whitelist_remove"
        : "pardon";

    try {
      await invoke("execute_player_action", {
        serverId,
        serverDir: serverDirectory,
        action,
        username,
        isRunning: isServerRunning,
      });
      setTimeout(fetchAllData, 500);
    } catch (err) {
      console.error("Failed to remove player", err);
    }
  };

  const formatPlayTime = (seconds: number) => {
    if (!seconds || seconds <= 0) return "0 min";
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 24) {
      const days = Math.floor(hours / 24);
      return `${days}d ${hours % 24}h`;
    }
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes} min`;
  };

  // Filter list based on active category and search
  const filteredPlayers = allPlayers.filter((player) => {
    // 1. Category filter
    if (activeCategory === "ops" && !player.is_op) return false;
    if (activeCategory === "whitelist" && !player.is_whitelisted) return false;
    if (activeCategory === "banned" && !player.is_banned) return false;

    // 2. Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        player.name.toLowerCase().includes(q) ||
        player.uuid.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="flex flex-col h-full bg-[var(--bg-base)] overflow-hidden">
      {/* Category Navigation Bar */}
      <div className="px-6 py-3 border-b border-[var(--border-color)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Tab 1: All Players (Ever Joined) */}
          <button
            onClick={() => setActiveCategory("all")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
              activeCategory === "all"
                ? "bg-[var(--accent)] text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            All Players ({allPlayers.length})
          </button>

          {/* Tab 2: Operators */}
          <button
            onClick={() => setActiveCategory("ops")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
              activeCategory === "ops"
                ? "bg-amber-600 text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            Operators ({playerLists.ops.length})
          </button>

          {/* Tab 3: Whitelist */}
          <button
            onClick={() => setActiveCategory("whitelist")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
              activeCategory === "whitelist"
                ? "bg-emerald-600 text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Whitelist ({playerLists.whitelist.length})
          </button>

          {/* Tab 4: Banned */}
          <button
            onClick={() => setActiveCategory("banned")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
              activeCategory === "banned"
                ? "bg-[var(--danger)] text-white"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            }`}
          >
            <Ban className="w-3.5 h-3.5" />
            Banned ({playerLists.banned.length})
          </button>
        </div>

        <button
          onClick={fetchAllData}
          className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] rounded transition-colors"
          title="Refresh player registry"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Search Bar & Quick Add Form */}
      <div className="p-4 border-b border-[var(--border-color)] bg-[var(--bg-surface)] flex flex-col sm:flex-row gap-3">
        {/* Real-time Search */}
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[var(--text-secondary)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search players by username or UUID..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md text-[var(--text-primary)] outline-none focus:border-[var(--accent)] font-mono"
          />
        </div>

        {/* Action input to add/whitelist/ban */}
        <form onSubmit={handleAddPlayer} className="flex gap-2">
          <input
            type="text"
            value={newPlayerName}
            onChange={(e) => setNewPlayerName(e.target.value)}
            placeholder={`Username to ${
              activeCategory === "ops"
                ? "grant OP"
                : activeCategory === "banned"
                ? "ban"
                : "whitelist"
            }...`}
            className="w-48 px-3 py-1.5 text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md text-[var(--text-primary)] outline-none focus:border-[var(--accent)] font-mono"
          />
          <button
            type="submit"
            className="px-3.5 py-1.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium rounded-md flex items-center gap-1.5 transition-colors shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" />
            {activeCategory === "ops"
              ? "Grant OP"
              : activeCategory === "banned"
              ? "Ban"
              : "Whitelist"}
          </button>
        </form>
      </div>

      {/* Players List Grid */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {isLoading ? (
          <div className="text-center py-16 text-xs text-[var(--text-secondary)]">
            Loading player registry and statistics...
          </div>
        ) : filteredPlayers.length === 0 ? (
          <div className="text-center py-16 text-xs text-[var(--text-secondary)] space-y-1">
            <p className="font-medium text-[var(--text-primary)]">No players found</p>
            <p className="text-[11px]">
              {searchQuery
                ? "No player matches your search filter."
                : "No players have registered or joined in this category yet."}
            </p>
          </div>
        ) : (
          filteredPlayers.map((player) => (
            <div
              key={player.uuid || player.name}
              onClick={() => setSelectedPlayer({ uuid: player.uuid, name: player.name })}
              className="group p-3.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] hover:border-[var(--accent)]/40 flex items-center justify-between cursor-pointer transition-all shadow-sm"
            >
              {/* Left: Avatar Head + Name + UUID */}
              <div className="flex items-center gap-3.5 min-w-0">
                <img
                  src={`https://mc-heads.net/avatar/${player.uuid || player.name}/36`}
                  alt={player.name}
                  className="w-9 h-9 rounded-md border border-[var(--border-color)] bg-[var(--bg-base)] object-contain select-none shrink-0"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = "https://mc-heads.net/avatar/MHF_Steve/36";
                  }}
                />

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-[var(--text-primary)] font-mono truncate">
                      {player.name}
                    </span>

                    {/* Role Badges */}
                    {player.is_op && (
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold uppercase bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        OP
                      </span>
                    )}
                    {player.is_whitelisted && (
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        Whitelist
                      </span>
                    )}
                    {player.is_banned && (
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold uppercase bg-rose-500/10 text-rose-400 border border-rose-500/20">
                        Banned
                      </span>
                    )}
                  </div>

                  <div className="font-mono text-[10px] text-[var(--text-secondary)] truncate max-w-sm mt-0.5">
                    {player.uuid || "UUID not recorded"}
                  </div>
                </div>
              </div>

              {/* Right: Playtime + Quick Action button */}
              <div className="flex items-center gap-4 shrink-0">
                {player.play_time_seconds > 0 && (
                  <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] font-mono">
                    <Clock className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>{formatPlayTime(player.play_time_seconds)}</span>
                  </div>
                )}

                {/* Remove button if viewing category lists */}
                {activeCategory !== "all" && (
                  <button
                    onClick={(e) => handleRemoveFromList(player.name, activeCategory, e)}
                    className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--danger)] hover:bg-[var(--danger)]/10 rounded transition-colors"
                    title="Remove from list"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}

                <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--accent)] opacity-80 group-hover:opacity-100">
                  <span>Profile</span>
                  <ExternalLink className="w-3 h-3" />
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Detailed Player Inspector Profile Modal */}
      {selectedPlayer && (
        <PlayerProfileModal
          serverDir={serverDirectory}
          serverId={serverId}
          isServerRunning={isServerRunning}
          playerUuid={selectedPlayer.uuid}
          playerName={selectedPlayer.name}
          onClose={() => setSelectedPlayer(null)}
          onActionComplete={fetchAllData}
        />
      )}
    </div>
  );
};
