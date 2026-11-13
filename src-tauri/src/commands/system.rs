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
