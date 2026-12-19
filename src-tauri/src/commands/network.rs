use serde::Serialize;
use std::net::UdpSocket;
use std::process::Stdio;
use std::sync::Arc;
use tauri::{command, AppHandle, Emitter, State};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Child;
use tokio::sync::Mutex;

#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
pub struct PlayitRoute {
    pub address: String,
    pub local_port: u16,
}

#[derive(Serialize, Clone, Debug)]
pub struct PlayitStatus {
    pub is_running: bool,
    pub status: String,
    pub claim_url: Option<String>,
    pub routes: Vec<PlayitRoute>,
    pub disabled_ports: Vec<u16>,
    pub last_log: Option<String>,
}

pub struct PlayitManager {
    child_process: Arc<Mutex<Option<Child>>>,
    status: Arc<Mutex<PlayitStatus>>,
    provision: Mutex<()>,
}

impl PlayitManager {
    pub fn new() -> Self {
        Self {
            child_process: Arc::new(Mutex::new(None)),
            provision: Mutex::new(()),
            status: Arc::new(Mutex::new(PlayitStatus {
                is_running: false,
                status: "stopped".into(),
                claim_url: None,
                routes: Vec::new(),
                disabled_ports: Vec::new(),
                last_log: None,
            })),
        }
    }
}

fn parse_playit_route(line: &str) -> Option<PlayitRoute> {
    let (address, target) = line.trim().split_once(" => ")?;
    let (origin, details) = target.split_once(" (")?;
    let details = details.strip_suffix(')')?;
    if details != "minecraft-java"
        && !details.starts_with("proto: Tcp,")
        && !details.starts_with("proto: Both,")
    {
        return None;
    }
    let (host, port) = origin.rsplit_once(':')?;
    let ip: std::net::IpAddr = host.trim_matches(['[', ']']).parse().ok()?;
    if !ip.is_loopback() && !ip.is_unspecified() {
        // A tunnel on the same agent can also point to a different LAN machine.
        let local_ip = get_local_ip_address().ok()?;
        if ip.to_string() != local_ip {
            return None;
        }
    }
    if !address.contains('.')
        || !address
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b".-:".contains(&c))
    {
        return None;
    }
    Some(PlayitRoute {
        address: address.to_string(),
        local_port: port.parse().ok()?,
    })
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
        Ok(dir.join("playit-cli-v0.16.5.exe"))
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(dir.join("playit-cli-v0.16.5"))
    }
}

async fn ensure_playit_binary(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    let binary_path = get_playit_binary_path()?;
    if binary_path.exists() {
        return Ok(binary_path);
    }

    let _ = app.emit(
        "playit-status-log",
        "Downloading official Playit.gg tunneling binary...",
    );

    let download_url = if cfg!(target_os = "windows") {
        "https://github.com/playit-cloud/playit-agent/releases/download/v0.16.5/playit-windows-x86_64-signed.exe"
    } else if cfg!(target_arch = "aarch64") {
        "https://github.com/playit-cloud/playit-agent/releases/download/v0.16.5/playit-linux-aarch64"
    } else {
        "https://github.com/playit-cloud/playit-agent/releases/download/v0.16.5/playit-linux-amd64"
    };
    let client = reqwest::Client::builder()
        .user_agent("UvarniaHost/0.1.0")
        .timeout(std::time::Duration::from_secs(60))
        .build()
        .map_err(|e| e.to_string())?;

    let response = client
        .get(download_url)
        .send()
        .await
        .map_err(|e| format!("Failed to initiate Playit download: {}", e))?;

    if !response.status().is_success() {
        return Err(format!(
            "Download failed with status: {}",
            response.status()
        ));
    }

    let bytes = response
        .bytes()
        .await
        .map_err(|e| format!("Failed to read Playit binary payload: {}", e))?;

    let partial = binary_path.with_extension("download");
    std::fs::write(&partial, &bytes)
        .map_err(|e| format!("Failed to write Playit executable: {}", e))?;

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        std::fs::set_permissions(&partial, std::fs::Permissions::from_mode(0o755))
            .map_err(|error| error.to_string())?;
    }

    std::fs::rename(&partial, &binary_path).map_err(|error| error.to_string())?;
    let _ = app.emit(
        "playit-status-log",
        "Playit.gg binary installed successfully.",
    );
    Ok(binary_path)
}

