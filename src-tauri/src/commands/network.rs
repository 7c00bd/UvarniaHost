use std::net::UdpSocket;
use std::process::Stdio;
use std::sync::Arc;
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Child;
use tokio::sync::Mutex;
use tauri::{command, AppHandle, Emitter, State};
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct PlayitStatus {
    pub is_running: bool,
    pub status: String, // "stopped" | "downloading" | "starting" | "waiting_claim" | "online" | "error"
    pub claim_url: Option<String>,
    pub tunnel_address: Option<String>,
    pub last_log: Option<String>,
}

pub struct PlayitManager {
    child_process: Arc<Mutex<Option<Child>>>,
    status: Arc<Mutex<PlayitStatus>>,
}

impl PlayitManager {
    pub fn new() -> Self {
        Self {
            child_process: Arc::new(Mutex::new(None)),
            status: Arc::new(Mutex::new(PlayitStatus {
                is_running: false,
                status: "stopped".to_string(),
                claim_url: None,
                tunnel_address: None,
                last_log: None,
            })),
        }
    }
}

fn get_tools_dir() -> Result<std::path::PathBuf, String> {
    let app_dir = dirs::data_dir()
        .ok_or_else(|| "Failed to resolve AppData directory".to_string())?
        .join("MinecraftServerManager")
        .join("tools");
    if !app_dir.exists() {
        std::fs::create_dir_all(&app_dir).map_err(|e| e.to_string())?;
    }
    Ok(app_dir)
}

fn get_playit_binary_path() -> Result<std::path::PathBuf, String> {
    let dir = get_tools_dir()?;
    #[cfg(target_os = "windows")]
    {
        Ok(dir.join("playit.exe"))
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(dir.join("playit"))
    }
}

async fn ensure_playit_binary(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    let binary_path = get_playit_binary_path()?;
    if binary_path.exists() {
        return Ok(binary_path);
    }

    let _ = app.emit("playit-status-log", "Downloading official Playit.gg tunneling binary...");

    let download_url = "https://github.com/playit-cloud/playit-agent/releases/latest/download/playit-windows-x86_64.exe";
    let client = reqwest::Client::builder()
        .user_agent("UvarniaHost/0.1.0")
        .build()
        .map_err(|e| e.to_string())?;

    let response = client
        .get(download_url)
        .send()
        .await
        .map_err(|e| format!("Failed to initiate Playit download: {}", e))?;

    if !response.status().is_success() {
        return Err(format!("Download failed with status: {}", response.status()));
    }

    let bytes = response
        .bytes()
        .await
        .map_err(|e| format!("Failed to read Playit binary payload: {}", e))?;

    std::fs::write(&binary_path, &bytes)
        .map_err(|e| format!("Failed to write Playit executable: {}", e))?;

    let _ = app.emit("playit-status-log", "Playit.gg binary installed successfully.");
    Ok(binary_path)
}

#[command]
pub fn get_local_ip_address() -> Result<String, String> {
    let socket = UdpSocket::bind("0.0.0.0:0").map_err(|e| e.to_string())?;
    socket.connect("8.8.8.8:80").map_err(|e| e.to_string())?;
    let local_addr = socket.local_addr().map_err(|e| e.to_string())?;
    Ok(local_addr.ip().to_string())
}

#[command]
pub async fn get_playit_status(
    state: State<'_, Arc<PlayitManager>>,
) -> Result<PlayitStatus, String> {
    let st = state.status.lock().await;
    Ok(st.clone())
}

