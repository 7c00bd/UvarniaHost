use std::fs;
use tauri::{command, AppHandle};
use sysinfo::System;
use serde::Serialize;
use crate::services::runtime_manager::RuntimeManager;

#[derive(Serialize)]
pub struct HostSystemMemory {
    pub total_ram_mb: u64,
    pub available_ram_mb: u64,
    pub recommended_server_mb: u64,
}

#[derive(Serialize)]
pub struct RuntimeInfo {
    pub version: u32,
    pub is_installed: bool,
    pub path: String,
}

#[command]
pub async fn get_system_ram_info() -> Result<HostSystemMemory, String> {
    let mut sys = System::new_all();
    sys.refresh_memory();

    let total_bytes = sys.total_memory();
    let available_bytes = sys.available_memory();

    let total_mb = total_bytes / 1024 / 1024;
    let available_mb = available_bytes / 1024 / 1024;

    let recommended_mb = if total_mb >= 32768 {
        8192
    } else if total_mb >= 16384 {
        4096
    } else if total_mb >= 8192 {
        2048
    } else {
        1024
    };

    Ok(HostSystemMemory {
        total_ram_mb: total_mb,
        available_ram_mb: available_mb,
        recommended_server_mb: recommended_mb,
    })
}

#[command]
pub fn open_appdata_directory() -> Result<(), String> {
    let dir = dirs::data_dir()
        .ok_or_else(|| "Could not locate AppData directory".to_string())?
        .join("MinecraftServerManager");

    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(dir)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[command]
pub fn get_installed_runtimes() -> Result<Vec<RuntimeInfo>, String> {
    let runtimes_dir = dirs::data_dir()
        .ok_or_else(|| "Could not locate AppData directory".to_string())?
        .join("MinecraftServerManager")
        .join("runtimes");

    let targets = vec![8, 11, 16, 17, 21];
    let mut results = Vec::new();

    for ver in targets {
        let dir = runtimes_dir.join(format!("java-{}", ver));
        let bin = if cfg!(target_os = "windows") {
            dir.join("bin").join("java.exe")
        } else {
            dir.join("bin").join("java")
        };

        let installed = bin.exists();
        results.push(RuntimeInfo {
            version: ver,
            is_installed: installed,
            path: if installed { bin.to_string_lossy().to_string() } else { String::new() },
        });
    }

    Ok(results)
}

#[command]
pub async fn install_specific_runtime(app: AppHandle, version: u32) -> Result<String, String> {
    let runtime_mgr = RuntimeManager::new().map_err(|e| e.to_string())?;
    let path = runtime_mgr.ensure_java_runtime(&app, version).await?;
    Ok(path.to_string_lossy().to_string())
}

#[derive(Serialize)]
pub struct AppStorageUsage {
    pub total_mb: f64,
    pub servers_mb: f64,
    pub runtimes_mb: f64,
    pub tools_mb: f64,
    pub cache_mb: f64,
    pub appdata_path: String,
    pub is_installed_bundle: bool,
}

fn get_dir_size_bytes(path: &std::path::Path) -> u64 {
    if !path.exists() {
        return 0;
    }
    let mut size = 0;
    if let Ok(entries) = fs::read_dir(path) {
        for entry in entries.flatten() {
            let p = entry.path();
            if p.is_dir() {
                size += get_dir_size_bytes(&p);
            } else if let Ok(meta) = entry.metadata() {
                size += meta.len();
            }
        }
    }
    size
}

#[cfg(target_os = "windows")]
fn find_windows_uninstaller() -> Option<std::path::PathBuf> {
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            let sibling_uninstaller = exe_dir.join("uninstall.exe");
            if sibling_uninstaller.exists() {
                return Some(sibling_uninstaller);
            }
        }
    }

    if let Some(local_dir) = dirs::data_local_dir() {
        let user_uninstaller = local_dir.join("UvarniaHost").join("uninstall.exe");
        if user_uninstaller.exists() {
            return Some(user_uninstaller);
        }
    }

    if let Ok(program_files) = std::env::var("ProgramFiles") {
        let machine_uninstaller = std::path::PathBuf::from(program_files)
            .join("UvarniaHost")
            .join("uninstall.exe");
        if machine_uninstaller.exists() {
            return Some(machine_uninstaller);
        }
    }

    None
}

