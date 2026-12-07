use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use chrono::Utc;
use flate2::read::GzDecoder;
use flate2::write::GzEncoder;
use flate2::Compression;
use serde::{Deserialize, Serialize};
use tauri::command;
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct WorldDimensionInfo {
    pub name: String,
    pub dimension_type: String, // "overworld", "nether", "the_end"
    pub relative_path: String,
    pub size_bytes: u64,
    pub formatted_size: String,
    pub region_count: usize,
    pub exists_on_disk: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct WorldInfo {
    pub previous_world: Option<(i64, String)>,
    pub name: String,
    pub display_name: String,
    pub is_active: bool,
    pub total_size_bytes: u64,
    pub formatted_size: String,
    pub last_modified: Option<i64>,
    pub seed: Option<String>,
    pub mc_version: Option<String>,
    pub data_version: Option<i32>,
    pub difficulty: Option<String>,
    pub gamemode: Option<String>,
    pub hardcore: bool,
    pub dimensions: Vec<WorldDimensionInfo>,
    pub force_upgrade: bool,
    pub erase_cache: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct WorldValidationResult {
    pub is_valid: bool,
    pub detected_name: String,
    pub has_level_dat: bool,
    pub has_region: bool,
    pub data_version: Option<i32>,
    pub mc_version: Option<String>,
    pub seed: Option<String>,
    pub size_bytes: u64,
    pub warning: Option<String>,
    pub error: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct WorldFlagsMap {
    #[serde(default)]
    pub flags: HashMap<String, WorldFlagEntry>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct WorldFlagEntry {
    pub force_upgrade: bool,
    pub erase_cache: bool,
}

pub struct LevelDatParsed {
    pub level_name: Option<String>,
    pub data_version: Option<i32>,
    pub mc_version: Option<String>,
    pub seed: Option<String>,
    pub gamemode: Option<String>,
    pub difficulty: Option<String>,
    pub hardcore: bool,
    pub last_played: Option<i64>,
}

fn format_bytes(bytes: u64) -> String {
    const KB: u64 = 1024;
    const MB: u64 = KB * 1024;
    const GB: u64 = MB * 1024;

    if bytes >= GB {
        format!("{:.2} GB", bytes as f64 / GB as f64)
    } else if bytes >= MB {
        format!("{:.1} MB", bytes as f64 / MB as f64)
    } else if bytes >= KB {
        format!("{:.1} KB", bytes as f64 / KB as f64)
    } else {
        format!("{} B", bytes)
    }
}

fn calculate_dir_size(path: &Path) -> u64 {
    let mut total = 0;
    if let Ok(entries) = fs::read_dir(path) {
        for entry in entries.flatten() {
            let p = entry.path();
            if p.is_file() {
                if let Ok(meta) = p.metadata() {
                    total += meta.len();
                }
            } else if p.is_dir() {
                total += calculate_dir_size(&p);
            }
        }
    }
    total
}

fn count_region_files(dir: &Path) -> usize {
    let mut count = 0;
    let candidates = [
        dir.join("region"),
        dir.join("DIM-1").join("region"),
        dir.join("DIM1").join("region"),
        dir.to_path_buf(),
    ];
    for c in &candidates {
        if let Ok(entries) = fs::read_dir(c) {
            for entry in entries.flatten() {
                if let Some(ext) = entry.path().extension() {
                    if ext == "mca" {
                        count += 1;
                    }
                }
            }
        }
    }
    count
}

fn parse_level_dat_bytes(bytes: &[u8]) -> Option<LevelDatParsed> {
    let decompressed = if bytes.starts_with(&[0x1f, 0x8b]) {
        let mut decoder = GzDecoder::new(bytes);
        let mut buf = Vec::new();
        decoder.read_to_end(&mut buf).ok()?;
        buf
    } else {
        bytes.to_vec()
    };

    let nbt_val: fastnbt::Value = fastnbt::from_bytes(&decompressed).ok()?;

    let data_map = match &nbt_val {
        fastnbt::Value::Compound(root) => {
            if let Some(fastnbt::Value::Compound(d)) = root.get("Data") {
                Some(d)
            } else {
                Some(root)
            }
        }
        _ => None,
    }?;

    let level_name = data_map.get("LevelName").and_then(|v| match v {
        fastnbt::Value::String(s) => Some(s.clone()),
        _ => None,
    });

    let data_version = data_map.get("DataVersion").and_then(|v| match v {
        fastnbt::Value::Int(i) => Some(*i),
        _ => None,
    });

    let mc_version = data_map.get("Version").and_then(|v| match v {
        fastnbt::Value::Compound(c) => c.get("Name").and_then(|nv| match nv {
            fastnbt::Value::String(s) => Some(s.clone()),
            _ => None,
        }),
        _ => None,
    });

    let seed = data_map
        .get("WorldGenSettings")
        .and_then(|v| match v {
            fastnbt::Value::Compound(c) => c.get("seed").and_then(|sv| match sv {
                fastnbt::Value::Long(l) => Some(l.to_string()),
                fastnbt::Value::Int(i) => Some(i.to_string()),
                _ => None,
            }),
            _ => None,
        })
        .or_else(|| {
            data_map.get("RandomSeed").and_then(|v| match v {
                fastnbt::Value::Long(l) => Some(l.to_string()),
                fastnbt::Value::Int(i) => Some(i.to_string()),
                _ => None,
            })
        });

    let gamemode = data_map.get("GameType").and_then(|v| match v {
        fastnbt::Value::Int(i) => match i {
            0 => Some("Survival".to_string()),
            1 => Some("Creative".to_string()),
            2 => Some("Adventure".to_string()),
            3 => Some("Spectator".to_string()),
            _ => None,
        },
        _ => None,
    });

    let difficulty = data_map.get("Difficulty").and_then(|v| match v {
        fastnbt::Value::Byte(b) => match b {
            0 => Some("Peaceful".to_string()),
            1 => Some("Easy".to_string()),
            2 => Some("Normal".to_string()),
            3 => Some("Hard".to_string()),
            _ => None,
        },
        fastnbt::Value::Int(i) => match i {
            0 => Some("Peaceful".to_string()),
            1 => Some("Easy".to_string()),
            2 => Some("Normal".to_string()),
            3 => Some("Hard".to_string()),
            _ => None,
        },
        _ => None,
    });

    let hardcore = data_map.get("hardcore").map_or(false, |v| match v {
        fastnbt::Value::Byte(b) => *b != 0,
        _ => false,
    });

    let last_played = data_map.get("LastPlayed").and_then(|v| match v {
        fastnbt::Value::Long(l) => Some(*l),
        _ => None,
    });

    Some(LevelDatParsed {
        level_name,
        data_version,
        mc_version,
        seed,
        gamemode,
        difficulty,
        hardcore,
        last_played,
    })
}

fn read_level_dat(dir: &Path) -> Option<LevelDatParsed> {
    let p = dir.join("level.dat");
    if p.exists() {
        if let Ok(bytes) = fs::read(&p) {
            return parse_level_dat_bytes(&bytes);
        }
    }
    let p_old = dir.join("level.dat_old");
    if p_old.exists() {
        if let Ok(bytes) = fs::read(&p_old) {
            return parse_level_dat_bytes(&bytes);
        }
    }
    None
}

fn load_world_flags(server_dir: &Path) -> WorldFlagsMap {
    let path = server_dir.join("uvarnia_world_flags.json");
    if let Ok(content) = fs::read_to_string(path) {
        if let Ok(map) = serde_json::from_str(&content) {
            return map;
        }
    }
    WorldFlagsMap::default()
}

fn save_world_flags(server_dir: &Path, flags: &WorldFlagsMap) -> Result<(), String> {
    let path = server_dir.join("uvarnia_world_flags.json");
    let serialized = serde_json::to_string_pretty(flags).map_err(|e| e.to_string())?;
    fs::write(path, serialized).map_err(|e| e.to_string())
}

fn rand_seed() -> i64 {
    use std::time::SystemTime;
    let t = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    (t ^ (t >> 32)) as i64
}

fn write_new_level_dat(
    dir: &Path,
    name: &str,
    seed_str: Option<&str>,
    generator_name: &str,
    generator_settings: Option<&str>,
    difficulty_str: Option<&str>,
    hardcore: bool,
    structures: bool,
) -> Result<(), String> {
    let seed: i64 = match seed_str {
        Some(s) if !s.trim().is_empty() => s.trim().parse::<i64>().unwrap_or_else(|_| {
            let mut hasher = std::collections::hash_map::DefaultHasher::new();
            use std::hash::{Hash, Hasher};
            s.hash(&mut hasher);
            hasher.finish() as i64
        }),
        _ => rand_seed(),
    };

    let diff_byte: i8 = match difficulty_str.map(|s| s.to_lowercase()).as_deref() {
        Some("peaceful") => 0,
        Some("easy") => 1,
        Some("normal") => 2,
        Some("hard") => 3,
        _ => 2,
    };

    let now_ms = Utc::now().timestamp_millis();

    #[derive(Serialize)]
    struct LevelDataCompound<'a> {
        #[serde(rename = "LevelName")]
        level_name: &'a str,
        #[serde(rename = "generatorName")]
        generator_name: &'a str,
        #[serde(rename = "generatorOptions")]
        generator_options: Option<&'a str>,
        #[serde(rename = "GameType")]
        game_type: i32,
        #[serde(rename = "Difficulty")]
        difficulty: i8,
        #[serde(rename = "DifficultyLocked")]
        difficulty_locked: i8,
        #[serde(rename = "hardcore")]
        hardcore: i8,
        #[serde(rename = "MapFeatures")]
        map_features: i8,
        #[serde(rename = "RandomSeed")]
        random_seed: i64,
        #[serde(rename = "SpawnX")]
        spawn_x: i32,
        #[serde(rename = "SpawnY")]
        spawn_y: i32,
        #[serde(rename = "SpawnZ")]
        spawn_z: i32,
        #[serde(rename = "version")]
        version: i32,
        #[serde(rename = "DataVersion")]
        data_version: i32,
        #[serde(rename = "LastPlayed")]
        last_played: i64,
    }

    #[derive(Serialize)]
    struct LevelRoot<'a> {
        #[serde(rename = "Data")]
        data: LevelDataCompound<'a>,
    }

    let root = LevelRoot {
        data: LevelDataCompound {
            level_name: name,
            generator_name,
            generator_options: generator_settings,
            game_type: 0,
            difficulty: diff_byte,
            difficulty_locked: 0,
            hardcore: if hardcore { 1 } else { 0 },
            map_features: if structures { 1 } else { 0 },
            random_seed: seed,
            spawn_x: 0,
            spawn_y: 64,
            spawn_z: 0,
            version: 19133,
            data_version: 3953,
            last_played: now_ms,
        },
    };

    let nbt_bytes = fastnbt::to_bytes(&root).map_err(|e| format!("NBT serialize error: {}", e))?;

    let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
    encoder
        .write_all(&nbt_bytes)
        .map_err(|e| format!("Gzip error: {}", e))?;
    let compressed = encoder
        .finish()
        .map_err(|e| format!("Gzip finish error: {}", e))?;

    let target_file = dir.join("level.dat");
    fs::write(target_file, compressed).map_err(|e| format!("Write level.dat error: {}", e))?;
    Ok(())
}

fn zip_directory_recursive(
    dir_to_zip: &Path,
    zip_prefix: &str,
    writer: &mut ZipWriter<File>,
    options: SimpleFileOptions,
) -> Result<(), String> {
    if !dir_to_zip.exists() {
        return Ok(());
    }
    let entries = fs::read_dir(dir_to_zip).map_err(|e| e.to_string())?;
    for entry in entries.flatten() {
        let path = entry.path();
        let file_name = path.file_name().unwrap().to_string_lossy();
        let entry_name = if zip_prefix.is_empty() {
            file_name.to_string()
        } else {
            format!("{}/{}", zip_prefix, file_name)
        };

        if path.is_file() {
            if file_name == "session.lock" {
                continue;
            }
            writer
                .start_file(entry_name.as_str(), options)
                .map_err(|e| e.to_string())?;
            let mut f = File::open(&path).map_err(|e| e.to_string())?;
            let mut buf = Vec::new();
            f.read_to_end(&mut buf).map_err(|e| e.to_string())?;
            writer.write_all(&buf).map_err(|e| e.to_string())?;
        } else if path.is_dir() {
            writer
                .add_directory(&format!("{}/", entry_name), options)
                .map_err(|e| e.to_string())?;
            zip_directory_recursive(&path, &entry_name, writer, options)?;
        }
    }
    Ok(())
}

#[command]
pub fn list_worlds(server_dir: String) -> Result<Vec<WorldInfo>, String> {
    let base = PathBuf::from(&server_dir);
    if !base.exists() {
        return Err("Server directory does not exist".to_string());
    }

    // Read active level-name from server.properties
    let props_path = base.join("server.properties");
    let mut active_level_name = "world".to_string();
    if let Ok(content) = fs::read_to_string(&props_path) {
        for line in content.lines() {
            let trimmed = line.trim();
            if let Some((k, v)) = trimmed.split_once('=') {
                if k.trim() == "level-name" {
                    let val = v.trim();
                    if !val.is_empty() {
                        active_level_name = val.to_string();
                    }
                }
            }
        }
    }

    let flags_map = load_world_flags(&base);

    let ignored_folders = [
        "logs", "crash-reports", "plugins", "mods", "config", "cache",
        "libraries", "versions", ".paper", ".fabric", "run", "tmp", "runtimes",
        "backups",
    ];

    let mut detected_worlds: HashMap<String, PathBuf> = HashMap::new();

    // 1. Ensure the active world folder is registered
    let active_dir = base.join(&active_level_name);
    detected_worlds.insert(active_level_name.clone(), active_dir);

    // 2. Scan all subdirectories in server_dir to find worlds
    if let Ok(entries) = fs::read_dir(&base) {
        for entry in entries.flatten() {
            let p = entry.path();
            if p.is_dir() {
                if let Some(folder_name) = p.file_stem().and_then(|s| s.to_str()) {
                    let lower = folder_name.to_lowercase();
                    if ignored_folders.contains(&lower.as_str()) {
                        continue;
                    }

                    // Avoid registering dimension sub-folders (like world_nether) as independent worlds if parent exists
                    if lower.ends_with("_nether") || lower.ends_with("_the_end") {
                        continue;
                    }

                    // Check if it looks like a Minecraft world
                    let is_world = p.join("level.dat").exists()
                        || p.join("level.dat_old").exists()
                        || p.join("region").exists()
                        || p.join("dimensions").exists()
                        || p.join("DIM-1").exists()
                        || p.join("DIM1").exists()
                        || p.join("data").exists();

                    if is_world {
                        detected_worlds.entry(folder_name.to_string()).or_insert(p);
                    }
                }
            }
        }
    }

    let mut result = Vec::new();

    for (name, dir) in detected_worlds {
        let is_active = name == active_level_name;
        let mut dimensions = Vec::new();

        let parsed = read_level_dat(&dir);

        // --- 1. OVERWORLD ---
        let overworld_exists = dir.exists();
        let overworld_size = if overworld_exists { calculate_dir_size(&dir) } else { 0 };
        let overworld_regions = if overworld_exists { count_region_files(&dir) } else { 0 };

        dimensions.push(WorldDimensionInfo {
            name: "Overworld".to_string(),
            dimension_type: "overworld".to_string(),
            relative_path: name.clone(),
            size_bytes: overworld_size,
            formatted_size: if overworld_exists { format_bytes(overworld_size) } else { "Non généré".to_string() },
            region_count: overworld_regions,
            exists_on_disk: overworld_exists,
        });

        // --- 2. NETHER ---
        // Candidates: Paper: base/{world}_nether, Vanilla: {world}/DIM-1, Modern Paper: {world}/dimensions/minecraft/the_nether
        let legacy_nether = base.join(format!("{}_nether", name));
        let vanilla_nether = dir.join("DIM-1");
        let modern_nether = dir.join("dimensions").join("minecraft").join("the_nether");

        let (nether_path, nether_rel, nether_exists) = if legacy_nether.exists() {
            (legacy_nether.clone(), format!("{}_nether", name), true)
        } else if vanilla_nether.exists() {
            (vanilla_nether.clone(), format!("{}/DIM-1", name), true)
        } else if modern_nether.exists() {
            (modern_nether.clone(), format!("{}/dimensions/minecraft/the_nether", name), true)
        } else {
            // Default expected path for Bukkit/Paper servers
            (legacy_nether.clone(), format!("{}_nether", name), false)
        };

        let nether_size = if nether_exists { calculate_dir_size(&nether_path) } else { 0 };
        let nether_regions = if nether_exists { count_region_files(&nether_path) } else { 0 };

        dimensions.push(WorldDimensionInfo {
            name: "Nether".to_string(),
            dimension_type: "nether".to_string(),
            relative_path: nether_rel,
            size_bytes: nether_size,
            formatted_size: if nether_exists { format_bytes(nether_size) } else { "Non généré".to_string() },
            region_count: nether_regions,
            exists_on_disk: nether_exists,
        });

        // --- 3. THE END ---
        // Candidates: Paper: base/{world}_the_end, Vanilla: {world}/DIM1, Modern Paper: {world}/dimensions/minecraft/the_end
        let legacy_end = base.join(format!("{}_the_end", name));
        let vanilla_end = dir.join("DIM1");
        let modern_end = dir.join("dimensions").join("minecraft").join("the_end");

        let (end_path, end_rel, end_exists) = if legacy_end.exists() {
            (legacy_end.clone(), format!("{}_the_end", name), true)
        } else if vanilla_end.exists() {
            (vanilla_end.clone(), format!("{}/DIM1", name), true)
        } else if modern_end.exists() {
            (modern_end.clone(), format!("{}/dimensions/minecraft/the_end", name), true)
        } else {
            // Default expected path for Bukkit/Paper servers
            (legacy_end.clone(), format!("{}_the_end", name), false)
        };

        let end_size = if end_exists { calculate_dir_size(&end_path) } else { 0 };
        let end_regions = if end_exists { count_region_files(&end_path) } else { 0 };

        dimensions.push(WorldDimensionInfo {
            name: "The End".to_string(),
            dimension_type: "the_end".to_string(),
            relative_path: end_rel,
            size_bytes: end_size,
            formatted_size: if end_exists { format_bytes(end_size) } else { "Non généré".to_string() },
            region_count: end_regions,
            exists_on_disk: end_exists,
        });

        let total_size: u64 = dimensions.iter().map(|d| d.size_bytes).sum();

        let last_mod = dir.metadata().ok().and_then(|m| m.modified().ok()).map(|t| {
            t.duration_since(std::time::UNIX_EPOCH)
                .unwrap_or_default()
                .as_millis() as i64
        });

        let world_flag = flags_map.flags.get(&name).cloned().unwrap_or_default();

        let display_name = parsed
            .as_ref()
            .and_then(|p| p.level_name.clone())
            .unwrap_or_else(|| name.clone());

        result.push(WorldInfo {
            name: name.clone(),
            display_name,
            previous_world: previous_world_info(&base, &name),
            is_active,
            total_size_bytes: total_size,
            formatted_size: format_bytes(total_size),
            last_modified: parsed.as_ref().and_then(|p| p.last_played).or(last_mod),
            seed: parsed.as_ref().and_then(|p| p.seed.clone()),
            mc_version: parsed.as_ref().and_then(|p| p.mc_version.clone()),
            data_version: parsed.as_ref().and_then(|p| p.data_version),
            difficulty: parsed.as_ref().and_then(|p| p.difficulty.clone()),
            gamemode: parsed.as_ref().and_then(|p| p.gamemode.clone()),
            hardcore: parsed.as_ref().map_or(false, |p| p.hardcore),
            dimensions,
            force_upgrade: world_flag.force_upgrade,
            erase_cache: world_flag.erase_cache,
        });
    }

    result.sort_by(|a, b| b.is_active.cmp(&a.is_active).then(a.name.cmp(&b.name)));
    Ok(result)
}

#[command]
pub fn set_active_world(server_dir: String, world_name: String) -> Result<(), String> {
    let clean = world_name.trim();
    if clean.is_empty() {
        return Err("World name cannot be empty".to_string());
    }

    let props_path = PathBuf::from(&server_dir).join("server.properties");
    let mut lines = Vec::new();
    let mut found = false;

    if props_path.exists() {
        let content = fs::read_to_string(&props_path).map_err(|e| e.to_string())?;
        for line in content.lines() {
            if let Some((k, _)) = line.split_once('=') {
                if k.trim() == "level-name" {
                    lines.push(format!("level-name={}", clean));
                    found = true;
                    continue;
                }
            }
            lines.push(line.to_string());
        }
    }

    if !found {
        lines.push(format!("level-name={}", clean));
    }

    fs::write(props_path, lines.join("\n")).map_err(|e| e.to_string())
}

#[command]
pub fn set_world_flags(
    server_dir: String,
    world_name: String,
    force_upgrade: bool,
    erase_cache: bool,
) -> Result<(), String> {
    let base = PathBuf::from(&server_dir);
    let mut flags_map = load_world_flags(&base);

    flags_map.flags.insert(
        world_name,
        WorldFlagEntry {
            force_upgrade,
            erase_cache,
        },
    );

    save_world_flags(&base, &flags_map)
}

#[command]
pub fn create_new_world(
    server_dir: String,
    world_name: String,
    seed: Option<String>,
    world_type: Option<String>,
    difficulty: Option<String>,
    hardcore: Option<bool>,
    generate_structures: Option<bool>,
    bonus_chest: Option<bool>,
    spawn_monsters: Option<bool>,
    spawn_animals: Option<bool>,
    spawn_npcs: Option<bool>,
    generator_settings: Option<String>,
    view_distance: Option<i32>,
    set_active: bool,
) -> Result<(), String> {
    let clean_name = world_name.trim();
    if clean_name.is_empty() {
        return Err("Le nom du monde ne peut pas être vide".to_string());
    }

    if clean_name.contains('/') || clean_name.contains('\\') || clean_name.contains("..") {
        return Err("Caractères non autorisés dans le nom du monde".to_string());
    }

    let base = PathBuf::from(&server_dir);
    let world_dir = base.join(clean_name);
    if world_dir.exists() {
        return Err(format!("Un dossier de monde nommé '{}' existe déjà", clean_name));
    }

    // 1. Physically create world directory and essential folders
    fs::create_dir_all(&world_dir).map_err(|e| format!("Erreur création dossier monde: {}", e))?;
    fs::create_dir_all(world_dir.join("region")).map_err(|e| e.to_string())?;
    fs::create_dir_all(world_dir.join("data")).map_err(|e| e.to_string())?;

    // Determine Minecraft generatorName and generator-settings
    let raw_type = world_type.as_deref().unwrap_or("normal");
    let (gen_name, level_type_prop, effective_settings) = match raw_type {
        "void" => (
            "minecraft:flat",
            "minecraft:flat",
            Some("minecraft:air;minecraft:the_void".to_string()),
        ),
        "flat" => (
            "minecraft:flat",
            "minecraft:flat",
            generator_settings.clone(),
        ),
        "large_biomes" => (
            "minecraft:large_biomes",
            "minecraft:large_biomes",
            generator_settings.clone(),
        ),
        "amplified" => (
            "minecraft:amplified",
            "minecraft:amplified",
            generator_settings.clone(),
        ),
        "the_nether" | "nether" => (
            "minecraft:the_nether",
            "minecraft:the_nether",
            generator_settings.clone(),
        ),
        "the_end" | "end" => (
            "minecraft:the_end",
            "minecraft:the_end",
            generator_settings.clone(),
        ),
        "single_biome" => (
            "minecraft:single_biome_surface",
            "minecraft:single_biome_surface",
            generator_settings.clone(),
        ),
        _ => (
            "minecraft:normal",
            "minecraft:normal",
            generator_settings.clone(),
        ),
    };

    // If Nether or End requested, create their dimension directories too
    if raw_type == "the_nether" || raw_type == "nether" {
        let _ = fs::create_dir_all(world_dir.join("DIM-1").join("region"));
        let _ = fs::create_dir_all(base.join(format!("{}_nether", clean_name)).join("region"));
    } else if raw_type == "the_end" || raw_type == "end" {
        let _ = fs::create_dir_all(world_dir.join("DIM1").join("region"));
        let _ = fs::create_dir_all(base.join(format!("{}_the_end", clean_name)).join("region"));
    }

    let is_hardcore = hardcore.unwrap_or(false);
    let with_structures = if raw_type == "void" {
        false
    } else {
        generate_structures.unwrap_or(true)
    };

    // 2. Generate and write valid level.dat
    write_new_level_dat(
        &world_dir,
        clean_name,
        seed.as_deref(),
        gen_name,
        effective_settings.as_deref(),
        difficulty.as_deref(),
        is_hardcore,
        with_structures,
    )?;

    // 3. Update server.properties
    let props_path = base.join("server.properties");
    let mut props: HashMap<String, String> = HashMap::new();

    if props_path.exists() {
        if let Ok(content) = fs::read_to_string(&props_path) {
            for line in content.lines() {
                let trimmed = line.trim();
                if trimmed.starts_with('#') || trimmed.is_empty() {
                    continue;
                }
                if let Some((k, v)) = trimmed.split_once('=') {
                    props.insert(k.trim().to_string(), v.trim().to_string());
                }
            }
        }
    }

    if set_active {
        props.insert("level-name".to_string(), clean_name.to_string());
        props.insert("level-type".to_string(), level_type_prop.to_string());

        if let Some(s) = &seed {
            if !s.trim().is_empty() {
                props.insert("level-seed".to_string(), s.trim().to_string());
            }
        }

        if let Some(diff) = &difficulty {
            props.insert("difficulty".to_string(), diff.trim().to_lowercase());
        }

        props.insert("hardcore".to_string(), is_hardcore.to_string());
        props.insert("generate-structures".to_string(), with_structures.to_string());

        if let Some(bc) = bonus_chest {
            props.insert("bonus-chest".to_string(), bc.to_string());
        }

        if let Some(sm) = spawn_monsters {
            props.insert("spawn-monsters".to_string(), sm.to_string());
        }

        if let Some(sa) = spawn_animals {
            props.insert("spawn-animals".to_string(), sa.to_string());
        }

        if let Some(sn) = spawn_npcs {
            props.insert("spawn-npcs".to_string(), sn.to_string());
        }

        if let Some(vd) = view_distance {
            props.insert("view-distance".to_string(), vd.to_string());
        }

        if let Some(es) = &effective_settings {
            if !es.trim().is_empty() {
                props.insert("generator-settings".to_string(), es.trim().to_string());
            }
        }

        let mut buffer = String::from("# Minecraft Server Properties\n# Updated by UvarniaHost World Manager\n");
        for (k, v) in props {
            buffer.push_str(&format!("{}={}\n", k, v));
        }

        fs::write(props_path, buffer).map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[command]
pub fn reset_dimension(
    server_dir: String,
    world_name: String,
    dimension_type: String,
) -> Result<(), String> {
    let clean = world_name.trim();
    if clean.is_empty() || clean.contains('/') || clean.contains('\\') || clean.contains("..") {
        return Err("Nom de monde invalide".to_string());
    }

    let base = PathBuf::from(&server_dir);
    let world_dir = base.join(clean);

    let candidates = match dimension_type.to_lowercase().as_str() {
        "nether" => vec![
            base.join(format!("{}_nether", clean)),
            world_dir.join("DIM-1"),
            world_dir.join("dimensions").join("minecraft").join("the_nether"),
        ],
        "the_end" | "end" => vec![
            base.join(format!("{}_the_end", clean)),
            world_dir.join("DIM1"),
            world_dir.join("dimensions").join("minecraft").join("the_end"),
        ],
        "overworld" => vec![
            world_dir.clone(),
        ],
        _ => return Err(format!("Dimension inconnue: {}", dimension_type)),
    };

    let mut reset_done = false;

    for target in candidates {
        if target.exists() {
            if dimension_type.to_lowercase() == "overworld" {
                let region = target.join("region");
                if region.exists() { let _ = fs::remove_dir_all(&region); }
                let entities = target.join("entities");
                if entities.exists() { let _ = fs::remove_dir_all(&entities); }
                let poi = target.join("poi");
                if poi.exists() { let _ = fs::remove_dir_all(&poi); }
                reset_done = true;
            } else {
                let region = target.join("region");
                let dim_region = target.join("DIM-1").join("region");
                let dim1_region = target.join("DIM1").join("region");

                if region.exists() { let _ = fs::remove_dir_all(&region); }
                if dim_region.exists() { let _ = fs::remove_dir_all(&dim_region); }
                if dim1_region.exists() { let _ = fs::remove_dir_all(&dim1_region); }

                let poi = target.join("poi");
                if poi.exists() { let _ = fs::remove_dir_all(&poi); }
                let entities = target.join("entities");
                if entities.exists() { let _ = fs::remove_dir_all(&entities); }
                reset_done = true;
            }
        }
    }

    if !reset_done {
        return Err(format!("Aucune donnée trouvée sur le disque pour la dimension '{}'", dimension_type));
    }

    Ok(())
}

#[command]
pub fn export_dimension_zip(
    server_dir: String,
    world_name: String,
    dimension_type: String,
) -> Result<String, String> {
    let clean = world_name.trim();
    if clean.is_empty() || clean.contains('/') || clean.contains('\\') || clean.contains("..") {
        return Err("Nom de monde invalide".to_string());
    }

    let base = PathBuf::from(&server_dir);
    let world_dir = base.join(clean);

    let (target_dir, label) = match dimension_type.to_lowercase().as_str() {
        "nether" => {
            let legacy = base.join(format!("{}_nether", clean));
            let vanilla = world_dir.join("DIM-1");
            let modern = world_dir.join("dimensions").join("minecraft").join("the_nether");
            if legacy.exists() { (legacy, "Nether") }
            else if vanilla.exists() { (vanilla, "Nether") }
            else if modern.exists() { (modern, "Nether") }
            else { return Err("Le dossier du Nether n'existe pas encore sur le disque".to_string()); }
        }
        "the_end" | "end" => {
            let legacy = base.join(format!("{}_the_end", clean));
            let vanilla = world_dir.join("DIM1");
            let modern = world_dir.join("dimensions").join("minecraft").join("the_end");
            if legacy.exists() { (legacy, "TheEnd") }
            else if vanilla.exists() { (vanilla, "TheEnd") }
            else if modern.exists() { (modern, "TheEnd") }
            else { return Err("Le dossier de l'End n'existe pas encore sur le disque".to_string()); }
        }
        "overworld" => {
            if !world_dir.exists() {
                return Err("Le dossier de l'Overworld n'existe pas sur le disque".to_string());
            }
            (world_dir.clone(), "Overworld")
        }
        _ => return Err(format!("Type de dimension inconnu: {}", dimension_type)),
    };

    let downloads = dirs::download_dir().unwrap_or_else(|| base.join("backups"));
    fs::create_dir_all(&downloads).map_err(|e| e.to_string())?;

    let timestamp = Utc::now().format("%Y%m%d_%H%M%S");
    let zip_filename = format!("{}_{}_{}.zip", clean, label, timestamp);
    let zip_dest = downloads.join(&zip_filename);

    let zip_file = File::create(&zip_dest).map_err(|e| format!("Erreur création ZIP: {}", e))?;
    let mut zip_writer = ZipWriter::new(zip_file);
    let options = SimpleFileOptions::default()
        .compression_method(CompressionMethod::Deflated)
        .unix_permissions(0o755);

    zip_directory_recursive(&target_dir, "", &mut zip_writer, options)?;
    zip_writer.finish().map_err(|e| format!("Erreur finalisation ZIP: {}", e))?;

    Ok(zip_dest.to_string_lossy().to_string())
}

#[command]
pub fn delete_dimension(
    server_dir: String,
    world_name: String,
    dimension_type: String,
) -> Result<(), String> {
    let clean = world_name.trim();
    if clean.is_empty() || clean.contains('/') || clean.contains('\\') || clean.contains("..") {
        return Err("Nom de monde invalide".to_string());
    }

    let base = PathBuf::from(&server_dir);
    let world_dir = base.join(clean);

    let candidates = match dimension_type.to_lowercase().as_str() {
        "nether" => vec![
            base.join(format!("{}_nether", clean)),
            world_dir.join("DIM-1"),
            world_dir.join("dimensions").join("minecraft").join("the_nether"),
        ],
        "the_end" | "end" => vec![
            base.join(format!("{}_the_end", clean)),
            world_dir.join("DIM1"),
            world_dir.join("dimensions").join("minecraft").join("the_end"),
        ],
        _ => return Err("Impossible de supprimer l'Overworld via cette commande; utilisez la suppression de monde".to_string()),
    };

    let mut deleted = false;
    for c in candidates {
        if c.exists() {
            let _ = fs::remove_dir_all(c);
            deleted = true;
        }
    }

    if !deleted {
        return Err(format!("Aucun dossier à supprimer pour la dimension '{}'", dimension_type));
    }

    Ok(())
}

#[command]
pub fn delete_world(
    server_dir: String,
    world_name: String,
    delete_dimensions: bool,
) -> Result<(), String> {
    let clean = world_name.trim();
    if clean.is_empty() || clean.contains('/') || clean.contains('\\') || clean.contains("..") {
        return Err("Nom de monde invalide".to_string());
    }

    let base = PathBuf::from(&server_dir);
    let world_dir = base.join(clean);

    if world_dir.exists() {
        fs::remove_dir_all(&world_dir).map_err(|e| format!("Erreur suppression monde: {}", e))?;
    }

    if delete_dimensions {
        let nether = base.join(format!("{}_nether", clean));
        if nether.exists() {
            let _ = fs::remove_dir_all(nether);
        }
        let the_end = base.join(format!("{}_the_end", clean));
        if the_end.exists() {
            let _ = fs::remove_dir_all(the_end);
        }
    }

    Ok(())
}

#[command]
pub fn export_world_zip(server_dir: String, world_name: String) -> Result<String, String> {
    let clean = world_name.trim();
    if clean.is_empty() || clean.contains('/') || clean.contains('\\') || clean.contains("..") {
        return Err("Nom de monde invalide".to_string());
    }

    let base = PathBuf::from(&server_dir);
    let world_dir = base.join(clean);

    if !world_dir.exists() {
        return Err(format!("Le dossier du monde '{}' n'existe pas", clean));
    }

    let downloads = dirs::download_dir().unwrap_or_else(|| base.join("backups"));
    fs::create_dir_all(&downloads).map_err(|e| e.to_string())?;

    let timestamp = Utc::now().format("%Y%m%d_%H%M%S");
    let zip_filename = format!("World_{}_{}.zip", clean, timestamp);
    let zip_dest = downloads.join(&zip_filename);

    let zip_file = File::create(&zip_dest).map_err(|e| format!("Erreur création ZIP: {}", e))?;
    let mut zip_writer = ZipWriter::new(zip_file);
    let options = SimpleFileOptions::default()
        .compression_method(CompressionMethod::Deflated)
        .unix_permissions(0o755);

    zip_directory_recursive(&world_dir, "", &mut zip_writer, options)?;

    // If separate dimension folders exist (Paper legacy), include them in the archive
    let nether_dir = base.join(format!("{}_nether", clean));
    if nether_dir.exists() {
        let _ = zip_writer.add_directory(format!("{}_nether/", clean), options);
        let _ = zip_directory_recursive(&nether_dir, &format!("{}_nether", clean), &mut zip_writer, options);
    }

    let end_dir = base.join(format!("{}_the_end", clean));
    if end_dir.exists() {
        let _ = zip_writer.add_directory(format!("{}_the_end/", clean), options);
        let _ = zip_directory_recursive(&end_dir, &format!("{}_the_end", clean), &mut zip_writer, options);
    }

    zip_writer.finish().map_err(|e| format!("Erreur finalisation ZIP: {}", e))?;

    Ok(zip_dest.to_string_lossy().to_string())
}

#[command]
pub fn validate_world_archive(zip_path: String) -> Result<WorldValidationResult, String> {
    let path = PathBuf::from(&zip_path);
    if !path.exists() {
        return Err("Archive introuvable".to_string());
    }

    let file_meta = fs::metadata(&path).map_err(|e| e.to_string())?;
    let file = File::open(&path).map_err(|e| format!("Erreur ouverture fichier: {}", e))?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("Archive ZIP invalide: {}", e))?;

    let mut has_level_dat = false;
    let mut has_region = false;
    let mut level_dat_bytes: Option<Vec<u8>> = None;
    let mut detected_name = path
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "imported_world".to_string());

    for i in 0..archive.len() {
        let mut entry = match archive.by_index(i) {
            Ok(e) => e,
            Err(_) => continue,
        };

        let entry_name = entry.name().to_string();

        if entry_name.ends_with("level.dat") {
            has_level_dat = true;
            let mut buf = Vec::new();
            if entry.read_to_end(&mut buf).is_ok() {
                level_dat_bytes = Some(buf);
            }
        }

        if entry_name.contains("/region/") || entry_name.starts_with("region/") || entry_name.ends_with(".mca") {
            has_region = true;
        }
    }

    if !has_level_dat && !has_region {
        return Ok(WorldValidationResult {
            is_valid: false,
            detected_name,
            has_level_dat: false,
            has_region: false,
            data_version: None,
            mc_version: None,
            seed: None,
            size_bytes: file_meta.len(),
            warning: None,
            error: Some("Ce fichier ne semble pas être un monde Minecraft valide. Aucun fichier 'level.dat' ni région de chunk n'a été détecté.".to_string()),
        });
    }

    let mut parsed_info: Option<LevelDatParsed> = None;
    if let Some(bytes) = level_dat_bytes {
        parsed_info = parse_level_dat_bytes(&bytes);
    }

    if let Some(ref p) = parsed_info {
        if let Some(ref name) = p.level_name {
            if !name.trim().is_empty() {
                detected_name = name.clone();
            }
        }
    }

    let mut warning: Option<String> = None;
    if !has_region {
        warning = Some("Attention : aucun fichier de région (.mca) n'a été détecté dans l'archive. Le monde risque de générer un terrain vierge.".to_string());
    }

    Ok(WorldValidationResult {
        is_valid: true,
        detected_name,
        has_level_dat,
        has_region,
        data_version: parsed_info.as_ref().and_then(|p| p.data_version),
        mc_version: parsed_info.as_ref().and_then(|p| p.mc_version.clone()),
        seed: parsed_info.as_ref().and_then(|p| p.seed.clone()),
        size_bytes: file_meta.len(),
        warning,
        error: None,
    })
}

static WORLD_SWAP: std::sync::Mutex<()> = std::sync::Mutex::new(());

fn backup_path(base: &Path, name: &str) -> PathBuf {
    base.join(".previous-worlds").join(name)
}

fn previous_world_info(base: &Path, name: &str) -> Option<(i64, String)> {
    let backup = backup_path(base, name);
    let metadata = fs::metadata(&backup).ok()?;
    let date = metadata.modified().ok()?.duration_since(std::time::UNIX_EPOCH).ok()?;
    Some((date.as_millis() as i64, format_bytes(calculate_dir_size(&backup))))
}

// On a rollback failure, retain every directory for manual recovery.
fn replace_world(stage: tempfile::TempDir, dest: &Path, incoming: &Path, backup: &Path) -> Result<(), String> {
    let displaced = stage.path().join("displaced");
    fs::rename(dest, &displaced).map_err(|e| e.to_string())?;
    let old_copy = stage.path().join("older");
    let rotate = incoming != backup && backup.exists();
    let mut rotated = false;
    let mut installed = false;
    let result = (|| -> std::io::Result<()> {
        if rotate { fs::rename(backup, &old_copy)?; rotated = true; }
        fs::rename(incoming, dest)?;
        installed = true;
        fs::rename(&displaced, backup)
    })();
    if let Err(error) = result {
        let recovered = (!installed || fs::rename(dest, incoming).is_ok())
            && fs::rename(&displaced, dest).is_ok()
            && (!rotated || fs::rename(&old_copy, backup).is_ok());
        if !recovered {
            return Err(format!("{} — récupération : {}", error, stage.keep().display()));
        }
        return Err(error.to_string());
    }
    Ok(())
}

#[command]
pub fn restore_previous_world(server_dir: String, world_name: String) -> Result<(), String> {
    if Path::new(&world_name).file_name().and_then(|n| n.to_str()) != Some(world_name.as_str())
        || world_name.eq_ignore_ascii_case(".previous-worlds") {
        return Err("Nom de monde invalide".into());
    }
    let _guard = WORLD_SWAP.lock().map_err(|e| e.to_string())?;
    let base = Path::new(&server_dir);
    let backup = backup_path(base, &world_name);
    if !backup.is_dir() { return Err("Copie précédente introuvable".into()); }
    let stage = tempfile::tempdir_in(base).map_err(|e| e.to_string())?;
    replace_world(stage, &base.join(world_name), &backup, &backup)
}

fn commit_import(stage: tempfile::TempDir, dest: &Path, overwrite: bool) -> Result<(), String> {
    let new_world = stage.path().join("world");
    if !(new_world.join("level.dat").is_file() || new_world.join("level.dat_old").is_file()
        || new_world.join("region").is_dir() || new_world.join("dimensions").is_dir()) {
        return Err("Aucun monde Minecraft reconnu dans l’import".into());
    }
    let _guard = WORLD_SWAP.lock().map_err(|e| e.to_string())?;
    if !dest.exists() {
        return fs::rename(new_world, dest).map_err(|e| e.to_string());
    }
    if !overwrite {
        return Err("Un monde de ce nom existe déjà".into());
    }
    let base = dest.parent().ok_or("Dossier serveur invalide")?;
    let name = dest.file_name().and_then(|n| n.to_str()).ok_or("Nom invalide")?;
    let backup = backup_path(base, name);
    fs::create_dir_all(base.join(".previous-worlds")).map_err(|e| e.to_string())?;
    replace_world(stage, dest, &new_world, &backup)
}

#[command]
pub fn import_world_archive(
    server_dir: String,
    zip_path: String,
    target_world_name: String,
    overwrite: bool,
    set_active: bool,
) -> Result<String, String> {
    let clean_name = target_world_name.trim();
    if clean_name.eq_ignore_ascii_case(".previous-worlds") || clean_name.is_empty() || clean_name.contains('/') || clean_name.contains('\\') || clean_name.contains("..") {
        return Err("Nom de monde invalide".to_string());
    }

    let base = PathBuf::from(&server_dir);
    if Path::new(clean_name).components().count() != 1
        || !matches!(Path::new(clean_name).components().next(), Some(std::path::Component::Normal(_))) {
        return Err("Nom de monde invalide".into());
    }
    let target = base.join(clean_name);
    let stage = tempfile::Builder::new().prefix(".world-import-").tempdir_in(&base)
        .map_err(|e| e.to_string())?;
    let dest_dir = stage.path().join("world");

    fs::create_dir_all(&dest_dir).map_err(|e| format!("Erreur création dossier cible: {}", e))?;

    let file = File::open(&zip_path).map_err(|e| format!("Erreur ouverture archive: {}", e))?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("Archive ZIP invalide: {}", e))?;

    // Determine if archive has a common root prefix
    let mut root_prefix: Option<String> = None;
    for i in 0..archive.len() {
        if let Ok(entry) = archive.by_index(i) {
            let name = entry.name();
            if name.ends_with("level.dat") {
                if let Some(prefix) = name.strip_suffix("level.dat") {
                    root_prefix = Some(prefix.to_string());
                    break;
                }
            }
        }
    }

    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
        let original_name = entry.name().to_string();

        let stripped_name = if let Some(ref pfx) = root_prefix {
            if original_name.starts_with(pfx) {
                &original_name[pfx.len()..]
            } else {
                &original_name
            }
        } else {
            &original_name
        };

        if stripped_name.is_empty() || stripped_name.contains("..") {
            continue;
        }

        if Path::new(stripped_name).components().any(|c| !matches!(c, std::path::Component::Normal(_) | std::path::Component::CurDir)) {
            return Err("Chemin invalide dans l’archive".into());
        }
        let outpath = dest_dir.join(stripped_name);

        if entry.is_dir() {
            fs::create_dir_all(&outpath).map_err(|e| e.to_string())?;
        } else {
            if let Some(parent) = outpath.parent() {
                if !parent.exists() {
                    fs::create_dir_all(parent).map_err(|e| e.to_string())?;
                }
            }
            let mut outfile = File::create(&outpath).map_err(|e| e.to_string())?;
            std::io::copy(&mut entry, &mut outfile).map_err(|e| e.to_string())?;
        }
    }

    commit_import(stage, &target, overwrite)?;

    if set_active {
        set_active_world(server_dir, clean_name.to_string())?;
    }

    Ok(clean_name.to_string())
}

