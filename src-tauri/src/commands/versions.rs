use std::collections::{HashMap, HashSet};
use tauri::command;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct MojangManifestVersion {
    pub id: String,
    pub r#type: String,
    pub url: String,
    #[serde(rename = "releaseTime", default)]
    pub release_time: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct MojangManifest {
    #[serde(default)]
    pub latest: MojangLatest,
    pub versions: Vec<MojangManifestVersion>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct MojangLatest {
    #[serde(default)]
    pub release: String,
    #[serde(default)]
    pub snapshot: String,
}

#[derive(Serialize, Deserialize)]
pub struct PaperV3Response {
    pub versions: HashMap<String, Vec<String>>,
}

#[derive(Serialize, Deserialize)]
pub struct FabricGameVersion {
    pub version: String,
    pub stable: bool,
}

#[derive(Serialize, Deserialize)]
pub struct ForgePromosResponse {
    pub promos: HashMap<String, String>,
}

fn create_http_client() -> reqwest::Client {
    reqwest::Client::builder()
        .user_agent("UvarniaHost/1.0 (Minecraft Desktop Host Manager; contact@uvarnia.host)")
        .build()
        .unwrap_or_else(|_| reqwest::Client::new())
}

#[command]
pub async fn fetch_mojang_manifest() -> Result<MojangManifest, String> {
    let client = create_http_client();
    let res = client
        .get("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json")
        .send()
        .await
        .map_err(|e| format!("Network request failed: {}", e))?;

    let manifest = res
        .json::<MojangManifest>()
        .await
        .map_err(|e| format!("Failed to parse Mojang manifest: {}", e))?;

    Ok(manifest)
}

#[command]
pub async fn fetch_papermc_versions() -> Result<Vec<String>, String> {
    let client = create_http_client();
    let res = client
        .get("https://fill.papermc.io/v3/projects/paper")
        .send()
        .await
        .map_err(|e| format!("PaperMC request failed: {}", e))?;

    let paper_data = res
        .json::<PaperV3Response>()
        .await
        .map_err(|e| format!("Failed to parse PaperMC response: {}", e))?;

    let mut all_versions: Vec<String> = Vec::new();
    for (_group, list) in paper_data.versions {
        for v in list {
            if !all_versions.contains(&v) {
                all_versions.push(v);
            }
        }
    }

    // Natural version sort descending
    all_versions.sort_by(|a, b| {
        let clean_a = a.split('-').next().unwrap_or(a);
        let clean_b = b.split('-').next().unwrap_or(b);
        let parts_a: Vec<u32> = clean_a.split('.').filter_map(|s| s.parse().ok()).collect();
        let parts_b: Vec<u32> = clean_b.split('.').filter_map(|s| s.parse().ok()).collect();
        parts_b.cmp(&parts_a)
    });

    Ok(all_versions)
}

#[command]
pub async fn fetch_fabric_versions() -> Result<Vec<String>, String> {
    let client = create_http_client();
    let res = client
        .get("https://meta.fabricmc.net/v2/versions/game")
        .send()
        .await
        .map_err(|e| format!("Fabric request failed: {}", e))?;

    let fabric_data = res
        .json::<Vec<FabricGameVersion>>()
        .await
        .map_err(|e| format!("Failed to parse Fabric response: {}", e))?;

    let versions: Vec<String> = fabric_data
        .into_iter()
        .filter(|v| v.stable)
        .map(|v| v.version)
        .collect();

    Ok(versions)
}

#[command]
pub async fn fetch_forge_versions() -> Result<Vec<String>, String> {
    let client = create_http_client();
    let res = client
        .get("https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json")
        .send()
        .await
        .map_err(|e| format!("Forge request failed: {}", e))?;

    let forge_data = res
        .json::<ForgePromosResponse>()
        .await
        .map_err(|e| format!("Failed to parse Forge response: {}", e))?;

    let mut unique_versions = HashSet::new();
    for key in forge_data.promos.keys() {
        if let Some(version) = key.strip_suffix("-latest").or_else(|| key.strip_suffix("-recommended")) {
            unique_versions.insert(version.to_string());
        }
    }

    let mut sorted: Vec<String> = unique_versions.into_iter().collect();
    sorted.sort_by(|a, b| {
        let parts_a: Vec<u32> = a.split('.').filter_map(|s| s.parse().ok()).collect();
        let parts_b: Vec<u32> = b.split('.').filter_map(|s| s.parse().ok()).collect();
        parts_b.cmp(&parts_a)
    });

    Ok(sorted)
}

#[command]
pub async fn fetch_mohist_versions() -> Result<Vec<String>, String> {
    // Mohist stable hybrid versions (supporting Forge + Paper mods & plugins)
    Ok(vec![
        "1.20.2".to_string(),
        "1.20.1".to_string(),
        "1.19.4".to_string(),
        "1.19.2".to_string(),
        "1.18.2".to_string(),
        "1.16.5".to_string(),
        "1.12.2".to_string(),
        "1.7.10".to_string(),
    ])
}
