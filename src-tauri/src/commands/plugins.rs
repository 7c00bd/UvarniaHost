use std::fs;
use std::path::PathBuf;
use tauri::command;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Debug)]
pub struct ModrinthHit {
    pub project_id: String,
    pub title: String,
    pub description: String,
    pub categories: Vec<String>,
    pub downloads: u64,
    pub icon_url: Option<String>,
}

#[derive(Deserialize)]
struct ModrinthSearchResponse {
    hits: Vec<ModrinthHit>,
}

#[derive(Deserialize)]
struct ModrinthVersionFile {
    url: String,
    filename: String,
    primary: bool,
}

#[derive(Deserialize)]
struct ModrinthVersion {
    files: Vec<ModrinthVersionFile>,
}

#[derive(Serialize, Deserialize, Debug)]
pub struct InstalledAddon {
    pub name: String,
    pub filename: String,
    pub size_bytes: u64,
    pub is_enabled: bool,
}

fn create_client() -> reqwest::Client {
    reqwest::Client::builder()
        .user_agent("UvarniaHost/1.0 (contact@uvarnia.host)")
        .build()
        .unwrap_or_else(|_| reqwest::Client::new())
}

#[command]
pub async fn search_modrinth(query: String, project_type: String) -> Result<Vec<ModrinthHit>, String> {
    let client = create_client();
    let p_type = if project_type.is_empty() { "plugin" } else { &project_type };

    let mut url = reqwest::Url::parse("https://api.modrinth.com/v2/search")
        .map_err(|e| e.to_string())?;

    url.query_pairs_mut()
        .append_pair("query", &query)
        .append_pair("limit", "20")
        .append_pair("facets", &format!("[[\"project_type:{}\"]]", p_type));

    let res = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Modrinth search error: {}", e))?;

    let data: ModrinthSearchResponse = res
        .json()
        .await
        .map_err(|e| format!("Failed to parse Modrinth results: {}", e))?;

    Ok(data.hits)
}

#[command]
pub async fn install_modrinth_addon(
    server_dir: String,
    project_id: String,
    is_plugin: bool,
) -> Result<String, String> {
    let client = create_client();
    let endpoint = format!("https://api.modrinth.com/v2/project/{}/version", project_id);

    let versions: Vec<ModrinthVersion> = client
        .get(&endpoint)
        .send()
        .await
        .map_err(|e| format!("Failed to fetch versions for {}: {}", project_id, e))?
        .json()
        .await
        .map_err(|e| format!("Failed to parse version metadata: {}", e))?;

    let latest_version = versions.first().ok_or("No release files available for this project")?;
    let target_file = latest_version
        .files
        .iter()
        .find(|f| f.primary)
        .or_else(|| latest_version.files.first())
        .ok_or("No valid download file found in release")?;

    let subfolder = if is_plugin { "plugins" } else { "mods" };
    let dest_dir = PathBuf::from(&server_dir).join(subfolder);
    fs::create_dir_all(&dest_dir).map_err(|e| e.to_string())?;

    let target_path = dest_dir.join(&target_file.filename);
    let bytes = client
        .get(&target_file.url)
        .send()
        .await
        .map_err(|e| format!("Failed to download file: {}", e))?
        .bytes()
        .await
        .map_err(|e| format!("Failed to read file bytes: {}", e))?;

    fs::write(&target_path, bytes).map_err(|e| e.to_string())?;

    Ok(target_file.filename.clone())
}

#[command]
pub fn list_installed_addons(server_dir: String, is_plugin: bool) -> Result<Vec<InstalledAddon>, String> {
    let subfolder = if is_plugin { "plugins" } else { "mods" };
    let target_dir = PathBuf::from(server_dir).join(subfolder);

    if !target_dir.exists() {
        return Ok(Vec::new());
    }

    let mut addons = Vec::new();
    let read_dir = fs::read_dir(target_dir).map_err(|e| e.to_string())?;

    for entry in read_dir.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        if name.ends_with(".jar") || name.ends_with(".jar.disabled") {
            let metadata = entry.metadata().map_err(|e| e.to_string())?;
            let is_enabled = name.ends_with(".jar");
            let clean_name = if is_enabled {
                name.strip_suffix(".jar").unwrap_or(&name).to_string()
            } else {
                name.strip_suffix(".jar.disabled").unwrap_or(&name).to_string()
            };

            addons.push(InstalledAddon {
                name: clean_name,
                filename: name,
                size_bytes: metadata.len(),
                is_enabled,
            });
        }
    }

    addons.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(addons)
}

#[command]
pub fn toggle_addon(server_dir: String, is_plugin: bool, filename: String) -> Result<bool, String> {
    let subfolder = if is_plugin { "plugins" } else { "mods" };
    let target_dir = PathBuf::from(server_dir).join(subfolder);
    let current_path = target_dir.join(&filename);

    if !current_path.exists() {
        return Err("Target file does not exist".to_string());
    }

    if filename.ends_with(".jar") {
        let new_path = target_dir.join(format!("{}.disabled", filename));
        fs::rename(current_path, new_path).map_err(|e| e.to_string())?;
        Ok(false)
    } else if filename.ends_with(".jar.disabled") {
        let new_name = filename.strip_suffix(".disabled").unwrap_or(&filename);
        let new_path = target_dir.join(new_name);
        fs::rename(current_path, new_path).map_err(|e| e.to_string())?;
        Ok(true)
    } else {
        Err("Unsupported file format".to_string())
    }
}

#[command]
pub fn delete_addon(server_dir: String, is_plugin: bool, filename: String) -> Result<(), String> {
    let subfolder = if is_plugin { "plugins" } else { "mods" };
    let target_path = PathBuf::from(server_dir).join(subfolder).join(filename);

    if target_path.exists() {
        fs::remove_file(target_path).map_err(|e| e.to_string())?;
    }

    Ok(())
}
