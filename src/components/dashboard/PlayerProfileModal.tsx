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
  Pickaxe,
  Copy,
  Check,
  Loader2,
  LogOut,
  Clock,
  Swords,
  Footprints,
  ShieldAlert,
  ArrowUpRight,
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
  const [activeTab, setActiveTab] = useState<"inventory" | "stats" | "world">("inventory");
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
      return `${days}j ${remHours}h`;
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-sm backdrop-anim">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] shadow-2xl modal-anim overflow-hidden text-xs">
        
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-[var(--border-color)] bg-[var(--bg-subtle)]/60">
          <div className="flex items-center gap-3">
            <img
              src={`https://mc-heads.net/avatar/${profile?.uuid || playerName}/36`}
              alt={playerName}
              className="w-8 h-8 rounded-md border border-[var(--border-color)] bg-[var(--bg-base)] object-contain select-none shrink-0"
              onError={(e) => {
                (e.target as HTMLImageElement).src = "https://mc-heads.net/avatar/MHF_Steve/36";
              }}
            />

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm text-[var(--text-primary)] font-mono">
                  {profile ? profile.name : playerName}
                </span>

                {profile?.gamemode && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-[var(--bg-base)] border border-[var(--border-color)] text-[var(--text-secondary)]">
                    {profile.gamemode}
                  </span>
                )}

                {profile?.is_op && (
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-amber-500/10 text-amber-400 border border-amber-500/20">
                    <Shield className="w-3 h-3" />
                    OP
                  </span>
                )}
                {profile?.is_whitelisted && (
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <CheckCircle2 className="w-3 h-3" />
                    Whitelist
                  </span>
                )}
                {profile?.is_banned && (
                  <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-rose-500/10 text-rose-400 border border-rose-500/20">
                    <Ban className="w-3 h-3" />
                    Banni
                  </span>
                )}
              </div>

              {profile?.uuid && (
                <button
                  onClick={handleCopyUuid}
                  className="flex items-center gap-1 text-[10px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors mt-0.5"
                  title="Copier l'UUID du joueur"
                >
                  <span className="truncate max-w-sm">{profile.uuid}</span>
                  {copiedUuid ? (
                    <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                  ) : (
                    <Copy className="w-3 h-3 text-[var(--text-secondary)] shrink-0" />
                  )}
                </button>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-base)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            title="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action Toolbar */}
        {profile && (
          <div className="px-6 py-2 border-b border-[var(--border-color)] bg-[var(--bg-base)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {profile.is_op ? (
                <button
                  onClick={() => handleAction("deop")}
                  disabled={actionLoading}
                  className="flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium transition-colors"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                  <span>Retirer OP</span>
                </button>
              ) : (
                <button
                  onClick={() => handleAction("op")}
                  disabled={actionLoading}
                  className="flex items-center gap-1 px-2.5 py-1 rounded border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-xs font-medium transition-colors"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Nommer OP</span>
                </button>
              )}

              {profile.is_whitelisted ? (
                <button
                  onClick={() => handleAction("whitelist_remove")}
                  disabled={actionLoading}
                  className="flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium transition-colors"
                >
                  <X className="w-3.5 h-3.5 text-rose-400" />
                  <span>Retirer Whitelist</span>
                </button>
              ) : (
                <button
                  onClick={() => handleAction("whitelist_add")}
                  disabled={actionLoading}
                  className="flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-medium transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Ajouter Whitelist</span>
                </button>
              )}

              {isServerRunning && (
                <button
                  onClick={() => handleAction("kick")}
                  disabled={actionLoading}
                  className="flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--border-color)] bg-[var(--bg-surface)] hover:bg-amber-500/10 hover:border-amber-500/30 text-[var(--text-secondary)] hover:text-amber-400 text-xs font-medium transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Expulser (Kick)</span>
                </button>
              )}
            </div>

            <div>
              {profile.is_banned ? (
                <button
                  onClick={() => handleAction("pardon")}
                  disabled={actionLoading}
                  className="flex items-center gap-1 px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Débannir</span>
                </button>
              ) : (
                <button
                  onClick={() => handleAction("ban")}
                  disabled={actionLoading}
                  className="flex items-center gap-1 px-3 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium transition-colors"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Bannir le Joueur</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Modal Main Content */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-28 text-[var(--text-secondary)] gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-[var(--accent)]" />
            <span className="text-xs font-mono">Chargement des données du joueur...</span>
          </div>
        ) : !profile ? (
          <div className="py-20 text-center text-[var(--text-secondary)] font-mono">
            Impossible de charger les données du joueur depuis le serveur.
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-6 flex flex-col md:flex-row gap-6">
            
            {/* Left Column: Skin Viewer & Vitals */}
            <div className="w-full md:w-64 shrink-0 space-y-4">
              {/* Skin Card */}
              <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-base)] flex flex-col items-center justify-center min-h-[220px] relative overflow-hidden group">
                <img
                  src={`https://mc-heads.net/body/${profile.uuid || profile.name}/180`}
                  alt={profile.name}
                  className="h-44 object-contain filter drop-shadow-[0_8px_16px_rgba(0,0,0,0.4)] select-none transition-transform duration-300 group-hover:scale-105"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = "https://mc-heads.net/body/MHF_Steve/180";
                  }}
                />
              </div>

              {/* Vitals Bento */}
              <div className="space-y-2.5 p-3.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-base)]">
                {/* Health */}
                <div>
                  <div className="flex justify-between items-center text-[11px] mb-1">
                    <span className="flex items-center gap-1.5 text-rose-400 font-medium">
                      <Heart className="w-3.5 h-3.5" />
                      Vie
                    </span>
                    <span className="font-mono text-[var(--text-primary)] font-semibold">
                      {profile.health.toFixed(1)} / 20 HP
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[var(--bg-subtle)] rounded-full overflow-hidden border border-[var(--border-color)]">
                    <div
                      className="h-full bg-rose-500 rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, (profile.health / 20) * 100)}%` }}
                    />
                  </div>
                </div>

                {/* Food */}
                <div>
                  <div className="flex justify-between items-center text-[11px] mb-1">
                    <span className="flex items-center gap-1.5 text-amber-400 font-medium">
                      <Utensils className="w-3.5 h-3.5" />
                      Nourriture
                    </span>
                    <span className="font-mono text-[var(--text-primary)] font-semibold">
                      {profile.food_level} / 20
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[var(--bg-subtle)] rounded-full overflow-hidden border border-[var(--border-color)]">
                    <div
                      className="h-full bg-amber-500 rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, (profile.food_level / 20) * 100)}%` }}
                    />
                  </div>
                </div>

                {/* XP */}
                <div>
                  <div className="flex justify-between items-center text-[11px] mb-1">
                    <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                      <Sparkles className="w-3.5 h-3.5" />
                      Expérience
                    </span>
                    <span className="font-mono text-[var(--text-primary)] font-semibold">
                      Niv. {profile.xp_level}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[var(--bg-subtle)] rounded-full overflow-hidden border border-[var(--border-color)]">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, profile.xp_progress * 100)}%` }}
                    />
                  </div>
                </div>

                {/* Playtime */}
                <div className="pt-2 border-t border-[var(--border-color)] flex justify-between items-center text-[11px]">
                  <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <Clock className="w-3.5 h-3.5 text-[var(--accent)]" />
                    Temps de jeu
                  </span>
                  <span className="font-mono font-semibold text-[var(--accent)]">
                    {formatPlayTime(profile.play_time_seconds)}
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Telemetry Tabs */}
            <div className="flex-1 space-y-4 min-w-0">
              
              {/* Tabs Switcher */}
              <div className="flex gap-1.5 p-1 rounded-lg bg-[var(--bg-base)] border border-[var(--border-color)] w-fit">
                <button
                  onClick={() => setActiveTab("inventory")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    activeTab === "inventory"
                      ? "bg-[var(--accent)] text-white shadow-sm"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>Inventaire ({profile.inventory.length})</span>
                </button>

                <button
                  onClick={() => setActiveTab("stats")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    activeTab === "stats"
                      ? "bg-[var(--accent)] text-white shadow-sm"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  <Pickaxe className="w-3.5 h-3.5" />
                  <span>Statistiques</span>
                </button>

                <button
                  onClick={() => setActiveTab("world")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    activeTab === "world"
                      ? "bg-[var(--accent)] text-white shadow-sm"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Monde & Coordonnées</span>
                </button>
              </div>

              {/* Tab 1: Inventory View */}
              {activeTab === "inventory" && (
                <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-base)] space-y-4">
                  {/* Armor & Offhand row */}
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                      Armure & Seconde Main
                    </div>
                    <div className="flex gap-2">
                      {[
                        { slot: 103, label: "Casque" },
                        { slot: 102, label: "Plastron" },
                        { slot: 101, label: "Jambières" },
                        { slot: 100, label: "Bottes" },
                        { slot: -106, label: "Main g." },
                      ].map((itemDef) => {
                        const it = getSlotItem(itemDef.slot);
                        return (
                          <div
                            key={itemDef.slot}
                            className="relative w-11 h-11 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] flex items-center justify-center group"
                            title={it ? `${formatItemName(it.id)} (x${it.count})` : itemDef.label}
                          >
                            {it ? (
                              <>
                                <span className="font-mono text-[10px] font-bold text-[var(--text-primary)] truncate max-w-[36px] text-center">
                                  {it.id.replace("minecraft:", "").slice(0, 4)}
                                </span>
                                {it.count > 1 && (
                                  <span className="absolute bottom-0.5 right-1 text-[9px] font-mono font-bold text-white bg-black/70 px-1 rounded">
                                    {it.count}
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="text-[9px] text-[var(--text-secondary)] font-mono">
                                {itemDef.label}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Main Inventory (Slots 9-35: 3 rows of 9) */}
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                      Inventaire Principal (27 slots)
                    </div>
                    <div className="grid grid-cols-9 gap-1.5">
                      {Array.from({ length: 27 }, (_, i) => i + 9).map((slotIdx) => {
                        const it = getSlotItem(slotIdx);
                        return (
                          <div
                            key={slotIdx}
                            className={`relative aspect-square rounded-md border flex items-center justify-center transition-colors ${
                              it
                                ? "border-[var(--accent)]/40 bg-[var(--bg-surface)] text-[var(--text-primary)]"
                                : "border-[var(--border-color)] bg-[var(--bg-subtle)]/40 text-[var(--text-secondary)]/30"
                            }`}
                            title={it ? `${formatItemName(it.id)} (x${it.count})` : `Slot ${slotIdx}`}
                          >
                            {it ? (
                              <>
                                <span className="font-mono text-[9px] font-bold truncate max-w-[28px] text-center">
                                  {it.id.replace("minecraft:", "").slice(0, 3)}
                                </span>
                                {it.count > 1 && (
                                  <span className="absolute bottom-0.5 right-0.5 text-[8px] font-mono font-bold text-white bg-black/80 px-1 rounded">
                                    {it.count}
                                  </span>
                                )}
                              </>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Hotbar (Slots 0-8: 1 row of 9) */}
                  <div className="pt-2 border-t border-[var(--border-color)]">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                      Barre Rapide / Hotbar (9 slots)
                    </div>
                    <div className="grid grid-cols-9 gap-1.5">
                      {Array.from({ length: 9 }, (_, i) => i).map((slotIdx) => {
                        const it = getSlotItem(slotIdx);
                        return (
                          <div
                            key={slotIdx}
                            className={`relative aspect-square rounded-md border-2 flex items-center justify-center transition-colors ${
                              it
                                ? "border-[var(--accent)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                                : "border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]/30"
                            }`}
                            title={it ? `${formatItemName(it.id)} (x${it.count})` : `Hotbar ${slotIdx + 1}`}
                          >
                            {it ? (
                              <>
                                <span className="font-mono text-[9px] font-bold truncate max-w-[28px] text-center">
                                  {it.id.replace("minecraft:", "").slice(0, 3)}
                                </span>
                                {it.count > 1 && (
                                  <span className="absolute bottom-0.5 right-0.5 text-[8px] font-mono font-bold text-white bg-black/80 px-1 rounded">
                                    {it.count}
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="text-[8px] font-mono text-[var(--text-secondary)]">
                                {slotIdx + 1}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 2: Stats View */}
              {activeTab === "stats" && (
                <div className="space-y-4">
                  {/* Grid of stats */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)]">
                      <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-secondary)] font-medium mb-1">
                        <Pickaxe className="w-3 h-3 text-[var(--accent)]" />
                        Blocs Minés
                      </div>
                      <div className="text-base font-bold font-mono text-[var(--text-primary)]">
                        {profile.blocks_mined.toLocaleString()}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)]">
                      <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-secondary)] font-medium mb-1">
                        <Box className="w-3 h-3 text-blue-400" />
                        Blocs Posés
                      </div>
                      <div className="text-base font-bold font-mono text-[var(--text-primary)]">
                        {profile.blocks_placed.toLocaleString()}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)]">
                      <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-secondary)] font-medium mb-1">
                        <Swords className="w-3 h-3 text-rose-400" />
                        Monstres Tués
                      </div>
                      <div className="text-base font-bold font-mono text-[var(--text-primary)]">
                        {profile.mob_kills.toLocaleString()}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)]">
                      <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-secondary)] font-medium mb-1">
                        <Ban className="w-3 h-3 text-amber-400" />
                        Morts
                      </div>
                      <div className="text-base font-bold font-mono text-[var(--text-primary)]">
                        {profile.deaths}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)]">
                      <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-secondary)] font-medium mb-1">
                        <Footprints className="w-3 h-3 text-emerald-400" />
                        Distance Marchée
                      </div>
                      <div className="text-base font-bold font-mono text-[var(--text-primary)]">
                        {profile.distance_walked_km.toFixed(1)} km
                      </div>
                    </div>

                    <div className="p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)]">
                      <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-secondary)] font-medium mb-1">
                        <ArrowUpRight className="w-3 h-3 text-purple-400" />
                        Distance Volée
                      </div>
                      <div className="text-base font-bold font-mono text-[var(--text-primary)]">
                        {profile.distance_flown_km.toFixed(1)} km
                      </div>
                    </div>

                    <div className="p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)]">
                      <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-secondary)] font-medium mb-1">
                        <Swords className="w-3 h-3 text-rose-400" />
                        Dégâts Infligés
                      </div>
                      <div className="text-base font-bold font-mono text-[var(--text-primary)]">
                        {Math.round(profile.damage_dealt)}
                      </div>
                    </div>

                    <div className="p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)]">
                      <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-secondary)] font-medium mb-1">
                        <Heart className="w-3 h-3 text-rose-400" />
                        Dégâts Subis
                      </div>
                      <div className="text-base font-bold font-mono text-[var(--text-primary)]">
                        {Math.round(profile.damage_taken)}
                      </div>
                    </div>
                  </div>

                  {/* Top Mined Blocks */}
                  {profile.top_mined_blocks && profile.top_mined_blocks.length > 0 && (
                    <div className="p-3.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-base)] space-y-2">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                        Top Blocs Minés
                      </div>
                      <div className="space-y-1.5">
                        {profile.top_mined_blocks.slice(0, 5).map(([blockName, count]) => {
                          const maxCount = profile.top_mined_blocks[0][1] || 1;
                          const percent = Math.min(100, Math.round((count / maxCount) * 100));
                          return (
                            <div key={blockName} className="space-y-0.5">
                              <div className="flex justify-between items-center text-[10px] font-mono">
                                <span className="text-[var(--text-primary)] font-medium">
                                  {formatItemName(blockName)}
                                </span>
                                <span className="text-[var(--text-secondary)]">
                                  {count.toLocaleString()}
                                </span>
                              </div>
                              <div className="h-1 w-full bg-[var(--bg-subtle)] rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[var(--accent)] rounded-full"
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: World & Position View */}
              {activeTab === "world" && (
                <div className="p-4 rounded-xl border border-[var(--border-color)] bg-[var(--bg-base)] space-y-4">
                  <div className="flex items-start gap-3 p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)]">
                    <div className="p-2 rounded-md bg-[var(--accent)]/10 text-[var(--accent)]">
                      <Compass className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-semibold text-xs text-[var(--text-primary)] flex items-center gap-2">
                        Position Actuelle
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--bg-subtle)] border border-[var(--border-color)] text-[var(--text-secondary)]">
                          {profile.dimension}
                        </span>
                      </div>
                      <div className="font-mono text-xs text-[var(--text-secondary)] mt-1">
                        X: <span className="text-[var(--text-primary)] font-semibold">{profile.x.toFixed(1)}</span> ·{" "}
                        Y: <span className="text-[var(--text-primary)] font-semibold">{profile.y.toFixed(1)}</span> ·{" "}
                        Z: <span className="text-[var(--text-primary)] font-semibold">{profile.z.toFixed(1)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)]">
                    <div className="p-2 rounded-md bg-purple-500/10 text-purple-400">
                      <Bed className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-semibold text-xs text-[var(--text-primary)]">
                        Point de Spawn du Lit
                      </div>
                      <div className="font-mono text-xs text-[var(--text-secondary)] mt-1">
                        {profile.spawn_x !== null ? (
                          <span>
                            X: <span className="text-[var(--text-primary)] font-semibold">{profile.spawn_x}</span> ·{" "}
                            Y: <span className="text-[var(--text-primary)] font-semibold">{profile.spawn_y}</span> ·{" "}
                            Z: <span className="text-[var(--text-primary)] font-semibold">{profile.spawn_z}</span>
                          </span>
                        ) : (
                          <span className="italic">Aucun lit de spawn enregistré</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
