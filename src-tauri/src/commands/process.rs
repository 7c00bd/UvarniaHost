use std::sync::Arc;
use tauri::{command, AppHandle, State};
use crate::commands::persistence::load_server_profiles;
use crate::services::process_manager::ProcessManager;
use crate::services::runtime_manager::RuntimeManager;
use crate::services::server_installer::ServerInstaller;

#[command]
pub async fn start_server(
    app: AppHandle,
    state: State<'_, Arc<ProcessManager>>,
    server_id: String,
    mut java_path: String,
    server_dir: String,
    server_jar: String,
    min_ram_mb: u32,
    max_ram_mb: u32,
    cpu_cores: Option<u32>,
    custom_jvm_args: Option<String>,
) -> Result<u32, String> {
    if java_path.contains("java-8") || !std::path::Path::new(&java_path).exists() {
        if let Some(sys_java) = RuntimeManager::find_system_java_for_version(25) {
            java_path = sys_java.to_string_lossy().to_string();
        }
    }

    state
        .spawn_server(
            app,
            server_id,
            java_path,
            server_dir,
            server_jar,
            min_ram_mb,
            max_ram_mb,
            cpu_cores,
            custom_jvm_args,
        )
        .await
}

#[command]
pub async fn send_server_command(
    state: State<'_, Arc<ProcessManager>>,
    server_id: String,
    command: String,
) -> Result<(), String> {
    state.send_command(&server_id, &command).await
}

#[command]
pub async fn stop_server(
    state: State<'_, Arc<ProcessManager>>,
    server_id: String,
) -> Result<(), String> {
    state.stop_server(&server_id).await
}

#[command]
pub async fn stop_server_and_wait(
    state: State<'_, Arc<ProcessManager>>,
    server_id: String,
) -> Result<(), String> {
    state.stop_server_and_wait(&server_id).await
}

#[command]
pub async fn kill_server(
    state: State<'_, Arc<ProcessManager>>,
    server_id: String,
) -> Result<(), String> {
    state.kill_server(&server_id).await
}

#[command]
pub async fn ensure_java_runtime(
    app: AppHandle,
    mc_version: String,
) -> Result<String, String> {
    let runtime_mgr = RuntimeManager::new().map_err(|e| e.to_string())?;
    let java_ver = RuntimeManager::resolve_required_java_version(&mc_version);
    let path = runtime_mgr.ensure_java_runtime(&app, java_ver).await?;
    Ok(path.to_string_lossy().to_string())
}

#[command]
pub async fn install_server(
    app: AppHandle,
    server_id: String,
    server_type: String,
    mc_version: String,
    custom_jar_path: Option<String>,
) -> Result<String, String> {
    let jar_path = ServerInstaller::install_server(&app, &server_id, &server_type, &mc_version, custom_jar_path).await?;
    Ok(jar_path.to_string_lossy().to_string())
}

#[command]
pub async fn reinstall_server(
    app: AppHandle,
    server_id: String,
) -> Result<String, String> {
    let profiles = load_server_profiles().await?;
    let profile = profiles.into_iter().find(|p| p.id == server_id)
        .ok_or_else(|| "Server profile not found".to_string())?;

    let jar_path = ServerInstaller::install_server(
        &app,
        &profile.id,
        &profile.server_type,
        &profile.version,
        None,
    ).await?;

    Ok(jar_path.to_string_lossy().to_string())
}