#[command]
pub fn validate_world_folder(folder_path: String) -> Result<WorldValidationResult, String> {
    let path = PathBuf::from(&folder_path);
    if !path.exists() || !path.is_dir() {
        return Err("Le dossier sélectionné n'existe pas ou n'est pas un répertoire".to_string());
    }

    let has_level_dat = path.join("level.dat").exists() || path.join("level.dat_old").exists();
    let has_region = path.join("region").exists() || path.join("dimensions").exists();

    let detected_name = path
        .file_stem()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_else(|| "folder_world".to_string());

    let size = calculate_dir_size(&path);

    if !has_level_dat && !has_region {
        return Ok(WorldValidationResult {
            is_valid: false,
            detected_name,
            has_level_dat: false,
            has_region: false,
            data_version: None,
            mc_version: None,
            seed: None,
            size_bytes: size,
            warning: None,
            error: Some("Le dossier sélectionné ne contient ni 'level.dat' ni sous-dossier 'region'. Ce n'est pas un monde Minecraft valide.".to_string()),
        });
    }

    let parsed = read_level_dat(&path);

    Ok(WorldValidationResult {
        is_valid: true,
        detected_name: parsed.as_ref().and_then(|p| p.level_name.clone()).unwrap_or(detected_name),
        has_level_dat,
        has_region,
        data_version: parsed.as_ref().and_then(|p| p.data_version),
        mc_version: parsed.as_ref().and_then(|p| p.mc_version.clone()),
        seed: parsed.as_ref().and_then(|p| p.seed.clone()),
        size_bytes: size,
        warning: if !has_region {
            Some("Attention : aucun dossier de région n'a été trouvé.".to_string())
        } else {
            None
        },
        error: None,
    })
}

