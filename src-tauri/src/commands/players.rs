use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use tauri::{command, State};
use serde::{Deserialize, Serialize};
use flate2::read::GzDecoder;
use fastnbt::Value;
use crate::services::process_manager::ProcessManager;

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct PlayerEntry {
    pub name: String,
    pub uuid: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct PlayerLists {
    pub whitelist: Vec<PlayerEntry>,
    pub ops: Vec<PlayerEntry>,
    pub banned: Vec<PlayerEntry>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct PlayerOverview {
    pub uuid: String,
    pub name: String,
    pub is_op: bool,
    pub is_whitelisted: bool,
    pub is_banned: bool,
    pub play_time_seconds: u64,
    pub last_seen_timestamp: Option<i64>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct InventoryItem {
    pub slot: i8,
    pub id: String,
    pub count: i32,
    pub display_name: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct PlayerDetailedProfile {
    pub uuid: String,
    pub name: String,
    pub is_op: bool,
    pub is_whitelisted: bool,
    pub is_banned: bool,
    pub is_online: bool,

    // Vitals
    pub health: f32,
    pub max_health: f32,
    pub food_level: i32,
    pub xp_level: i32,
    pub xp_progress: f32,
    pub gamemode: String, // "Survival", "Creative", "Adventure", "Spectator"

    // Location
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub dimension: String,
    pub spawn_x: Option<i32>,
    pub spawn_y: Option<i32>,
    pub spawn_z: Option<i32>,
    pub spawn_dimension: Option<String>,

    // Inventory
    pub inventory: Vec<InventoryItem>,

    // Stats
    pub play_time_seconds: u64,
    pub blocks_mined: u64,
    pub blocks_placed: u64,
    pub mob_kills: u64,
    pub player_kills: u64,
    pub deaths: u64,
    pub distance_walked_km: f32,
    pub distance_sprinted_km: f32,
    pub distance_flown_km: f32,
    pub damage_dealt: u64,
    pub damage_taken: u64,
    pub jumps: u64,
    pub top_mined_blocks: Vec<(String, u64)>,
}

#[derive(Deserialize)]
struct UserCacheEntry {
    name: String,
    uuid: String,
}

fn read_json_list<T: for<'de> Deserialize<'de>>(path: PathBuf) -> Vec<T> {
    if !path.exists() {
        return Vec::new();
    }
    fs::read_to_string(path)
        .ok()
        .and_then(|data| serde_json::from_str(&data).ok())
        .unwrap_or_default()
}

fn find_uuid_in_usercache(base: &Path, username: &str) -> Option<String> {
    let cache_file = base.join("usercache.json");
    if let Ok(data) = fs::read_to_string(&cache_file) {
        if let Ok(entries) = serde_json::from_str::<Vec<UserCacheEntry>>(&data) {
            for entry in entries {
                if entry.name.eq_ignore_ascii_case(username) {
                    return Some(entry.uuid);
                }
            }
        }
    }
    None
}

fn find_player_dat_file(server_dir: &Path, uuid: &str) -> Option<PathBuf> {
    if uuid.is_empty() {
        return None;
    }
    let p1 = server_dir.join("world").join("players").join("data").join(format!("{}.dat", uuid));
    if p1.exists() {
        return Some(p1);
    }
    let p2 = server_dir.join("world").join("playerdata").join(format!("{}.dat", uuid));
    if p2.exists() {
        return Some(p2);
    }
    None
}

fn find_player_stats_file(server_dir: &Path, uuid: &str) -> Option<PathBuf> {
    if uuid.is_empty() {
        return None;
    }
    let p1 = server_dir.join("world").join("players").join("stats").join(format!("{}.json", uuid));
    if p1.exists() {
        return Some(p1);
    }
    let p2 = server_dir.join("world").join("stats").join(format!("{}.json", uuid));
    if p2.exists() {
        return Some(p2);
    }
    None
}

fn decompress_nbt_file(path: &Path) -> Result<fastnbt::Value, String> {
    let bytes = fs::read(path).map_err(|e| e.to_string())?;
    let decompressed = if bytes.starts_with(&[0x1f, 0x8b]) {
        let mut decoder = GzDecoder::new(&bytes[..]);
        let mut buffer = Vec::new();
        decoder.read_to_end(&mut buffer).map_err(|e| e.to_string())?;
        buffer
    } else {
        bytes
    };

    fastnbt::from_bytes(&decompressed).map_err(|e| format!("NBT parse error: {}", e))
}

fn get_float(val: Option<&Value>) -> Option<f32> {
    match val {
        Some(Value::Float(f)) => Some(*f),
        Some(Value::Double(d)) => Some(*d as f32),
        Some(Value::Int(i)) => Some(*i as f32),
        Some(Value::Byte(b)) => Some(*b as f32),
        _ => None,
    }
}

fn get_double(val: Option<&Value>) -> Option<f64> {
    match val {
        Some(Value::Double(d)) => Some(*d),
        Some(Value::Float(f)) => Some(*f as f64),
        Some(Value::Int(i)) => Some(*i as f64),
        _ => None,
    }
}

fn get_i32(val: Option<&Value>) -> Option<i32> {
    match val {
        Some(Value::Int(i)) => Some(*i),
        Some(Value::Byte(b)) => Some(*b as i32),
        Some(Value::Short(s)) => Some(*s as i32),
        Some(Value::Long(l)) => Some(*l as i32),
        _ => None,
    }
}

fn get_string(val: Option<&Value>) -> Option<String> {
    match val {
        Some(Value::String(s)) => Some(s.clone()),
        _ => None,
    }
}

#[command]
pub fn get_player_lists(server_dir: String) -> Result<PlayerLists, String> {
    let base = PathBuf::from(server_dir);
    let whitelist_entries: Vec<PlayerEntry> = read_json_list(base.join("whitelist.json"));
    let op_entries: Vec<PlayerEntry> = read_json_list(base.join("ops.json"));
    let ban_entries: Vec<PlayerEntry> = read_json_list(base.join("banned-players.json"));

    Ok(PlayerLists {
        whitelist: whitelist_entries,
        ops: op_entries,
        banned: ban_entries,
    })
}

#[command]
pub fn get_all_players(server_dir: String) -> Result<Vec<PlayerOverview>, String> {
    let base = PathBuf::from(&server_dir);
    let lists = get_player_lists(server_dir.clone())?;

    let mut players: Vec<PlayerOverview> = Vec::new();

    // Helper closure to insert or merge a player, matching by EITHER normalized username OR uuid
    let mut upsert = |uuid: Option<String>, name: String, is_op: Option<bool>, is_wl: Option<bool>, is_ban: Option<bool>, pt: Option<u64>| {
        let clean_name = name.trim().to_string();
        let clean_uuid = uuid.map(|u| u.trim().to_lowercase()).filter(|u| !u.is_empty());

        if clean_name.is_empty() && clean_uuid.is_none() {
            return;
        }

        let existing = players.iter_mut().find(|p| {
            (!clean_name.is_empty() && p.name.eq_ignore_ascii_case(&clean_name))
                || (clean_uuid.is_some() && !p.uuid.is_empty() && p.uuid.eq_ignore_ascii_case(clean_uuid.as_ref().unwrap()))
        });

        if let Some(p) = existing {
            if p.uuid.is_empty() && clean_uuid.is_some() {
                p.uuid = clean_uuid.unwrap();
            }
            if !clean_name.is_empty() && (p.name.is_empty() || p.name == p.uuid) {
                p.name = clean_name;
            }
            if let Some(op) = is_op {
                p.is_op = p.is_op || op;
            }
            if let Some(wl) = is_wl {
                p.is_whitelisted = p.is_whitelisted || wl;
            }
            if let Some(b) = is_ban {
                p.is_banned = p.is_banned || b;
            }
            if let Some(time) = pt {
                if time > p.play_time_seconds {
                    p.play_time_seconds = time;
                }
            }
        } else {
            players.push(PlayerOverview {
                uuid: clean_uuid.unwrap_or_default(),
                name: clean_name,
                is_op: is_op.unwrap_or(false),
                is_whitelisted: is_wl.unwrap_or(false),
                is_banned: is_ban.unwrap_or(false),
                play_time_seconds: pt.unwrap_or(0),
                last_seen_timestamp: None,
            });
        }
    };

    // 1. Read usercache.json (players known to have logged into the server)
    let cache_file = base.join("usercache.json");
    if let Ok(data) = fs::read_to_string(&cache_file) {
        if let Ok(entries) = serde_json::from_str::<Vec<UserCacheEntry>>(&data) {
            for entry in entries {
                let uuid = entry.uuid.to_lowercase();
                let play_time = if let Some(stats_file) = find_player_stats_file(&base, &uuid) {
                    read_play_time_from_stats(&stats_file)
                } else {
                    0
                };
                upsert(Some(uuid), entry.name, None, None, None, Some(play_time));
            }
        }
    }

    // 2. Scan world player files for any data files
    let scan_dirs = [
        base.join("world").join("players").join("data"),
        base.join("world").join("playerdata"),
    ];

    for dir in scan_dirs {
        if let Ok(entries) = fs::read_dir(dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.extension().and_then(|s| s.to_str()) == Some("dat") {
                    if let Some(file_stem) = path.file_stem().and_then(|s| s.to_str()) {
                        let uuid = file_stem.to_lowercase();
                        let play_time = if let Some(stats_file) = find_player_stats_file(&base, &uuid) {
                            read_play_time_from_stats(&stats_file)
                        } else {
                            0
                        };
                        upsert(Some(uuid.clone()), uuid, None, None, None, Some(play_time));
                    }
                }
            }
        }
    }

    // 3. Mark/Add from ops.json, whitelist.json, and banned-players.json without duplicating
    for op in &lists.ops {
        let cached_uuid = op.uuid.clone().or_else(|| find_uuid_in_usercache(&base, &op.name));
        upsert(cached_uuid, op.name.clone(), Some(true), None, None, None);
    }

    for wl in &lists.whitelist {
        let cached_uuid = wl.uuid.clone().or_else(|| find_uuid_in_usercache(&base, &wl.name));
        upsert(cached_uuid, wl.name.clone(), None, Some(true), None, None);
    }

    for ban in &lists.banned {
        let cached_uuid = ban.uuid.clone().or_else(|| find_uuid_in_usercache(&base, &ban.name));
        upsert(cached_uuid, ban.name.clone(), None, None, Some(true), None);
    }

    // Sort by play time descending
    players.sort_by(|a, b| b.play_time_seconds.cmp(&a.play_time_seconds));
    Ok(players)
}

fn read_play_time_from_stats(path: &Path) -> u64 {
    if let Ok(data) = fs::read_to_string(path) {
        if let Ok(json) = serde_json::from_str::<serde_json::Value>(&data) {
            if let Some(custom) = json.pointer("/stats/minecraft:custom") {
                if let Some(ticks) = custom.get("minecraft:play_time").or_else(|| custom.get("minecraft:total_world_time")) {
                    if let Some(t) = ticks.as_u64() {
                        return t / 20; // 20 ticks = 1 second
                    }
                }
            }
        }
    }
    0
}

#[command]
pub fn get_player_detailed_profile(
    server_dir: String,
    uuid: String,
    username: Option<String>,
) -> Result<PlayerDetailedProfile, String> {
    let base = PathBuf::from(&server_dir);
    let mut clean_uuid = uuid.trim().to_lowercase();
    let name = username.unwrap_or_else(|| clean_uuid.clone());

    if clean_uuid.is_empty() {
        if let Some(cached_uuid) = find_uuid_in_usercache(&base, &name) {
            clean_uuid = cached_uuid.to_lowercase();
        }
    }

    let lists = get_player_lists(server_dir.clone())?;
    let is_op = lists.ops.iter().any(|p| {
        (!clean_uuid.is_empty() && p.uuid.as_deref().map(|u| u.eq_ignore_ascii_case(&clean_uuid)).unwrap_or(false))
            || p.name.eq_ignore_ascii_case(&name)
    });
    let is_whitelisted = lists.whitelist.iter().any(|p| {
        (!clean_uuid.is_empty() && p.uuid.as_deref().map(|u| u.eq_ignore_ascii_case(&clean_uuid)).unwrap_or(false))
            || p.name.eq_ignore_ascii_case(&name)
    });
    let is_banned = lists.banned.iter().any(|p| {
        (!clean_uuid.is_empty() && p.uuid.as_deref().map(|u| u.eq_ignore_ascii_case(&clean_uuid)).unwrap_or(false))
            || p.name.eq_ignore_ascii_case(&name)
    });

    let mut profile = PlayerDetailedProfile {
        uuid: clean_uuid.clone(),
        name,
        is_op,
        is_whitelisted,
        is_banned,
        is_online: false,
        health: 20.0,
        max_health: 20.0,
        food_level: 20,
        xp_level: 0,
        xp_progress: 0.0,
        gamemode: "Survival".to_string(),
        x: 0.0,
        y: 64.0,
        z: 0.0,
        dimension: "Overworld".to_string(),
        spawn_x: None,
        spawn_y: None,
        spawn_z: None,
        spawn_dimension: None,
        inventory: Vec::new(),
        play_time_seconds: 0,
        blocks_mined: 0,
        blocks_placed: 0,
        mob_kills: 0,
        player_kills: 0,
        deaths: 0,
        distance_walked_km: 0.0,
        distance_sprinted_km: 0.0,
        distance_flown_km: 0.0,
        damage_dealt: 0,
        damage_taken: 0,
        jumps: 0,
        top_mined_blocks: Vec::new(),
    };

    // 1. Read NBT playerdata if exists
    if let Some(dat_path) = find_player_dat_file(&base, &clean_uuid) {
        if let Ok(Value::Compound(map)) = decompress_nbt_file(&dat_path) {
            profile.health = get_float(map.get("Health")).unwrap_or(20.0);
            profile.food_level = get_i32(map.get("foodLevel")).unwrap_or(20);
            profile.xp_level = get_i32(map.get("XpLevel")).unwrap_or(0);
            profile.xp_progress = get_float(map.get("XpP")).unwrap_or(0.0);

            let gamemode_id = get_i32(map.get("playerGameType")).unwrap_or(0);
            profile.gamemode = match gamemode_id {
                1 => "Creative".to_string(),
                2 => "Adventure".to_string(),
                3 => "Spectator".to_string(),
                _ => "Survival".to_string(),
            };

            // Position
            if let Some(Value::List(pos_list)) = map.get("Pos") {
                if pos_list.len() >= 3 {
                    profile.x = get_double(Some(&pos_list[0])).unwrap_or(0.0);
                    profile.y = get_double(Some(&pos_list[1])).unwrap_or(64.0);
                    profile.z = get_double(Some(&pos_list[2])).unwrap_or(0.0);
                }
            }

            // Dimension
            let raw_dim = get_string(map.get("Dimension")).unwrap_or_default();
            profile.dimension = if raw_dim.contains("the_nether") {
                "The Nether".to_string()
            } else if raw_dim.contains("the_end") {
                "The End".to_string()
            } else {
                "Overworld".to_string()
            };

            // Bed spawn
            profile.spawn_x = get_i32(map.get("SpawnX"));
            profile.spawn_y = get_i32(map.get("SpawnY"));
            profile.spawn_z = get_i32(map.get("SpawnZ"));
            profile.spawn_dimension = get_string(map.get("SpawnDimension"));

            // Inventory
            if let Some(Value::List(inv_list)) = map.get("Inventory") {
                for item_val in inv_list {
                    if let Value::Compound(item_map) = item_val {
                        let slot = get_i32(item_map.get("Slot")).unwrap_or(0) as i8;
                        let id = get_string(item_map.get("id")).unwrap_or_default();
                        let count = get_i32(item_map.get("count"))
                            .or_else(|| get_i32(item_map.get("Count")))
                            .unwrap_or(1);

                        if !id.is_empty() {
                            profile.inventory.push(InventoryItem {
                                slot,
                                id,
                                count,
                                display_name: None,
                            });
                        }
                    }
                }
            }
        }
    }

    // 2. Read stats JSON if exists
    if let Some(stats_path) = find_player_stats_file(&base, &clean_uuid) {
        if let Ok(data) = fs::read_to_string(stats_path) {
            if let Ok(json) = serde_json::from_str::<serde_json::Value>(&data) {
                if let Some(custom) = json.pointer("/stats/minecraft:custom") {
                    if let Some(t) = custom.get("minecraft:play_time").or_else(|| custom.get("minecraft:total_world_time")).and_then(|v| v.as_u64()) {
                        profile.play_time_seconds = t / 20;
                    }
                    if let Some(j) = custom.get("minecraft:jump").and_then(|v| v.as_u64()) {
                        profile.jumps = j;
                    }
                    if let Some(w) = custom.get("minecraft:walk_one_cm").and_then(|v| v.as_f64()) {
                        profile.distance_walked_km = (w / 100_000.0) as f32;
                    }
                    if let Some(s) = custom.get("minecraft:sprint_one_cm").and_then(|v| v.as_f64()) {
                        profile.distance_sprinted_km = (s / 100_000.0) as f32;
                    }
                    if let Some(f) = custom.get("minecraft:fly_one_cm").and_then(|v| v.as_f64()) {
                        profile.distance_flown_km = (f / 100_000.0) as f32;
                    }
                    if let Some(d) = custom.get("minecraft:deaths").and_then(|v| v.as_u64()) {
                        profile.deaths = d;
                    }
                    if let Some(k) = custom.get("minecraft:mob_kills").and_then(|v| v.as_u64()) {
                        profile.mob_kills = k;
                    }
                    if let Some(pk) = custom.get("minecraft:player_kills").and_then(|v| v.as_u64()) {
                        profile.player_kills = pk;
                    }
                    if let Some(dd) = custom.get("minecraft:damage_dealt").and_then(|v| v.as_u64()) {
                        profile.damage_dealt = dd;
                    }
                    if let Some(dt) = custom.get("minecraft:damage_taken").and_then(|v| v.as_u64()) {
                        profile.damage_taken = dt;
                    }
                }

                // Top mined blocks
                if let Some(mined) = json.pointer("/stats/minecraft:mined").and_then(|v| v.as_object()) {
                    let mut mined_list: Vec<(String, u64)> = mined
                        .iter()
                        .filter_map(|(k, v)| v.as_u64().map(|cnt| (k.replace("minecraft:", ""), cnt)))
                        .collect();
                    mined_list.sort_by(|a, b| b.1.cmp(&a.1));
                    profile.blocks_mined = mined_list.iter().map(|(_, c)| c).sum();
                    profile.top_mined_blocks = mined_list.into_iter().take(8).collect();
                }

                // Blocks placed
                if let Some(used) = json.pointer("/stats/minecraft:used").and_then(|v| v.as_object()) {
                    profile.blocks_placed = used.values().filter_map(|v| v.as_u64()).sum();
                }
            }
        }
    }

    Ok(profile)
}

#[command]
pub async fn execute_player_action(
    state: State<'_, Arc<ProcessManager>>,
    server_id: String,
    server_dir: String,
    action: String,
    username: String,
    is_running: bool,
) -> Result<(), String> {
    let clean_user = username.trim();
    if clean_user.is_empty() {
        return Err("Player username cannot be empty".to_string());
    }

    if is_running {
        let command_str = match action.as_str() {
            "op" => format!("op {}", clean_user),
            "deop" => format!("deop {}", clean_user),
            "whitelist_add" => format!("whitelist add {}", clean_user),
            "whitelist_remove" => format!("whitelist remove {}", clean_user),
            "ban" => format!("ban {}", clean_user),
            "pardon" => format!("pardon {}", clean_user),
            "kick" => format!("kick {} Kicked by server administrator", clean_user),
            "clear" => format!("clear {}", clean_user),
            _ => return Err("Unknown player action".to_string()),
        };

        let _ = state.send_command(&server_id, &command_str).await;
    } else {
        // Direct file modification when server is offline
        let base = PathBuf::from(&server_dir);
        let target_file = match action.as_str() {
            "whitelist_add" | "whitelist_remove" => base.join("whitelist.json"),
            "op" | "deop" => base.join("ops.json"),
            "ban" | "pardon" => base.join("banned-players.json"),
            "kick" | "clear" => return Ok(()), // Non-applicable when offline
            _ => return Err("Unknown action".to_string()),
        };

        let mut list: Vec<PlayerEntry> = read_json_list(target_file.clone());

        match action.as_str() {
            "whitelist_add" | "op" | "ban" => {
                if !list.iter().any(|p| p.name.eq_ignore_ascii_case(clean_user)) {
                    let resolved_uuid = find_uuid_in_usercache(&base, clean_user);
                    list.push(PlayerEntry {
                        name: clean_user.to_string(),
                        uuid: resolved_uuid,
                    });
                }
            }
            "whitelist_remove" | "deop" | "pardon" => {
                list.retain(|p| !p.name.eq_ignore_ascii_case(clean_user));
            }
            _ => {}
        }

        let serialized = serde_json::to_string_pretty(&list).map_err(|e| e.to_string())?;
        fs::write(target_file, serialized).map_err(|e| e.to_string())?;
    }

    Ok(())
}
