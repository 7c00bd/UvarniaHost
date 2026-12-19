use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::command;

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
pub async fn search_modrinth(
    query: String,
    project_type: String,
) -> Result<Vec<ModrinthHit>, String> {
    let client = create_client();
    let p_type = if project_type.is_empty() {
        "plugin"
    } else {
        &project_type
    };

    let mut url =
        reqwest::Url::parse("https://api.modrinth.com/v2/search").map_err(|e| e.to_string())?;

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

    let latest_version = versions
        .first()
        .ok_or("No release files available for this project")?;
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
pub fn list_installed_addons(
    server_dir: String,
    is_plugin: bool,
) -> Result<Vec<InstalledAddon>, String> {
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
                name.strip_suffix(".jar.disabled")
                    .unwrap_or(&name)
                    .to_string()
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

#[command]
pub fn import_addon_file(
    server_dir: String,
    source: String,
    is_plugin: bool,
) -> Result<(), String> {
    let source = PathBuf::from(source);
    if !source.is_file()
        || !source
            .extension()
            .and_then(|ext| ext.to_str())
            .is_some_and(|ext| ext.eq_ignore_ascii_case("jar"))
    {
        return Err("Select a valid JAR file".into());
    }
    let filename = source.file_name().ok_or("Missing filename")?;
    let folder = PathBuf::from(server_dir).join(if is_plugin { "plugins" } else { "mods" });
    fs::create_dir_all(&folder).map_err(|error| error.to_string())?;
    let target = folder.join(filename);
    let mut input = fs::File::open(source).map_err(|error| error.to_string())?;
    let mut output = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&target)
        .map_err(|error| error.to_string())?;
    if let Err(error) = std::io::copy(&mut input, &mut output) {
        drop(output);
        let _ = fs::remove_file(target);
        return Err(error.to_string());
    }
    Ok(())
}

#[derive(Serialize)]
pub struct CurseForgeHit {
    pub id: u64,
    pub title: String,
    pub description: String,
    pub website_url: String,
}

#[command]
pub async fn search_curseforge(
    query: String,
    api_key: String,
    is_plugin: bool,
) -> Result<Vec<CurseForgeHit>, String> {
    let response: serde_json::Value = create_client()
        .get("https://api.curseforge.com/v1/mods/search")
        .header("x-api-key", api_key.trim())
        .query(&[
            ("gameId", "432"),
            ("classId", if is_plugin { "5" } else { "6" }),
            ("searchFilter", query.as_str()),
            ("pageSize", "20"),
        ])
        .send()
        .await
        .map_err(|_| "CurseForge is unavailable")?
        .error_for_status()
        .map_err(|error| {
            format!(
                "CurseForge: {}",
                error.status().map(|s| s.as_u16()).unwrap_or_default()
            )
        })?
        .json()
        .await
        .map_err(|_| "Invalid CurseForge response")?;
    let projects = response["data"]
        .as_array()
        .ok_or("Missing CurseForge results")?;
    Ok(projects
        .iter()
        .filter_map(|project| {
            let url = reqwest::Url::parse(project["links"]["websiteUrl"].as_str()?).ok()?;
            if url.scheme() != "https"
                || !matches!(
                    url.host_str(),
                    Some("www.curseforge.com" | "curseforge.com")
                )
            {
                return None;
            }
            Some(CurseForgeHit {
                id: project["id"].as_u64()?,
                title: project["name"].as_str()?.to_string(),
                description: project["summary"].as_str().unwrap_or_default().to_string(),
                website_url: url.to_string(),
            })
        })
        .collect())
}

#[command]
pub async fn install_curseforge_addon(
    server_dir: String,
    project_id: u64,
    api_key: String,
    is_plugin: bool,
    game_version: String,
    server_type: String,
) -> Result<(), String> {
    let client = create_client();
    let mut url = reqwest::Url::parse(&format!(
        "https://api.curseforge.com/v1/mods/{project_id}/files"
    ))
    .map_err(|error| error.to_string())?;
    url.query_pairs_mut()
        .append_pair("gameVersion", &game_version)
        .append_pair("pageSize", "50");
    if !is_plugin {
        match server_type.as_str() {
            "forge" | "mohist" => {
                url.query_pairs_mut().append_pair("modLoaderType", "1");
            }
            "fabric" => {
                url.query_pairs_mut().append_pair("modLoaderType", "4");
            }
            _ => {}
        }
    }
    let data: serde_json::Value = client
        .get(url)
        .header("x-api-key", api_key.trim())
        .send()
        .await
        .map_err(|_| "CurseForge unavailable")?
        .error_for_status()
        .map_err(|_| "CurseForge refused the request")?
        .json()
        .await
        .map_err(|_| "Invalid CurseForge response")?;
    let file = data["data"]
        .as_array()
        .and_then(|files| {
            files.iter().find(|file| {
                file["releaseType"] == 1
                    && file["fileName"]
                        .as_str()
                        .is_some_and(|name| name.ends_with(".jar"))
            })
        })
        .ok_or("No compatible stable release. Choose a file on CurseForge and import it.")?;
    let filename = file["fileName"].as_str().ok_or("Missing filename")?;
    if filename.contains(['/', '\\', ':']) || filename == "." || filename == ".." {
        return Err("Invalid filename".into());
    }
    let download = file["downloadUrl"].as_str().ok_or(
        "This project requires download from CurseForge. Open the project and import the JAR.",
    )?;
    let download = reqwest::Url::parse(download).map_err(|_| "Invalid download URL")?;
    if download.scheme() != "https" {
        return Err("Invalid download protocol".into());
    }
    let response = client
        .get(download)
        .send()
        .await
        .map_err(|_| "Download failed")?
        .error_for_status()
        .map_err(|_| "Download failed")?;
    let bytes = response.bytes().await.map_err(|_| "Download failed")?;
    let folder = PathBuf::from(server_dir).join(if is_plugin { "plugins" } else { "mods" });
    fs::create_dir_all(&folder).map_err(|error| error.to_string())?;
    let target = folder.join(filename);
    use std::io::Write;
    let mut output = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&target)
        .map_err(|error| error.to_string())?;
    if let Err(error) = output.write_all(&bytes) {
        drop(output);
        let _ = fs::remove_file(target);
        return Err(error.to_string());
    }
    Ok(())
}