#[command]
pub fn import_world_from_folder(
    server_dir: String,
    source_folder: String,
    target_world_name: String,
    overwrite: bool,
    set_active: bool,
) -> Result<String, String> {
    let clean_name = target_world_name.trim();
    if clean_name.eq_ignore_ascii_case(".previous-worlds") || clean_name.is_empty() || clean_name.contains('/') || clean_name.contains('\\') || clean_name.contains("..") {
        return Err("Nom de monde invalide".to_string());
    }

    let src = PathBuf::from(&source_folder);
    if !src.exists() || !src.is_dir() {
        return Err("Le dossier source n'existe pas".to_string());
    }

    let base = PathBuf::from(&server_dir);
    if Path::new(clean_name).components().count() != 1
        || !matches!(Path::new(clean_name).components().next(), Some(std::path::Component::Normal(_))) {
        return Err("Nom de monde invalide".into());
    }
    let target = base.join(clean_name);
    if base.canonicalize().map_err(|e| e.to_string())?.starts_with(src.canonicalize().map_err(|e| e.to_string())?) {
        return Err("Le dossier source contient le dossier du serveur".into());
    }
    let stage = tempfile::Builder::new().prefix(".world-import-").tempdir_in(&base)
        .map_err(|e| e.to_string())?;
    let dest = stage.path().join("world");

    fn copy_dir_all(src: &Path, dst: &Path) -> Result<(), String> {
        fs::create_dir_all(dst).map_err(|e| e.to_string())?;
        for entry in fs::read_dir(src).map_err(|e| e.to_string())? {
            let entry = entry.map_err(|e| e.to_string())?;
            if entry.file_type().map_err(|e| e.to_string())?.is_symlink() {
                return Err(format!("Lien symbolique non pris en charge : {}", entry.path().display()));
            }
            let path = entry.path();
            let dest_path = dst.join(entry.file_name());
            if path.is_file() {
                if entry.file_name() != "session.lock" {
                    fs::copy(&path, &dest_path).map_err(|e| e.to_string())?;
                }
            } else if path.is_dir() {
                copy_dir_all(&path, &dest_path)?;
            }
        }
        Ok(())
    }

    copy_dir_all(&src, &dest)?;

    commit_import(stage, &target, overwrite)?;

    if set_active {
        set_active_world(server_dir, clean_name.to_string())?;
    }

    Ok(clean_name.to_string())
}

