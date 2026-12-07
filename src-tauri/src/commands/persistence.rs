use std::fs;
use std::io::Write;
use std::path::Path;

static PROFILE_WRITE: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());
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
    read_profiles(&get_storage_path()?)
}

fn read_profiles(file: &Path) -> Result<Vec<StoredServerProfile>, String> {
    let data = match fs::read_to_string(file) {
        Ok(data) => data,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(e) => return Err(e.to_string()),
    };
    serde_json::from_str(&data).map_err(|e| format!("{} : {}", file.display(), e))
}

fn atomic_write(path: &Path, data: &[u8]) -> std::io::Result<()> {
    let mut temp = tempfile::NamedTempFile::new_in(path.parent().unwrap())?;
    temp.write_all(data)?;
    temp.as_file().sync_all()?;
    temp.persist(path)?;
    Ok(())
}

fn write_profiles(file: &Path, profiles: &[StoredServerProfile]) -> Result<(), String> {
    let data = serde_json::to_vec_pretty(profiles).map_err(|e| e.to_string())?;
    match fs::read(file) {
        Ok(previous) => atomic_write(&file.with_extension("json.bak"), &previous)
            .map_err(|e| e.to_string())?,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => (),
        Err(e) => return Err(e.to_string()),
    }
    atomic_write(file, &data).map_err(|e| e.to_string())
}

#[command]
pub async fn save_server_profile(profile: StoredServerProfile) -> Result<(), String> {
    let _guard = PROFILE_WRITE.lock().await;
    let file = get_storage_path()?;
    let mut profiles = load_server_profiles().await?;

    if let Some(pos) = profiles.iter().position(|p| p.id == profile.id) {
        profiles[pos] = profile;
    } else {
        profiles.push(profile);
    }

    write_profiles(&file, &profiles)?;
    Ok(())
}

#[command]
pub async fn rename_server_profile(server_id: String, new_name: String) -> Result<(), String> {
    let _guard = PROFILE_WRITE.lock().await;
    let file = get_storage_path()?;
    let mut profiles = load_server_profiles().await?;

    if let Some(p) = profiles.iter_mut().find(|p| p.id == server_id) {
        p.name = new_name;
        write_profiles(&file, &profiles)?;
        Ok(())
    } else {
        Err("Server profile not found".to_string())
    }
}

#[command]
pub async fn delete_server_profile(server_id: String) -> Result<(), String> {
    let _guard = PROFILE_WRITE.lock().await;
    let file = get_storage_path()?;
    let mut profiles = load_server_profiles().await?;
    profiles.retain(|p| p.id != server_id);

    write_profiles(&file, &profiles)?;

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

#[cfg(test)]
mod profile_regression_tests {
    use super::*;

    #[test]
    fn corrupt_profiles_are_reported_and_valid_versions_are_backed_up() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("servers.json");
        assert!(read_profiles(&path).unwrap().is_empty());
        fs::write(&path, b"[ ").unwrap();
        assert!(read_profiles(&path).is_err());
        assert_eq!(fs::read(&path).unwrap(), b"[ ");
        fs::write(&path, b"[ ]").unwrap();
        write_profiles(&path, &[]).unwrap();
        assert_eq!(fs::read(path.with_extension("json.bak")).unwrap(), b"[ ]");
        assert!(read_profiles(&path).unwrap().is_empty());
    }
}