#[command]
pub fn get_storage_usage() -> Result<AppStorageUsage, String> {
    let appdata = dirs::data_dir()
        .ok_or_else(|| "Could not locate AppData directory".to_string())?
        .join("MinecraftServerManager");

    let servers_bytes = get_dir_size_bytes(&appdata.join("servers"));
    let runtimes_bytes = get_dir_size_bytes(&appdata.join("runtimes"));
    let tools_bytes = get_dir_size_bytes(&appdata.join("tools"));

    let mut cache_bytes = 0u64;
    if let Some(local_dir) = dirs::data_local_dir() {
        cache_bytes += get_dir_size_bytes(&local_dir.join("com.uvarniahost.desktop"));
        cache_bytes += get_dir_size_bytes(&local_dir.join("com.uvarniahost.app"));
    }

    let total_bytes = servers_bytes + runtimes_bytes + tools_bytes + cache_bytes;

    #[cfg(target_os = "windows")]
    let is_installed = find_windows_uninstaller().is_some();
    #[cfg(not(target_os = "windows"))]
    let is_installed = false;

    Ok(AppStorageUsage {
        total_mb: (total_bytes as f64) / 1024.0 / 1024.0,
        servers_mb: (servers_bytes as f64) / 1024.0 / 1024.0,
        runtimes_mb: (runtimes_bytes as f64) / 1024.0 / 1024.0,
        tools_mb: (tools_bytes as f64) / 1024.0 / 1024.0,
        cache_mb: (cache_bytes as f64) / 1024.0 / 1024.0,
        appdata_path: appdata.to_string_lossy().to_string(),
        is_installed_bundle: is_installed,
    })
}

#[command]
pub fn clean_temporary_cache() -> Result<AppStorageUsage, String> {
    if let Some(local_dir) = dirs::data_local_dir() {
        let _ = fs::remove_dir_all(local_dir.join("com.uvarniahost.desktop"));
        let _ = fs::remove_dir_all(local_dir.join("com.uvarniahost.app"));
    }
    get_storage_usage()
}

#[command]
pub async fn uninstall_application(app: AppHandle) -> Result<(), String> {
    let appdata = dirs::data_dir()
        .ok_or_else(|| "Could not locate AppData directory".to_string())?
        .join("MinecraftServerManager");

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;

        let local_data = dirs::data_local_dir()
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_default();
        let appdata_str = appdata.to_string_lossy().to_string();
        let uninstaller_cmd = find_windows_uninstaller()
            .map(|p| format!("start /wait \"\" \"{}\" /S", p.to_string_lossy()))
            .unwrap_or_default();

        let bat_content = format!(
            r#"@echo off
timeout /t 2 /nobreak > NUL
taskkill /F /IM "playit.exe" > NUL 2>&1
if exist "{appdata_str}" rmdir /s /q "{appdata_str}"
if exist "{local_data}\com.uvarniahost.desktop" rmdir /s /q "{local_data}\com.uvarniahost.desktop"
if exist "{local_data}\com.uvarniahost.app" rmdir /s /q "{local_data}\com.uvarniahost.app"
{uninstaller_cmd}
powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.MessageBox]::Show('UvarniaHost et toutes ses donnees (serveurs, runtimes, caches AppData) ont ete supprimes avec succes de votre ordinateur.', 'UvarniaHost - Desinstallation terminee', [System.Windows.Forms.MessageBoxButtons]::OK, [System.Windows.Forms.MessageBoxIcon]::Information)"
del "%~f0"
"#
        );

        let temp_bat = std::env::temp_dir().join("uvarnia_uninstall.bat");
        fs::write(&temp_bat, bat_content).map_err(|e| e.to_string())?;

        let mut cmd = std::process::Command::new("cmd.exe");
        cmd.arg("/C").arg(&temp_bat);
        cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
        cmd.spawn().map_err(|e| e.to_string())?;
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = fs::remove_dir_all(&appdata);
        if let Some(local_dir) = dirs::data_local_dir() {
            let _ = fs::remove_dir_all(local_dir.join("com.uvarniahost.desktop"));
            let _ = fs::remove_dir_all(local_dir.join("com.uvarniahost.app"));
        }
    }

    app.exit(0);
    Ok(())
}
