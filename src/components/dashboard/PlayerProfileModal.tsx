import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  X,
  Shield,
  CheckCircle2,
  Ban,
  Heart,
  Utensils,
  Sparkles,
  Compass,
  Bed,
  Box,
  Swords,
  Footprints,
  Pickaxe,
  Copy,
  Check,
  Loader2,
  LogOut,
  Clock,
  ChevronRight,
} from "lucide-react";

interface InventoryItem {
  slot: number;
  id: string;
  count: number;
  display_name?: string;
}

interface PlayerDetailedProfile {
  uuid: string;
  name: string;
  is_op: boolean;
  is_whitelisted: boolean;
  is_banned: boolean;
  is_online: boolean;

  health: number;
  max_health: number;
  food_level: number;
  xp_level: number;
  xp_progress: number;
  gamemode: string;

  x: number;
  y: number;
  z: number;
  dimension: string;
  spawn_x: number | null;
  spawn_y: number | null;
  spawn_z: number | null;
  spawn_dimension: string | null;

  inventory: InventoryItem[];

  play_time_seconds: number;
  blocks_mined: number;
  blocks_placed: number;
  mob_kills: number;
  player_kills: number;
  deaths: number;
  distance_walked_km: number;
  distance_sprinted_km: number;
  distance_flown_km: number;
  damage_dealt: number;
  damage_taken: number;
  jumps: number;
  top_mined_blocks: [string, number][];
}

interface PlayerProfileModalProps {
  serverDir: string;
  serverId: string;
  isServerRunning: boolean;
  playerUuid: string;
  playerName: string;
  onClose: () => void;
  onActionComplete: () => void;
}