#[command]
pub fn get_local_ip_address() -> Result<String, String> {
    let socket = UdpSocket::bind("0.0.0.0:0").map_err(|e| e.to_string())?;
    socket.connect("8.8.8.8:80").map_err(|e| e.to_string())?;
    let local_addr = socket.local_addr().map_err(|e| e.to_string())?;
    Ok(local_addr.ip().to_string())
}

#[cfg(windows)]
async fn installed_playit_routes() -> Option<PlayitStatus> {
    use tokio::io::AsyncWriteExt;
    use tokio::net::windows::named_pipe::ClientOptions;

    tokio::time::timeout(std::time::Duration::from_secs(2), async {
        let pipe = ClientOptions::new().open(r"\\.\pipe\playitd-system").ok()?;
        let (reader, mut writer) = tokio::io::split(pipe);
        let mut lines = BufReader::new(reader).lines();
        let hello: serde_json::Value =
            serde_json::from_str(&lines.next_line().await.ok()??).ok()?;
        if hello["message_kind"] != "hello" {
            return None;
        }
        let version = hello["data"]["protocol"]["ipc_version"].as_u64()?;
        let request = serde_json::json!({
            "ipc_version": version, "request_id": 1, "request": {"type": "get_state"}
        });
        writer
            .write_all(format!("{request}\n").as_bytes())
            .await
            .ok()?;
        let reply: serde_json::Value =
            serde_json::from_str(&lines.next_line().await.ok()??).ok()?;
        let state = &reply["data"]["response"]["data"];
        if reply["message_kind"] != "response" {
            return None;
        }
        if state["state"] != "running" {
            return Some(PlayitStatus {
                is_running: true,
                status: match state["state"].as_str()? {
                    "waiting_for_secret" => "no_agent",
                    "has_invalid_secret" => "invalid_agent",
                    "starting" => "starting",
                    _ => "external_unavailable",
                }
                .into(),
                claim_url: None,
                routes: Vec::new(),
                disabled_ports: Vec::new(),
                last_log: None,
            });
        }
        let tunnels = state["data"]["tunnels"].as_array()?;
        let mut routes = Vec::new();
        let mut disabled_ports = Vec::new();
        for tunnel in tunnels {
            let Some(route) = tunnel["display_address"]
                .as_str()
                .zip(tunnel["destination"].as_str())
                .and_then(|(address, destination)| {
                    parse_playit_route(&format!(
                        "{address} => {destination} (proto: Tcp, port count: 1)"
                    ))
                })
            else {
                continue;
            };
            if tunnel["is_disabled"] == true {
                disabled_ports.push(route.local_port);
            } else {
                routes.push(route);
            }
        }
        Some(PlayitStatus {
            is_running: true,
            status: "external".into(),
            claim_url: None,
            routes,
            disabled_ports,
            last_log: None,
        })
    })
    .await
    .ok()?
}

#[cfg(not(windows))]
async fn installed_playit_routes() -> Option<PlayitStatus> {
    None
}

#[command]
pub async fn get_playit_status(
    state: State<'_, Arc<PlayitManager>>,
    managed_only: Option<bool>,
) -> Result<PlayitStatus, String> {
    if managed_only != Some(true) {
        if let Some(status) = installed_playit_routes().await {
            return Ok(status);
        }
        let mut status = state.status.lock().await.clone();
        status.status = "service_stopped".into();
        status.is_running = false;
        status.routes.clear();
        status.disabled_ports.clear();
        status.claim_url = None;
        status.last_log = None;
        return Ok(status);
    }
    Ok(state.status.lock().await.clone())
}

#[command]
pub async fn control_installed_playit(start: bool) -> Result<(), String> {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let program_files = std::env::var_os("ProgramW6432")
            .or_else(|| std::env::var_os("ProgramFiles"))
            .ok_or("Program Files is unavailable")?;
        let path = std::path::PathBuf::from(program_files).join("playit_gg/bin/playit.exe");
        let mut cli = std::process::Command::new(path);
        cli.creation_flags(0x08000000)
            .arg(if start { "start" } else { "stop" });
        let result = tokio::time::timeout(
            std::time::Duration::from_secs(15),
            tokio::process::Command::from(cli)
                .kill_on_drop(true)
                .output(),
        )
        .await
        .map_err(|_| "Playit service did not respond")?
        .map_err(|error| error.to_string())?;
        if !result.status.success() {
            return Err(String::from_utf8_lossy(&result.stderr).trim().to_string());
        }
        Ok(())
    }
    #[cfg(not(windows))]
    {
        let _ = start;
        Err("The installed Playit Windows service is unavailable on this platform".into())
    }
}

