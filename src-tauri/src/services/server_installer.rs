use std::collections::HashMap;
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};
use serde::Deserialize;
use tauri::{AppHandle, Emitter};

#[derive(Deserialize)]
struct VersionDetail {
    #[serde(default)]
    downloads: Option<ServerDownloads>,
}

#[derive(Deserialize)]
struct ServerDownloads {
    #[serde(default)]
    server: Option<DownloadEntry>,
}

#[derive(Deserialize)]
struct DownloadEntry {
    url: String,
}

#[derive(Deserialize)]
struct PaperV3BuildDownload {
    #[allow(dead_code)]
    name: String,
    url: String,
}

#[derive(Deserialize)]
struct PaperV3Build {
    #[allow(dead_code)]
    id: u32,
    downloads: HashMap<String, PaperV3BuildDownload>,
}

pub struct ServerInstaller;

impl ServerInstaller {
    pub async fn install_server(
        app: &AppHandle,
        server_id: &str,
        server_type: &str,
        mc_version: &str,
        custom_jar_path: Option<String>,
    ) -> Result<PathBuf, String> {
        let base_data_dir = dirs::data_dir()
            .ok_or_else(|| "Could not locate system AppData directory".to_string())?
            .join("MinecraftServerManager")
            .join("servers")
            .join(server_id);

        fs::create_dir_all(&base_data_dir).map_err(|e| e.to_string())?;
        let target_jar = base_data_dir.join("server.jar");

        let client = reqwest::Client::builder()
            .user_agent("UvarniaHost/1.0 (Minecraft Desktop Host Manager)")
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());

        match server_type {
            "vanilla" => {
                let _ = app.emit("installer-progress", "Resolving Mojang manifest metadata...");
                let manifest: crate::commands::versions::MojangManifest = client
                    .get("https://piston-meta.mojang.com/mc/game/version_manifest_v2.json")
                    .send()
                    .await
                    .map_err(|e| format!("Failed to fetch Mojang version manifest: {}", e))?
                    .json()
                    .await
                    .map_err(|e| format!("Failed to parse Mojang manifest JSON: {}", e))?;

                let version_entry = manifest
                    .versions
                    .into_iter()
                    .find(|v| v.id == mc_version)
                    .ok_or_else(|| format!("Minecraft version {} not found in Mojang manifest", mc_version))?;

                let version_detail: VersionDetail = client
                    .get(&version_entry.url)
                    .send()
                    .await
                    .map_err(|e| format!("Failed to fetch version package: {}", e))?
                    .json()
                    .await
                    .map_err(|e| format!("Failed to parse version package JSON: {}", e))?;

                let server_download = version_detail
                    .downloads
                    .and_then(|d| d.server)
                    .ok_or_else(|| format!("Mojang does not provide a dedicated server JAR for Minecraft version {}", mc_version))?;

                Self::download_stream(app, &client, &server_download.url, &target_jar).await?;
            }
            "paper" => {
                let _ = app.emit("installer-progress", "Resolving PaperMC latest build from Fill API...");
                let builds_endpoint = format!("https://fill.papermc.io/v3/projects/paper/versions/{}/builds", mc_version);
                let builds: Vec<PaperV3Build> = client
                    .get(&builds_endpoint)
                    .send()
                    .await
                    .map_err(|e| e.to_string())?
                    .json()
                    .await
                    .map_err(|e| e.to_string())?;

                let download_url = builds
                    .first()
                    .and_then(|b| b.downloads.get("server:default").or_else(|| b.downloads.values().next()))
                    .map(|d| d.url.clone())
                    .ok_or_else(|| format!("No download found for Paper version {}", mc_version))?;

                Self::download_stream(app, &client, &download_url, &target_jar).await?;
            }
            "fabric" => {
                let _ = app.emit("installer-progress", "Downloading Fabric server launcher...");
                let download_url = format!(
                    "https://meta.fabricmc.net/v2/versions/loader/{}/0.16.10/1.0.1/server/jar",
                    mc_version
                );
                Self::download_stream(app, &client, &download_url, &target_jar).await?;
            }
            "forge" => {
                let _ = app.emit("installer-progress", "Resolving Forge installer...");
                // Download Forge installer
                let promos_res: crate::commands::versions::ForgePromosResponse = client
                    .get("https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json")
                    .send()
                    .await
                    .map_err(|e| e.to_string())?
                    .json()
                    .await
                    .map_err(|e| e.to_string())?;

                let forge_version = promos_res.promos.get(&format!("{}-recommended", mc_version))
                    .or_else(|| promos_res.promos.get(&format!("{}-latest", mc_version)))
                    .ok_or_else(|| format!("No Forge build found for Minecraft {}", mc_version))?;

                let download_url = format!(
                    "https://maven.minecraftforge.net/net/minecraftforge/forge/{}-{}/forge-{}-{}-installer.jar",
                    mc_version, forge_version, mc_version, forge_version
                );

                Self::download_stream(app, &client, &download_url, &target_jar).await?;
            }
            "mohist" => {
                let _ = app.emit("installer-progress", "Downloading Mohist hybrid Forge+Paper server jar...");
                let download_url = format!(
                    "https://api.mohistmc.com/project/mohist/{}/builds/latest/download",
                    mc_version
                );
                Self::download_stream(app, &client, &download_url, &target_jar).await?;
            }
            "custom" => {
                let _ = app.emit("installer-progress", "Configuring custom server instance...");
                if let Some(src_path) = custom_jar_path {
                    if Path::new(&src_path).exists() {
                        fs::copy(&src_path, &target_jar).map_err(|e| e.to_string())?;
                    }
                } else {
                    // Create dummy placeholder jar if user will drop their own later
                    let mut file = File::create(&target_jar).map_err(|e| e.to_string())?;
                    file.write_all(b"").map_err(|e| e.to_string())?;
                }
            }
            _ => return Err(format!("Unsupported server type: {}", server_type)),
        }

        // Initialize eula.txt
        let eula_file = base_data_dir.join("eula.txt");
        let mut eula = File::create(eula_file).map_err(|e| e.to_string())?;
        writeln!(eula, "# Generated by UvarniaHost\neula=true").map_err(|e| e.to_string())?;

        // Initialize default server.properties if missing
        let properties_file = base_data_dir.join("server.properties");
        if !properties_file.exists() {
            let mut props = File::create(properties_file).map_err(|e| e.to_string())?;
            writeln!(
                props,
                "server-port=25565\nmotd=A Managed Minecraft Server\nmax-players=20\nonline-mode=true\npvp=true\ndifficulty=easy\ngamemode=survival"
            ).map_err(|e| e.to_string())?;
        }

        Ok(target_jar)
    }

    async fn download_stream(
        app: &AppHandle,
        client: &reqwest::Client,
        url: &str,
        dest: &PathBuf,
    ) -> Result<(), String> {
        let _ = app.emit("installer-progress", "Downloading server executable jar...");
        let response = client
            .get(url)
            .send()
            .await
            .map_err(|e| format!("Download request error: {}", e))?;

        let bytes = response.bytes().await.map_err(|e| format!("Failed to read jar bytes: {}", e))?;
        let mut file = File::create(dest).map_err(|e| e.to_string())?;
        file.write_all(&bytes).map_err(|e| e.to_string())?;
        Ok(())
    }
}
