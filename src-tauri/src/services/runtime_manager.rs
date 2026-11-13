use std::fs;
use std::io::{self, Cursor};
use std::path::{Path, PathBuf};
use serde::Deserialize;
use tauri::{AppHandle, Emitter};

#[derive(Deserialize)]
struct AdoptiumBinary {
    package: Option<AdoptiumPackage>,
}

#[allow(dead_code)]
#[derive(Deserialize)]
struct AdoptiumPackage {
    link: String,
    name: String,
}

#[derive(Deserialize)]
struct AdoptiumRelease {
    binaries: Vec<AdoptiumBinary>,
}

pub struct RuntimeManager {
    runtimes_dir: PathBuf,
}

impl RuntimeManager {
    pub fn new() -> io::Result<Self> {
        let base_data_dir = dirs::data_dir()
            .ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "AppData/Data directory not found"))?
            .join("MinecraftServerManager")
            .join("runtimes");

        fs::create_dir_all(&base_data_dir)?;
        Ok(Self { runtimes_dir: base_data_dir })
    }

    /// Resolves required Java major version according to Minecraft specifications
    pub fn resolve_required_java_version(mc_version: &str) -> u32 {
        let clean = mc_version.split('-').next().unwrap_or(mc_version);
        let parts: Vec<&str> = clean.split('.').collect();
        if parts.is_empty() {
            return 21;
        }

        let major: u32 = parts[0].parse().unwrap_or(1);

        // Minecraft 26.1 and newer requires Java 25 or above
        if major >= 26 {
            return 25;
        }

        if major == 1 {
            let minor: u32 = parts.get(1).and_then(|p| p.parse().ok()).unwrap_or(20);
            let patch: u32 = parts.get(2).and_then(|p| p.parse().ok()).unwrap_or(0);

            if minor < 17 {
                8
            } else if minor == 17 {
                16
            } else if minor < 20 || (minor == 20 && patch < 5) {
                17
            } else {
                21
            }
        } else {
            21
        }
    }

    /// Inspects a java binary to read its major version
    pub fn get_java_binary_major_version(java_path: &Path) -> Option<u32> {
        let output = std::process::Command::new(java_path).arg("-version").output().ok()?;
        let text = String::from_utf8_lossy(&output.stderr); // java -version outputs to stderr

        // Match version "26.0.2" or "21.0.2" or "1.8.0_401"
        for line in text.lines() {
            if line.contains("version") {
                if let Some(start) = line.find('"') {
                    if let Some(end) = line[start + 1..].find('"') {
                        let ver_str = &line[start + 1..start + 1 + end];
                        if ver_str.starts_with("1.") {
                            let sub_parts: Vec<&str> = ver_str.split('.').collect();
                            if sub_parts.len() > 1 {
                                return sub_parts[1].parse().ok();
                            }
                        } else {
                            let major_str = ver_str.split('.').next().unwrap_or(ver_str);
                            return major_str.parse().ok();
                        }
                    }
                }
            }
        }
        None
    }

    /// Detects if system already has a functional java binary meeting the version requirement
    pub fn find_system_java_for_version(required_version: u32) -> Option<PathBuf> {
        #[cfg(target_os = "windows")]
        {
            let common_paths = [
                r"C:\Program Files\Common Files\Oracle\Java\javapath\java.exe",
                r"C:\Program Files (x86)\Common Files\Oracle\Java\javapath\java.exe",
                r"C:\Program Files (x86)\Common Files\Oracle\Java\java8path\java.exe",
            ];
            for p in common_paths {
                let path = PathBuf::from(p);
                if path.exists() {
                    if let Some(system_ver) = Self::get_java_binary_major_version(&path) {
                        if (required_version == 8 && system_ver == 8) || (required_version > 8 && system_ver >= required_version) {
                            return Some(path);
                        }
                    }
                }
            }
        }

        if let Ok(output) = std::process::Command::new("java").arg("-version").output() {
            if output.status.success() {
                let p = PathBuf::from("java");
                if let Some(system_ver) = Self::get_java_binary_major_version(&p) {
                    if (required_version == 8 && system_ver == 8) || (required_version > 8 && system_ver >= required_version) {
                        return Some(p);
                    }
                }
            }
        }

        None
    }

    /// Returns path to java binary; downloads and extracts the JRE if not present
    pub async fn ensure_java_runtime(
        &self,
        app: &AppHandle,
        java_version: u32,
    ) -> Result<PathBuf, String> {
        // 1. If host system already has a compatible Java installed (e.g. Java 26 for Java 25 requirement), use it!
        if let Some(compatible_system_java) = Self::find_system_java_for_version(java_version) {
            let _ = app.emit("runtime-download-progress", format!("Using compatible system Java (Java {} >= {})...", java_version, java_version));
            return Ok(compatible_system_java);
        }

        let os = if cfg!(target_os = "windows") { "windows" } else if cfg!(target_os = "macos") { "mac" } else { "linux" };
        let arch = if cfg!(target_arch = "x86_64") { "x64" } else if cfg!(target_arch = "aarch64") { "aarch64" } else { "x64" };

        let jre_install_dir = self.runtimes_dir.join(format!("java-{}", java_version));
        let java_binary = if cfg!(target_os = "windows") {
            jre_install_dir.join("bin").join("java.exe")
        } else {
            jre_install_dir.join("bin").join("java")
        };

        if java_binary.exists() {
            return Ok(java_binary);
        }

        let _ = app.emit("runtime-download-progress", format!("Querying Adoptium OpenJDK {}...", java_version));

        let endpoint = format!(
            "https://api.adoptium.net/v3/assets/feature_releases/{}/ga?architecture={}&image_type=jre&os={}&vendor=eclipse",
            java_version, arch, os
        );

        let client = reqwest::Client::builder()
            .user_agent("UvarniaHost/1.0 (Minecraft Desktop Host Manager)")
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());

        let res = client.get(&endpoint).send().await;

        if let Ok(response) = res {
            if let Ok(releases_list) = response.json::<Vec<AdoptiumRelease>>().await {
                let download_url = releases_list.iter().find_map(|r| {
                    r.binaries.iter().find_map(|b| b.package.as_ref().map(|p| &p.link))
                });

                if let Some(url) = download_url {
                    let _ = app.emit("runtime-download-progress", format!("Downloading Java {} runtime...", java_version));

                    if let Ok(archive_res) = client.get(url).send().await {
                        if let Ok(archive_bytes) = archive_res.bytes().await {
                            let _ = app.emit("runtime-download-progress", "Extracting runtime files...");

                            let temp_extract_dir = self.runtimes_dir.join(format!("temp_extract_{}", java_version));
                            if temp_extract_dir.exists() {
                                let _ = fs::remove_dir_all(&temp_extract_dir);
                            }
                            let _ = fs::create_dir_all(&temp_extract_dir);

                            let extract_ok = if url.ends_with(".zip") {
                                if let Ok(mut archive) = zip::ZipArchive::new(Cursor::new(archive_bytes)) {
                                    archive.extract(&temp_extract_dir).is_ok()
                                } else {
                                    false
                                }
                            } else {
                                let tar = flate2::read::GzDecoder::new(Cursor::new(archive_bytes));
                                let mut archive = tar::Archive::new(tar);
                                archive.unpack(&temp_extract_dir).is_ok()
                            };

                            if extract_ok {
                                if let Ok(mut subdirectories) = fs::read_dir(&temp_extract_dir) {
                                    if let Some(Ok(first_entry)) = subdirectories.next() {
                                        let extracted_root = first_entry.path();
                                        if jre_install_dir.exists() {
                                            let _ = fs::remove_dir_all(&jre_install_dir);
                                        }
                                        let _ = fs::rename(extracted_root, &jre_install_dir);
                                        let _ = fs::remove_dir_all(temp_extract_dir);
                                    }
                                }

                                if java_binary.exists() {
                                    let _ = app.emit("runtime-download-progress", "Java runtime configured.");
                                    return Ok(java_binary);
                                }
                            }
                        }
                    }
                }
            }
        }

        // Generic system java fallback
        if let Ok(output) = std::process::Command::new("java").arg("-version").output() {
            if output.status.success() {
                return Ok(PathBuf::from("java"));
            }
        }

        Err(format!("Could not acquire Java {} runtime", java_version))
    }
}