fn managed_playit_dir() -> Result<std::path::PathBuf, String> {
    let dir = get_tools_dir()?.join("playit-profile");
    let mut builder = std::fs::DirBuilder::new();
    builder.recursive(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::DirBuilderExt;
        builder.mode(0o700);
    }
    builder.create(&dir).map_err(|error| error.to_string())?;
    Ok(dir)
}

fn playit_config_path() -> Result<std::path::PathBuf, String> {
    let dir = managed_playit_dir()?;
    let managed = dir.join("playit.toml");
    if managed.exists() || dir.join("reset").exists() {
        return Ok(managed);
    }
    let local = get_tools_dir()?.join("playit.toml");
    let mut legacy = vec![local];
    #[cfg(target_os = "linux")]
    legacy.push("/etc/playit/playit.toml".into());
    if let Some(config) = dirs::config_local_dir() {
        legacy.push(config.join("playit_gg").join("playit.toml"));
    }
    Ok(legacy
        .into_iter()
        .find(|path| path.is_file())
        .unwrap_or(managed))
}

fn read_playit_key(config: &str) -> Option<&str> {
    let trimmed = config.trim();
    let candidate = if trimmed.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        trimmed
    } else {
        config.lines().find_map(|line| {
            let (field, value) = line.split_once('=')?;
            if field.trim() != "secret_key" {
                return None;
            }
            value
                .trim()
                .strip_prefix('"')?
                .split_once('"')
                .map(|(key, _)| key)
        })?
    };
    (!candidate.is_empty()
        && candidate.len() % 2 == 0
        && candidate.bytes().all(|byte| byte.is_ascii_hexdigit()))
    .then_some(candidate)
}

fn playit_api_routes(data: &serde_json::Value) -> Option<Vec<PlayitRoute>> {
    if data["status"] != "success" {
        return None;
    }
    let tunnels = data["data"]["tunnels"].as_array()?;
    Some(
        tunnels
            .iter()
            .filter_map(|tunnel| {
                if !tunnel["disabled"].is_null()
                    || !matches!(tunnel["proto"].as_str(), Some("tcp" | "both"))
                {
                    return None;
                }
                let domain = tunnel["custom_domain"]
                    .as_str()
                    .filter(|value| !value.is_empty())
                    .or_else(|| tunnel["assigned_domain"].as_str())?;
                let public = if tunnel["tunnel_type"] == "minecraft-java" {
                    domain.to_string()
                } else {
                    let port = tunnel["port"]["from"].as_u64()?;
                    format!("{domain}:{port}")
                };
                parse_playit_route(&format!(
                    "{} => {}:{} (proto: Tcp, port count: 1)",
                    public,
                    tunnel["local_ip"].as_str()?,
                    tunnel["local_port"].as_u64()?,
                ))
            })
            .collect(),
    )
}

async fn fetch_playit_routes(
    client: &reqwest::Client,
    config_path: &std::path::Path,
) -> Option<Vec<PlayitRoute>> {
    let config = tokio::fs::read_to_string(config_path).await.ok()?;
    let key = read_playit_key(&config)?;
    let response: serde_json::Value = client
        .post("https://api.playit.gg/agents/rundata")
        .header(reqwest::header::AUTHORIZATION, format!("Agent-Key {key}"))
        .json(&serde_json::json!({}))
        .send()
        .await
        .ok()?
        .error_for_status()
        .ok()?
        .json()
        .await
        .ok()?;
    playit_api_routes(&response)
}

async fn spawn_playit(app: &AppHandle) -> Result<(Child, std::path::PathBuf), String> {
    let binary = ensure_playit_binary(app).await?;
    let mut command = std::process::Command::new(binary);
    let config = playit_config_path()?;
    let has_key = tokio::fs::read_to_string(&config)
        .await
        .ok()
        .is_some_and(|content| read_playit_key(&content).is_some());
    command
        .current_dir(get_tools_dir()?)
        .arg("--secret_path")
        .arg(&config);
    if !has_key {
        // The claim URL is logged on one line. Avoid the interactive terminal
        // renderer, which may not display it through a hidden Windows process.
        command.arg("--stdout");
    }
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000);
    }
    tokio::process::Command::from(command)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true)
        .spawn()
        .map(|child| (child, config))
        .map_err(|error| format!("Failed to start Playit: {error}"))
}