export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  serverDir,
  serverId,
  isServerRunning,
  playerUuid,
  playerName,
  onClose,
  onActionComplete,
}) => {
  const [profile, setProfile] = useState<PlayerDetailedProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"equipment" | "stats">("equipment");
  const [copiedUuid, setCopiedUuid] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const data = await invoke<PlayerDetailedProfile>("get_player_detailed_profile", {
        serverDir,
        uuid: playerUuid,
        username: playerName,
      });
      setProfile(data);
    } catch (err) {
      console.error("Failed to load player profile", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, [playerUuid, playerName, serverDir]);

  const handleCopyUuid = () => {
    if (!profile || !profile.uuid) return;
    navigator.clipboard.writeText(profile.uuid);
    setCopiedUuid(true);
    setTimeout(() => setCopiedUuid(false), 2000);
  };

  const handleAction = async (action: string) => {
    if (!profile) return;
    setActionLoading(true);
    try {
      await invoke("execute_player_action", {
        serverId,
        serverDir,
        action,
        username: profile.name,
        isRunning: isServerRunning,
      });
      await fetchProfile();
      onActionComplete();
    } catch (err) {
      console.error("Action failed", err);
    } finally {
      setActionLoading(false);
    }
  };

  const formatPlayTime = (seconds: number) => {
    if (!seconds || seconds <= 0) return "0 min";
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 24) {
      const days = Math.floor(hours / 24);
      const remHours = hours % 24;
      return `${days}d ${remHours}h`;
    }
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes} min`;
  };

  const formatItemName = (rawId: string) => {
    return rawId
      .replace("minecraft:", "")
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  };

  const getSlotItem = (slotIndex: number) => {
    return profile?.inventory.find((i) => i.slot === slotIndex);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-zinc-800 bg-[#0c0c0e] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] overflow-hidden text-xs">
        
        {/* Sleek Top Titlebar */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-zinc-800/80 bg-zinc-950/60">
          <div className="flex items-center gap-2.5">
            <div className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[10px] font-semibold tracking-wider uppercase text-zinc-400">
              Player Inspector
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
            <span className="font-mono font-semibold text-sm text-zinc-100">
              {profile ? profile.name : playerName}
            </span>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 transition-colors"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-32 text-zinc-400 gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-[var(--accent)]" />
            <span className="text-xs font-mono tracking-wide">Reading player data & world statistics...</span>
          </div>
        ) : !profile ? (
          <div className="py-24 text-center text-zinc-500 font-mono">
            Unable to locate player data on disk.
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            
            {/* 1. Hero Identity & 3D Skin Showcase Card */}
            <div className="relative rounded-xl border border-zinc-800/90 bg-gradient-to-r from-zinc-900/90 via-zinc-900/40 to-zinc-950/80 p-5 overflow-hidden">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 relative z-10">
                
                {/* 3D Skin Model Pedestal */}
                <div className="shrink-0 relative flex items-center justify-center w-32 h-48 rounded-xl bg-zinc-950/80 border border-zinc-800/90 shadow-inner group overflow-hidden">
                  <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-zinc-900 to-transparent pointer-events-none" />
                  <img
                    src={`https://mc-heads.net/body/${profile.uuid || profile.name}/180`}
                    alt={profile.name}
                    className="h-44 object-contain filter drop-shadow-[0_12px_24px_rgba(0,0,0,0.6)] select-none transition-transform duration-300 group-hover:scale-105"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = "https://mc-heads.net/body/MHF_Steve/180";
                    }}
                  />
                </div>

                {/* Name, Badges & Action Toolbar */}
                <div className="flex-1 space-y-3.5 w-full">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-2xl font-bold font-mono tracking-tight text-zinc-100">
                        {profile.name}
                      </h2>
                      
                      {/* UUID Pill with Copy */}
                      <div className="flex items-center gap-2 mt-1.5">
                        <button
                          onClick={handleCopyUuid}
                          disabled={!profile.uuid}
                          className="flex items-center gap-2 font-mono text-[11px] text-zinc-400 bg-zinc-950/70 border border-zinc-800/90 px-2.5 py-1 rounded-md hover:border-zinc-700 hover:text-zinc-200 transition-colors"
                          title="Click to copy UUID"
                        >
                          <span className="truncate max-w-xs">{profile.uuid || "No UUID registered"}</span>
                          {copiedUuid ? (
                            <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                          ) : (
                            <Copy className="w-3 h-3 text-zinc-500 shrink-0" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Role Badges */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2.5 py-1 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-zinc-900 border border-zinc-800 text-zinc-300">
                        {profile.gamemode}
                      </span>
                      {profile.is_op && (
                        <span className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/30">
                          <Shield className="w-3 h-3" />
                          Operator
                        </span>
                      )}
                      {profile.is_whitelisted && (
                        <span className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                          <CheckCircle2 className="w-3 h-3" />
                          Whitelisted
                        </span>
                      )}
                      {profile.is_banned && (
                        <span className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-rose-500/10 text-rose-400 border border-rose-500/30">
                          <Ban className="w-3 h-3" />
                          Banned
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Quick Action Toolbar */}
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-zinc-800/80">
                    {profile.is_op ? (
                      <button
                        onClick={() => handleAction("deop")}
                        disabled={actionLoading}
                        className="px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 text-zinc-300 hover:text-white transition-colors"
                      >
                        Revoke OP
                      </button>
                    ) : (
                      <button
                        onClick={() => handleAction("op")}
                        disabled={actionLoading}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-medium transition-colors"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        Grant OP
                      </button>
                    )}

                    {profile.is_whitelisted ? (
                      <button
                        onClick={() => handleAction("whitelist_remove")}
                        disabled={actionLoading}
                        className="px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 text-zinc-300 hover:text-white transition-colors"
                      >
                        Remove from Whitelist
                      </button>
                    ) : (
                      <button
                        onClick={() => handleAction("whitelist_add")}
                        disabled={actionLoading}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 font-medium transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Add to Whitelist
                      </button>
                    )}

                    {isServerRunning && (
                      <button
                        onClick={() => handleAction("kick")}
                        disabled={actionLoading}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 hover:bg-amber-500/10 hover:border-amber-500/30 text-zinc-300 hover:text-amber-400 transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        Kick
                      </button>
                    )}

                    {profile.is_banned ? (
                      <button
                        onClick={() => handleAction("pardon")}
                        disabled={actionLoading}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors ml-auto"
                      >
                        Pardon / Unban
                      </button>
                    ) : (
                      <button
                        onClick={() => handleAction("ban")}
                        disabled={actionLoading}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white font-medium transition-colors ml-auto"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        Ban Player
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Vitals & Telemetry Bento Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {/* Health Card */}
              <div className="p-3.5 rounded-xl border border-zinc-800/80 bg-zinc-900/40 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
                  <span className="flex items-center gap-1.5 text-rose-400">
                    <Heart className="w-3.5 h-3.5" />
                    Health
                  </span>
                  <span className="font-mono text-zinc-200 font-semibold">
                    {profile.health.toFixed(1)} / 20 HP
                  </span>
                </div>
                <div className="h-1.5 w-full bg-zinc-950 rounded-full overflow-hidden border border-zinc-800/50">
                  <div
                    className="h-full bg-rose-500 rounded-full transition-all"
                    style={{ width: `${Math.min(100, (profile.health / 20) * 100)}%` }}
                  />
                </div>
              </div>

              {/* Hunger Card */}
              <div className="p-3.5 rounded-xl border border-zinc-800/80 bg-zinc-900/40 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
                  <span className="flex items-center gap-1.5 text-amber-400">
                    <Utensils className="w-3.5 h-3.5" />
                    Food Level
                  </span>
                  <span className="font-mono text-zinc-200 font-semibold">
                    {profile.food_level} / 20
                  </span>
                </div>
                <div className="h-1.5 w-full bg-zinc-950 rounded-full overflow-hidden border border-zinc-800/50">
                  <div
                    className="h-full bg-amber-500 rounded-full transition-all"
                    style={{ width: `${Math.min(100, (profile.food_level / 20) * 100)}%` }}
                  />
                </div>
              </div>

              {/* XP Level Card */}
              <div className="p-3.5 rounded-xl border border-zinc-800/80 bg-zinc-900/40 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
                  <span className="flex items-center gap-1.5 text-emerald-400">
                    <Sparkles className="w-3.5 h-3.5" />
                    Experience
                  </span>
                  <span className="font-mono text-zinc-200 font-semibold">
                    Level {profile.xp_level}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-zinc-950 rounded-full overflow-hidden border border-zinc-800/50">
                  <div
                    className="h-full bg-emerald-500 rounded-full transition-all"
                    style={{ width: `${Math.min(100, profile.xp_progress * 100)}%` }}
                  />
                </div>
              </div>

              {/* Total Playtime Card */}
              <div className="p-3.5 rounded-xl border border-zinc-800/80 bg-zinc-900/40 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                  <Clock className="w-3.5 h-3.5 text-[var(--accent)]" />
                  Playtime
                </div>
                <div className="text-base font-bold font-mono text-[var(--accent)]">
                  {formatPlayTime(profile.play_time_seconds)}
                </div>
              </div>
            </div>

            {/* 3. Coordinates & Spawn Banner */}
            <div className="p-4 rounded-xl border border-zinc-800/80 bg-zinc-900/30 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-[var(--accent)]">
                  <Compass className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-semibold text-xs text-zinc-200 flex items-center gap-2">
                    Current Position
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-zinc-800 text-zinc-300">
                      {profile.dimension}
                    </span>
                  </div>
                  <div className="font-mono text-xs text-zinc-400 mt-1">
                    X: <span className="text-zinc-200 font-medium">{profile.x.toFixed(1)}</span> ·{" "}
                    Y: <span className="text-zinc-200 font-medium">{profile.y.toFixed(1)}</span> ·{" "}
                    Z: <span className="text-zinc-200 font-medium">{profile.z.toFixed(1)}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-purple-400">
                  <Bed className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-semibold text-xs text-zinc-200">
                    Bed Spawn Coordinates
                  </div>
                  <div className="font-mono text-xs text-zinc-400 mt-1">
                    {profile.spawn_x !== null ? (
                      <span>
                        X: {profile.spawn_x} · Y: {profile.spawn_y} · Z: {profile.spawn_z}
                      </span>
                    ) : (
                      <span className="text-zinc-500 italic">No bed spawn set</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Inspection Segmented Switcher */}
            <div className="flex gap-2 p-1 rounded-xl bg-zinc-950 border border-zinc-800/80 w-fit">
              <button
                onClick={() => setActiveTab("equipment")}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-xs transition-colors ${
                  activeTab === "equipment"
                    ? "bg-zinc-800 text-zinc-100 shadow-sm"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                Equipment & Inventory ({profile.inventory.length})
              </button>

              <button
                onClick={() => setActiveTab("stats")}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-xs transition-colors ${
                  activeTab === "stats"
                    ? "bg-zinc-800 text-zinc-100 shadow-sm"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Pickaxe className="w-3.5 h-3.5" />
                Server Statistics & Blocks
              </button>
            </div>

            {/* Tab A: Equipment & Inventory */}
            {activeTab === "equipment" && (
              <div className="space-y-4">
                {profile.inventory.length === 0 ? (
                  <div className="py-16 text-center text-zinc-500 font-mono italic border border-dashed border-zinc-800 rounded-xl bg-zinc-950/40">
                    Player inventory is empty on disk.
                  </div>
                ) : (
                  <div className="p-5 rounded-xl border border-zinc-800/80 bg-zinc-950/60 space-y-5">
                    
                    {/* Hotbar Section (Slots 0 to 8) */}
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400 mb-2.5">
                        <span className="uppercase tracking-wider text-[10px] text-zinc-500 font-semibold">
                          Active Hotbar (Slots 1 - 9)
                        </span>
                        <span className="font-mono text-[10px] text-zinc-500">Press numbers in-game</span>
                      </div>
                      <div className="grid grid-cols-9 gap-2">
                        {Array.from({ length: 9 }).map((_, slotIdx) => {
                          const item = getSlotItem(slotIdx);
                          return (
                            <div
                              key={slotIdx}
                              title={item ? `${formatItemName(item.id)} (x${item.count})` : `Slot ${slotIdx + 1}`}
                              className={`aspect-square rounded-lg border flex flex-col items-center justify-center p-1.5 relative select-none transition-all ${
                                item
                                  ? "bg-zinc-900/90 border-zinc-700 hover:border-[var(--accent)] hover:shadow-lg hover:shadow-[var(--accent)]/5"
                                  : "bg-zinc-950/40 border-zinc-800/60 opacity-50"
                              }`}
                            >
                              <span className="absolute top-1 left-1.5 font-mono text-[9px] text-zinc-600">
                                {slotIdx + 1}
                              </span>
                              {item && (
                                <>
                                  <div className="text-[10px] font-semibold text-zinc-200 text-center truncate max-w-full px-0.5">
                                    {formatItemName(item.id).substring(0, 8)}
                                  </div>
                                  <span className="absolute bottom-1 right-1.5 font-mono text-[10px] font-bold text-amber-400">
                                    {item.count > 1 ? `x${item.count}` : ""}
                                  </span>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Main Storage Inventory (Slots 9 to 35) */}
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold mb-2.5">
                        Main Inventory Storage (27 Slots)
                      </div>
                      <div className="grid grid-cols-9 gap-2">
                        {Array.from({ length: 27 }).map((_, idx) => {
                          const slotIdx = idx + 9;
                          const item = getSlotItem(slotIdx);
                          return (
                            <div
                              key={slotIdx}
                              title={item ? `${formatItemName(item.id)} (x${item.count})` : "Empty Slot"}
                              className={`aspect-square rounded-lg border flex flex-col items-center justify-center p-1.5 relative select-none transition-all ${
                                item
                                  ? "bg-zinc-900/90 border-zinc-700 hover:border-[var(--accent)] hover:shadow-lg hover:shadow-[var(--accent)]/5"
                                  : "bg-zinc-950/40 border-zinc-800/60 opacity-50"
                              }`}
                            >
                              {item && (
                                <>
                                  <div className="text-[10px] font-semibold text-zinc-200 text-center truncate max-w-full px-0.5">
                                    {formatItemName(item.id).substring(0, 8)}
                                  </div>
                                  <span className="absolute bottom-1 right-1.5 font-mono text-[10px] font-bold text-amber-400">
                                    {item.count > 1 ? `x${item.count}` : ""}
                                  </span>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tab B: Activity & Detailed Statistics */}
            {activeTab === "stats" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  
                  {/* Combat & Survival */}
                  <div className="p-4 rounded-xl border border-zinc-800/80 bg-zinc-900/30 space-y-3">
                    <div className="flex items-center gap-2 font-semibold text-xs text-zinc-200">
                      <Swords className="w-4 h-4 text-rose-400" />
                      Combat Activity
                    </div>
                    <div className="space-y-2 font-mono text-[11px] text-zinc-400">
                      <div className="flex justify-between">
                        <span>Mob Kills:</span>
                        <span className="text-zinc-100 font-semibold">{profile.mob_kills.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Player Kills:</span>
                        <span className="text-zinc-100 font-semibold">{profile.player_kills.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Deaths:</span>
                        <span className="text-rose-400 font-semibold">{profile.deaths.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between pt-2 border-t border-zinc-800/80">
                        <span>Damage Dealt:</span>
                        <span className="text-zinc-100 font-semibold">{profile.damage_dealt.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Damage Taken:</span>
                        <span className="text-zinc-100 font-semibold">{profile.damage_taken.toLocaleString()}</span>
                      </div>
                    </div>
                  </div>

                  {/* Movement & Travel */}
                  <div className="p-4 rounded-xl border border-zinc-800/80 bg-zinc-900/30 space-y-3">
                    <div className="flex items-center gap-2 font-semibold text-xs text-zinc-200">
                      <Footprints className="w-4 h-4 text-blue-400" />
                      Exploration & Travel
                    </div>
                    <div className="space-y-2 font-mono text-[11px] text-zinc-400">
                      <div className="flex justify-between">
                        <span>Walked:</span>
                        <span className="text-zinc-100 font-semibold">{profile.distance_walked_km.toFixed(2)} km</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Sprinted:</span>
                        <span className="text-zinc-100 font-semibold">{profile.distance_sprinted_km.toFixed(2)} km</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Flown / Elytra:</span>
                        <span className="text-zinc-100 font-semibold">{profile.distance_flown_km.toFixed(2)} km</span>
                      </div>
                      <div className="flex justify-between pt-2 border-t border-zinc-800/80">
                        <span>Total Jumps:</span>
                        <span className="text-zinc-100 font-semibold">{profile.jumps.toLocaleString()}</span>
                      </div>
                    </div>
                  </div>

                  {/* Mining & Construction */}
                  <div className="p-4 rounded-xl border border-zinc-800/80 bg-zinc-900/30 space-y-3">
                    <div className="flex items-center gap-2 font-semibold text-xs text-zinc-200">
                      <Pickaxe className="w-4 h-4 text-emerald-400" />
                      Mining & Building
                    </div>
                    <div className="space-y-2 font-mono text-[11px] text-zinc-400">
                      <div className="flex justify-between">
                        <span>Total Blocks Mined:</span>
                        <span className="text-emerald-400 font-semibold">{profile.blocks_mined.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Blocks Placed:</span>
                        <span className="text-zinc-100 font-semibold">{profile.blocks_placed.toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Top Mined Blocks */}
                {profile.top_mined_blocks.length > 0 && (
                  <div className="p-5 rounded-xl border border-zinc-800/80 bg-zinc-900/30 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs text-zinc-200">Top Mined Blocks</span>
                      <span className="font-mono text-[10px] text-zinc-400">
                        Total {profile.blocks_mined.toLocaleString()} blocks
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {profile.top_mined_blocks.map(([blockName, count]) => (
                        <div
                          key={blockName}
                          className="p-3 rounded-lg border border-zinc-800/90 bg-zinc-950/70 space-y-1.5"
                        >
                          <div className="text-[11px] font-medium text-zinc-300 truncate">
                            {formatItemName(blockName)}
                          </div>
                          <div className="text-sm font-bold font-mono text-zinc-100">
                            {count.toLocaleString()}
                          </div>
                          <div className="h-1 w-full bg-zinc-900 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full"
                              style={{
                                width: `${Math.min(100, Math.max(5, (count / (profile.blocks_mined || 1)) * 100))}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
