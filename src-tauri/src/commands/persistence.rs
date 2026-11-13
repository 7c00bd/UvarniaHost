use std::fs;
use std::path::PathBuf;
use serde::{Deserialize, Serialize};
use tauri::command;

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct StoredServerProfile {
    pub id: String,
    pub name: String,
    pub version: String,
    pub server_type: String,
    pub port: u16,
    pub min_ram_mb: u32,
    pub max_ram_mb: u32,
    pub directory: String,
    pub java_path: String,
    #[serde(default)]
    pub cpu_cores: Option<u32>,
    #[serde(default)]
    pub custom_jvm_args: Option<String>,
    #[serde(default)]
    pub auto_stop_minutes: Option<u32>,
}

fn get_storage_path() -> Result<PathBuf, String> {
    let dir = dirs::data_dir()
        .ok_or_else(|| "Could not locate AppData directory".to_string())?
        .join("MinecraftServerManager");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("servers.json"))
}

#[command]
pub async fn load_server_profiles() -> Result<Vec<StoredServerProfile>, String> {
    let file = get_storage_path()?;
    if !file.exists() {
        return Ok(Vec::new());
    }
    let data = fs::read_to_string(file).map_err(|e| e.to_string())?;
    let profiles: Vec<StoredServerProfile> = serde_json::from_str(&data).unwrap_or_default();
    Ok(profiles)
}

#[command]
pub async fn save_server_profile(profile: StoredServerProfile) -> Result<(), String> {
    let file = get_storage_path()?;
    let mut profiles = load_server_profiles().await?;

    if let Some(pos) = profiles.iter().position(|p| p.id == profile.id) {
        profiles[pos] = profile;
    } else {
        profiles.push(profile);
    }

    let serialized = serde_json::to_string_pretty(&profiles).map_err(|e| e.to_string())?;
    fs::write(file, serialized).map_err(|e| e.to_string())?;
    Ok(())
}

#[command]
pub async fn rename_server_profile(server_id: String, new_name: String) -> Result<(), String> {
    let file = get_storage_path()?;
    let mut profiles = load_server_profiles().await?;

    if let Some(p) = profiles.iter_mut().find(|p| p.id == server_id) {
        p.name = new_name;
        let serialized = serde_json::to_string_pretty(&profiles).map_err(|e| e.to_string())?;
        fs::write(file, serialized).map_err(|e| e.to_string())?;
        Ok(())
    } else {
        Err("Server profile not found".to_string())
    }
}

#[command]
pub async fn delete_server_profile(server_id: String) -> Result<(), String> {
    let file = get_storage_path()?;
    let mut profiles = load_server_profiles().await?;
    profiles.retain(|p| p.id != server_id);

    let serialized = serde_json::to_string_pretty(&profiles).map_err(|e| e.to_string())?;
    fs::write(file, serialized).map_err(|e| e.to_string())?;

    let server_dir = dirs::data_dir()
        .ok_or_else(|| "Could not locate AppData directory".to_string())?
        .join("MinecraftServerManager")
        .join("servers")
        .join(&server_id);

    if server_dir.exists() {
        let _ = fs::remove_dir_all(server_dir);
    }

    Ok(())
}