#[command]
pub async fn start_playit_tunnel(
    app: AppHandle,
    state: State<'_, Arc<PlayitManager>>,
) -> Result<(), String> {
    let mut process = state.child_process.lock().await;
    if process.is_some() {
        return Ok(());
    }
    {
        let mut status = state.status.lock().await;
        status.is_running = true;
        status.status = "starting".into();
        status.claim_url = None;
        status.routes.clear();
        status.last_log = None;
        let _ = app.emit("playit-status-changed", &*status);
    }
    let (mut child, config) = match spawn_playit(&app).await {
        Ok(child) => child,
        Err(error) => {
            let mut status = state.status.lock().await;
            status.is_running = false;
            status.status = "error".into();
            status.last_log = Some(error.clone());
            let _ = app.emit("playit-status-changed", &*status);
            return Err(error);
        }
    };
    let pid = child.id();
    let mut stdout = BufReader::new(child.stdout.take().expect("piped Playit stdout")).lines();
    let mut stderr = BufReader::new(child.stderr.take().expect("piped Playit stderr")).lines();
    *process = Some(child);

    let processes = Arc::clone(&state.child_process);
    let status = Arc::clone(&state.status);
    tokio::spawn(async move {
        let claim = regex::Regex::new(r"https://playit\.gg/claim/[a-zA-Z0-9_-]+").unwrap();
        let ansi = regex::Regex::new(r"\x1b\[[0-?]*[ -/]*[@-~]").unwrap();
        let report = regex::Regex::new(r"tunnel running, (\d+) tunnels? registered").unwrap();
        let mut remaining = 0usize;
        let mut routes = Vec::new();
        let mut stdout_open = true;
        let mut stderr_open = true;
        let started_at = std::time::Instant::now();
        let http = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(4))
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .ok();
        let mut api_check = tokio::time::interval(std::time::Duration::from_secs(8));
        let mut check = tokio::time::interval(std::time::Duration::from_secs(1));
        loop {
            let mut discovered_routes = None;
            let (line, stdout_line) = tokio::select! {
                _ = api_check.tick() => {
                    if let Some(client) = &http {
                        discovered_routes = fetch_playit_routes(client, &config).await;
                    }
                    (None, false)
                },
                result = stdout.next_line(), if stdout_open => match result {
                    Ok(Some(line)) => (Some(line), true),
                    _ => { stdout_open = false; (None, false) }
                },
                result = stderr.next_line(), if stderr_open => match result {
                    Ok(Some(line)) => (Some(line), false),
                    _ => { stderr_open = false; (None, false) }
                },
                _ = check.tick() => (None, false),
            };
            let mut process = processes.lock().await;
            let Some(child) = process.as_mut().filter(|child| child.id() == pid) else {
                break;
            };
            let mut status = status.lock().await;
            if let Some(discovered) = discovered_routes {
                if status.status != "online" {
                    status.status = "configured".into();
                }
                status.claim_url = None;
                status.routes = discovered;
                let _ = app.emit("playit-status-changed", &*status);
            }
            if status.status == "starting" && started_at.elapsed().as_secs() >= 25 {
                status.status = "unconfirmed".into();
                let _ = app.emit("playit-status-changed", &*status);
            }
            if let Some(line) = line {
                let line = ansi.replace_all(&line, "").trim().to_string();
                if line.is_empty() {
                    continue;
                }
                if !line.starts_with("For more information, try") && !line.starts_with("Usage:") {
                    status.last_log = Some(line.clone());
                }
                let _ = app.emit("playit-status-log", &line);
                if line.contains("InvalidAgentKey") && status.status != "waiting_claim" {
                    status.status = "invalid_agent".into();
                    let _ = app.emit("playit-status-changed", &*status);
                }
                if let Some(url) = claim.find(&line) {
                    status.claim_url = Some(url.as_str().into());
                    status.status = "waiting_claim".into();
                    let _ = app.emit("playit-status-changed", &*status);
                }
                if stdout_line {
                    if let Some(report) = report.captures(&line) {
                        remaining = report[1].parse().unwrap_or(0);
                        routes.clear();
                        // Even a report with zero routes confirms the agent is connected.
                        status.status = "online".into();
                        status.claim_url = None;
                        // In stdout mode a report header may arrive without rows.
                        // The API refresh is authoritative for the tunnel list.
                        let _ = app.emit("playit-status-changed", &*status);
                    } else if remaining > 0 && line.contains(" => ") {
                        if let Some(route) = parse_playit_route(&line) {
                            if !routes.contains(&route) {
                                routes.push(route);
                            }
                        }
                        remaining -= 1;
                        if remaining == 0 {
                            status.routes.clone_from(&routes);
                            let _ = app.emit("playit-status-changed", &*status);
                        }
                    }
                }
            } else if !matches!(child.try_wait(), Ok(None)) {
                *process = None;
                status.is_running = false;
                status.status = "error".into();
                status.claim_url = None;
                status.routes.clear();
                let _ = app.emit("playit-status-changed", &*status);
                break;
            }
        }
    });
    Ok(())
}