#[command]
pub async fn start_playit_tunnel(
    app: AppHandle,
    state: State<'_, Arc<PlayitManager>>,
) -> Result<PlayitStatus, String> {
    let mut proc_lock = state.child_process.lock().await;
    if proc_lock.is_some() {
        let status_lock = state.status.lock().await;
        return Ok(status_lock.clone());
    }

    {
        let mut status_lock = state.status.lock().await;
        status_lock.is_running = true;
        status_lock.status = "downloading".to_string();
        status_lock.claim_url = None;
        status_lock.tunnel_address = None;
        status_lock.last_log = Some("Preparing Playit.gg tunneling service...".to_string());
        let _ = app.emit("playit-status-changed", &*status_lock);
    }

    let binary_path = match ensure_playit_binary(&app).await {
        Ok(p) => p,
        Err(err) => {
            let mut status_lock = state.status.lock().await;
            status_lock.is_running = false;
            status_lock.status = "error".to_string();
            status_lock.last_log = Some(format!("Error: {}", err));
            let _ = app.emit("playit-status-changed", &*status_lock);
            let _ = app.emit("playit-status-log", &format!("[ERROR] {}", err));
            return Err(err);
        }
    };

    let tools_dir = get_tools_dir()?;
    let mut std_cmd = std::process::Command::new(&binary_path);
    std_cmd.current_dir(&tools_dir);

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        std_cmd.creation_flags(0x08000000); // CREATE_NO_WINDOW
    }

    let mut cmd = tokio::process::Command::from(std_cmd);
    cmd.stdout(Stdio::piped());
    cmd.stderr(Stdio::piped());

    let mut child = cmd.spawn().map_err(|e| format!("Failed to spawn playit process: {}", e))?;
    let stdout = child.stdout.take().ok_or("Failed to bind playit stdout")?;
    let stderr = child.stderr.take().ok_or("Failed to bind playit stderr")?;

    {
        let mut status_lock = state.status.lock().await;
        status_lock.status = "starting".to_string();
        let _ = app.emit("playit-status-changed", &*status_lock);
    }

    let app_handle = app.clone();
    let status_arc = Arc::clone(&state.status);

    let claim_regex = regex::Regex::new(r"https?://playit\.gg/claim/([a-zA-Z0-9_\-]+)").unwrap();
    let tunnel_regex = regex::Regex::new(r"([a-zA-Z0-9\-]+\.(?:joinmc\.link|gl\.joinmc\.link|craft\.joinmc\.link|playit\.gg)(?::\d+)?)").unwrap();

    *proc_lock = Some(child);
    drop(proc_lock);

    let app_handle_exit = app.clone();
    let proc_arc_cleanup = Arc::clone(&state.child_process);
    let status_arc_cleanup = Arc::clone(&state.status);

    tokio::spawn(async move {
        let mut lines = BufReader::new(stdout).lines();
        while let Ok(Some(line)) = lines.next_line().await {
            let _ = app_handle.emit("playit-status-log", &line);

            let mut changed = false;
            let mut st = status_arc.lock().await;
            st.last_log = Some(line.clone());

            if let Some(cap) = claim_regex.captures(&line) {
                if let Some(m) = cap.get(0) {
                    st.claim_url = Some(m.as_str().to_string());
                    st.status = "waiting_claim".to_string();
                    changed = true;
                }
            }

            if let Some(cap) = tunnel_regex.captures(&line) {
                if let Some(m) = cap.get(0) {
                    st.tunnel_address = Some(m.as_str().to_string());
                    st.status = "online".to_string();
                    changed = true;
                }
            }

            if changed {
                let _ = app_handle.emit("playit-status-changed", &*st);
            }
        }

        // Stdout closed -> process has finished/exited
        let mut proc_lock = proc_arc_cleanup.lock().await;
        *proc_lock = None;

        let mut st = status_arc_cleanup.lock().await;
        st.is_running = false;
        st.status = "stopped".to_string();
        let _ = app_handle_exit.emit("playit-status-changed", &*st);
        let _ = app_handle_exit.emit("playit-status-log", "[INFO] Playit process stopped.");
    });

    let app_handle_err = app.clone();
    tokio::spawn(async move {
        let mut lines = BufReader::new(stderr).lines();
        while let Ok(Some(line)) = lines.next_line().await {
            let _ = app_handle_err.emit("playit-status-log", &format!("[STDERR] {}", line));
        }
    });

    let current_st = state.status.lock().await.clone();
    Ok(current_st)
}

#[command]
pub async fn stop_playit_tunnel(
    app: AppHandle,
    state: State<'_, Arc<PlayitManager>>,
) -> Result<(), String> {
    let mut lock = state.child_process.lock().await;
    if let Some(mut child) = lock.take() {
        let _ = child.kill().await;
    }

    let mut st = state.status.lock().await;
    st.is_running = false;
    st.status = "stopped".to_string();
    let _ = app.emit("playit-status-changed", &*st);
    let _ = app.emit("playit-status-log", "[INFO] Playit tunnel stopped.");
    Ok(())
}

#[command]
pub fn open_external_url(url: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", &url])
            .spawn()
            .map_err(|e| format!("Failed to open browser URL: {}", e))?;
        Ok(())
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&url)
            .spawn()
            .map_err(|e| format!("Failed to open browser URL: {}", e))?;
        Ok(())
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&url)
            .spawn()
            .map_err(|e| format!("Failed to open browser URL: {}", e))?;
        Ok(())
    }
}