#[command]
pub fn open_world_in_explorer(server_dir: String, world_name: String) -> Result<(), String> {
    let base = PathBuf::from(&server_dir);
    let world_dir = base.join(&world_name);

    let target = if world_dir.exists() { world_dir } else { base };

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(target)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(target)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(target)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[command]
pub async fn pick_file_dialog(title: Option<String>, filter: Option<String>) -> Result<Option<String>, String> {
    tokio::task::spawn_blocking(move || {
        let script = format!(
            r#"
            [System.Reflection.Assembly]::LoadWithPartialName('System.Windows.Forms') | Out-Null
            $d = New-Object System.Windows.Forms.OpenFileDialog
            $d.Title = "{}"
            $d.Filter = "{}"
            $d.Multiselect = $false
            if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {{
                Write-Output $d.FileName
            }}
            "#,
            title.unwrap_or_else(|| "Select Minecraft World ZIP".to_string()),
            filter.unwrap_or_else(|| "Minecraft World Archive (*.zip)|*.zip|All Files (*.*)|*.*".to_string())
        );
        let output = std::process::Command::new("powershell")
            .args(["-NoProfile", "-NonInteractive", "-Command", &script])
            .output()
            .map_err(|e| e.to_string())?;
        let res = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if res.is_empty() {
            Ok(None)
        } else {
            Ok(Some(res))
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[command]
pub async fn pick_folder_dialog(title: Option<String>) -> Result<Option<String>, String> {
    tokio::task::spawn_blocking(move || {
        let script = format!(
            r#"
            [System.Reflection.Assembly]::LoadWithPartialName('System.Windows.Forms') | Out-Null
            $d = New-Object System.Windows.Forms.FolderBrowserDialog
            $d.Description = "{}"
            if ($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {{
                Write-Output $d.SelectedPath
            }}
            "#,
            title.unwrap_or_else(|| "Select Minecraft World Folder".to_string())
        );
        let output = std::process::Command::new("powershell")
            .args(["-NoProfile", "-NonInteractive", "-Command", &script])
            .output()
            .map_err(|e| e.to_string())?;
        let res = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if res.is_empty() {
            Ok(None)
        } else {
            Ok(Some(res))
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod import_regression_tests {
    use super::*;

    #[test]
    fn damaged_zip_preserves_existing_world() {
        let base = tempfile::tempdir().unwrap();
        let target = base.path().join("world");
        fs::create_dir(&target).unwrap();
        fs::write(target.join("level.dat"), b"original").unwrap();
        let zip = base.path().join("broken.zip");
        fs::write(&zip, b"invalid").unwrap();
        assert!(import_world_archive(base.path().display().to_string(), zip.display().to_string(),
            "world".into(), true, false).is_err());
        assert_eq!(fs::read(target.join("level.dat")).unwrap(), b"original");
    }

    #[test]
    fn folder_replacement_requires_a_world() {
        let base = tempfile::tempdir().unwrap();
        let source = tempfile::tempdir().unwrap();
        let target = base.path().join("world");
        fs::create_dir(&target).unwrap();
        fs::write(target.join("level.dat"), b"original").unwrap();
        let import = || import_world_from_folder(base.path().display().to_string(),
            source.path().display().to_string(), "world".into(), true, false);
        assert!(import().is_err());
        assert_eq!(fs::read(target.join("level.dat")).unwrap(), b"original");
        fs::write(source.path().join("level.dat"), b"replacement").unwrap();
        import().unwrap();
        assert_eq!(fs::read(target.join("level.dat")).unwrap(), b"replacement");
        restore_previous_world(base.path().display().to_string(), "world".into()).unwrap();
        assert_eq!(fs::read(target.join("level.dat")).unwrap(), b"original");
        assert_eq!(fs::read(backup_path(base.path(), "world").join("level.dat")).unwrap(), b"replacement");
    }
}