#[command]
pub async fn stop_playit_tunnel(
    app: AppHandle,
    state: State<'_, Arc<PlayitManager>>,
) -> Result<(), String> {
    let mut process = state.child_process.lock().await;
    if let Some(child) = process.as_mut() {
        child.kill().await.map_err(|error| error.to_string())?;
    }
    *process = None;
    let mut status = state.status.lock().await;
    status.is_running = false;
    status.status = "stopped".into();
    status.claim_url = None;
    status.routes.clear();
    let _ = app.emit("playit-status-changed", &*status);
    Ok(())
}

#[command]
pub async fn create_playit_minecraft_tunnel(
    state: State<'_, Arc<PlayitManager>>,
    server_port: u16,
) -> Result<(), String> {
    if server_port == 0 {
        return Err("Invalid Minecraft port".into());
    }
    let _provision = state.provision.lock().await;
    if state.child_process.lock().await.is_none() {
        return Err("Start the UvarniaHost Playit agent first".into());
    }
    let config = tokio::fs::read_to_string(playit_config_path()?)
        .await
        .map_err(|_| "Link the UvarniaHost agent to your Playit account first")?;
    let key = read_playit_key(&config).ok_or("The Playit agent key is invalid")?;
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(8))
        .build()
        .map_err(|error| error.to_string())?;
    let response: serde_json::Value = client
        .post("https://api.playit.gg/agents/rundata")
        .header(reqwest::header::AUTHORIZATION, format!("Agent-Key {key}"))
        .json(&serde_json::json!({}))
        .send()
        .await
        .map_err(|_| "Playit could not be reached")?
        .json()
        .await
        .map_err(|_| "Playit returned an unexpected response")?;
    if response["status"] != "success" {
        return Err("Playit refused the agent key. Link the agent again.".into());
    }
    let data = &response["data"];
    let tunnels = data["tunnels"]
        .as_array()
        .ok_or("Playit did not return the existing tunnels")?;
    if tunnels.iter().any(|tunnel| {
        tunnel["local_port"].as_u64() == Some(u64::from(server_port))
            && matches!(tunnel["proto"].as_str(), Some("tcp" | "both"))
    }) {
        return Err("A Playit tunnel already targets this port. Manage it in Playit.".into());
    }
    let agent_id = data["agent_id"]
        .as_str()
        .ok_or("Playit did not return the agent ID")?;
    let result: serde_json::Value = client.post("https://api.playit.gg/tunnels/create")
        .header(reqwest::header::AUTHORIZATION, format!("Agent-Key {key}"))
        .json(&serde_json::json!({
            "name": format!("UvarniaHost Minecraft {server_port}"),
            "tunnel_type": "minecraft-java", "port_type": "tcp", "port_count": 1,
            "origin": {"type": "agent", "data": {"agent_id": agent_id, "local_ip": "127.0.0.1", "local_port": server_port}},
            "enabled": true
        })).send().await.map_err(|_| "Playit could not be reached. Check the tunnel list before trying again.")?
        .json().await.map_err(|_| "Playit returned an unexpected response. Check the tunnel list before trying again.")?;
    if result["status"] != "success" {
        return Err("Playit declined automatic creation. Open Playit to finish the setup.".into());
    }
    Ok(())
}

#[command]
pub async fn reset_playit_tunnel(
    app: AppHandle,
    state: State<'_, Arc<PlayitManager>>,
) -> Result<(), String> {
    let mut process = state.child_process.lock().await;
    if let Some(child) = process.as_mut() {
        if child
            .try_wait()
            .map_err(|error| error.to_string())?
            .is_none()
        {
            child.kill().await.map_err(|error| error.to_string())?;
        }
    }
    *process = None;
    let mut status = state.status.lock().await;
    status.is_running = false;
    status.status = "stopped".into();
    status.claim_url = None;
    status.routes.clear();
    status.last_log = None;
    let _ = app.emit("playit-status-changed", &*status);
    let dir = managed_playit_dir()?;
    std::fs::write(dir.join("reset"), []).map_err(|error| error.to_string())?;
    match std::fs::remove_file(dir.join("playit.toml")) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(error.to_string()),
    }
}

#[command]
pub fn open_external_url(url: String) -> Result<(), String> {
    let parsed = reqwest::Url::parse(&url).map_err(|error| error.to_string())?;
    if parsed.scheme() != "https" || parsed.host_str() != Some("playit.gg") {
        return Err("Only Playit HTTPS links can be opened here".into());
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("rundll32.exe")
            .args(["url.dll,FileProtocolHandler", parsed.as_str()])
            .spawn()
            .map_err(|error| error.to_string())?;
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
        if std::process::Command::new("xdg-open")
            .arg(&url)
            .spawn()
            .is_err()
        {
            let _ = std::process::Command::new("gio")
                .args(["open", &url])
                .spawn();
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::{parse_playit_route, playit_api_routes, read_playit_key, PlayitRoute};

    #[cfg(windows)]
    #[tokio::test]
    #[ignore = "requires a running Playit Windows service with at least one local tunnel"]
    async fn reads_live_installed_playit_tunnel() {
        let status = super::installed_playit_routes()
            .await
            .expect("running service");
        assert_eq!(status.status, "external");
        assert!(!status.routes.is_empty() || !status.disabled_ports.is_empty());
    }

    #[test]
    fn reads_routes_from_agent_api_without_console_output() {
        let response = serde_json::json!({
            "status": "success",
            "data": {"tunnels": [
                {"assigned_domain": "public.example.org", "tunnel_type": "minecraft-java",
                 "proto": "tcp", "local_ip": "127.0.0.1", "local_port": 25565, "disabled": null},
                {"assigned_domain": "disabled.example.org", "tunnel_type": "minecraft-java",
                 "proto": "tcp", "local_ip": "127.0.0.1", "local_port": 25566, "disabled": "ByUser"}
            ]}
        });
        assert_eq!(
            playit_api_routes(&response),
            Some(vec![PlayitRoute {
                address: "public.example.org".into(),
                local_port: 25565
            }])
        );
        assert_eq!(
            playit_api_routes(&serde_json::json!({"status": "error"})),
            None
        );
    }

    #[test]
    fn accepts_legacy_toml_and_raw_agent_keys() {
        assert_eq!(read_playit_key("secret_key = \"a1b2\""), Some("a1b2"));
        assert_eq!(read_playit_key(" a1b2 "), Some("a1b2"));
        assert_eq!(read_playit_key("secret_key = \"invalid\""), None);
    }

    #[test]
    fn reads_public_address_and_its_local_minecraft_port() {
        assert_eq!(
            parse_playit_route("world.gl.at.ply.gg => 127.0.0.1:25566 (minecraft-java)"),
            Some(PlayitRoute {
                address: "world.gl.at.ply.gg".into(),
                local_port: 25566
            })
        );
        assert_eq!(
            parse_playit_route("mc.example.org:40000 => [::1]:25565 (proto: Tcp, port count: 1)"),
            Some(PlayitRoute {
                address: "mc.example.org:40000".into(),
                local_port: 25565
            })
        );
    }

    #[test]
    fn excludes_disabled_and_udp_routes() {
        assert!(parse_playit_route("example.org => 127.0.0.1:25565 (disabled)").is_none());
        assert!(parse_playit_route("example.org => 127.0.0.1:19132 (minecraft-bedrock)").is_none());
        assert!(
            parse_playit_route("Add tunnels here: https://playit.gg/account/agents/example")
                .is_none()
        );
    }
}
