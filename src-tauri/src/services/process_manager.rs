use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::process::Stdio;
use std::sync::Arc;
use std::time::Duration;
use sysinfo::System;
use tauri::{AppHandle, Emitter};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, ChildStdin, Command};
use tokio::sync::{watch, Mutex};

#[derive(Clone, Serialize, Deserialize, Debug)]
pub struct LogMessage {
    pub server_id: String,
    pub message: String,
    pub level: String, // "INFO", "WARN", "ERROR"
    pub timestamp: i64,
}

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum ServerStatus {
    Stopped,
    Starting,
    Running,
    Stopping,
    Crashed,
}

struct ManagedInstance {
    stdin: ChildStdin,
    pid: u32,
    exited: watch::Receiver<bool>,
}

pub struct ProcessManager {
    instances: Arc<Mutex<HashMap<String, ManagedInstance>>>,
}

impl ProcessManager {
    pub fn new() -> Self {
        Self {
            instances: Arc::new(Mutex::new(HashMap::new())),
        }
    }

    /// Kills any orphaned Java process that belongs to this specific server
    pub fn kill_orphaned_server_processes(server_id: &str) {
        let mut sys = System::new_all();
        sys.refresh_all();
        let marker = format!("uvarnia.server_id={}", server_id);

        for (pid, process) in sys.processes() {
            let is_target = process.cmd().iter().any(|arg| arg.contains(&marker));
            if is_target {
                let pid_u32 = pid.as_u32();
                #[cfg(target_os = "windows")]
                {
                    let _ = std::process::Command::new("taskkill")
                        .args(["/F", "/T", "/PID", &pid_u32.to_string()])
                        .output();
                }
                #[cfg(not(target_os = "windows"))]
                {
                    let _ = std::process::Command::new("kill")
                        .args(["-9", &pid_u32.to_string()])
                        .output();
                }
            }
        }
    }

    pub async fn spawn_server(
        &self,
        app: AppHandle,
        server_id: String,
        java_path: String,
        server_dir: String,
        server_jar: String,
        min_ram_mb: u32,
        max_ram_mb: u32,
        cpu_cores: Option<u32>,
        custom_jvm_args: Option<String>,
    ) -> Result<u32, String> {
        let mut instances = self.instances.lock().await;
        if instances.contains_key(&server_id) {
            return Err("Server instance is already running".to_string());
        }

        // 1. Force kill any orphaned / zombie Java process for this server before booting
        Self::kill_orphaned_server_processes(&server_id);

        // 2. Clear stale session.lock if left over
        let lock_path = std::path::Path::new(&server_dir)
            .join("world")
            .join("session.lock");
        if lock_path.exists() {
            let _ = std::fs::remove_file(lock_path);
        }

        // 3. Assemble arguments with unique process marker
        let mut args: Vec<String> = vec![
            format!("-Duvarnia.server_id={}", server_id),
            format!("-Xms{}M", min_ram_mb),
            format!("-Xmx{}M", max_ram_mb),
        ];

        if let Some(cores) = cpu_cores {
            if cores > 0 {
                args.push(format!("-XX:ActiveProcessorCount={}", cores));
            }
        }

        if let Some(custom) = custom_jvm_args {
            for arg in custom.split_whitespace() {
                if !arg.is_empty() {
                    args.push(arg.to_string());
                }
            }
        }

        args.push("-jar".to_string());
        args.push(server_jar);
        args.push("nogui".to_string());

        // World optimization and upgrade flags
        let flags_file = std::path::Path::new(&server_dir).join("uvarnia_world_flags.json");
        if let Ok(content) = std::fs::read_to_string(flags_file) {
            if let Ok(flags_map) = serde_json::from_str::<serde_json::Value>(&content) {
                if let Some(flags) = flags_map.get("flags").and_then(|f| f.as_object()) {
                    let mut force = false;
                    let mut erase = false;
                    for (_, v) in flags {
                        if v.get("force_upgrade")
                            .and_then(|b| b.as_bool())
                            .unwrap_or(false)
                        {
                            force = true;
                        }
                        if v.get("erase_cache")
                            .and_then(|b| b.as_bool())
                            .unwrap_or(false)
                        {
                            erase = true;
                        }
                    }
                    if force {
                        args.push("--forceUpgrade".to_string());
                    }
                    if erase {
                        args.push("--eraseCache".to_string());
                    }
                }
            }
        }

        let mut child: Child = Command::new(&java_path)
            .current_dir(&server_dir)
            .args(&args)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(|e| format!("Failed to spawn Java process: {}", e))?;

        let pid = child.id().ok_or("Failed to retrieve child PID")?;
        let stdin = child.stdin.take().ok_or("Failed to bind stdin")?;
        let stdout = child.stdout.take().ok_or("Failed to bind stdout")?;
        let stderr = child.stderr.take().ok_or("Failed to bind stderr")?;

        let (exit_sender, exited) = watch::channel(false);
        instances.insert(server_id.clone(), ManagedInstance { stdin, pid, exited });
        let _ = app.emit(
            "server-status-changed",
            (server_id.clone(), ServerStatus::Starting),
        );

        let app_handle_out = app.clone();
        let sid_out = server_id.clone();
        let stdout_task = tokio::spawn(async move {
            let mut reader = BufReader::new(stdout).lines();
            while let Ok(Some(line)) = reader.next_line().await {
                let level = if line.contains("WARN") {
                    "WARN"
                } else if line.contains("ERROR") || line.contains("Exception") {
                    "ERROR"
                } else {
                    "INFO"
                };

                let log = LogMessage {
                    server_id: sid_out.clone(),
                    message: line.clone(),
                    level: level.to_string(),
                    timestamp: chrono::Utc::now().timestamp_millis(),
                };
                let _ = app_handle_out.emit("server-log", &log);

                // Detect when Minecraft finishes startup and is ready for players
                if line.contains("Done (")
                    || line.contains("For help, type \"help\"")
                    || line.contains("Server started.")
                {
                    let _ = app_handle_out.emit(
                        "server-status-changed",
                        (sid_out.clone(), ServerStatus::Running),
                    );
                }
            }
        });

        let app_handle_err = app.clone();
        let sid_err = server_id.clone();
        let stderr_task = tokio::spawn(async move {
            let mut reader = BufReader::new(stderr).lines();
            while let Ok(Some(line)) = reader.next_line().await {
                let log = LogMessage {
                    server_id: sid_err.clone(),
                    message: line,
                    level: "ERROR".to_string(),
                    timestamp: chrono::Utc::now().timestamp_millis(),
                };
                let _ = app_handle_err.emit("server-log", &log);
            }
        });

        let instances_cleanup = Arc::clone(&self.instances);
        let app_handle_exit = app.clone();
        let sid_exit = server_id.clone();

        tokio::spawn(async move {
            let status = child.wait().await;
            // Drain the old process's logs before a new process can be started.
            // A descendant retaining a pipe must not hold up the restart indefinitely.
            async fn finish_reader(mut task: tokio::task::JoinHandle<()>) {
                if tokio::time::timeout(Duration::from_secs(2), &mut task)
                    .await
                    .is_err()
                {
                    task.abort();
                    let _ = task.await;
                }
            }
            tokio::join!(finish_reader(stdout_task), finish_reader(stderr_task));

            let mut lock = instances_cleanup.lock().await;
            // A delayed exit from a forcibly stopped process must never remove its replacement.
            if lock
                .get(&sid_exit)
                .is_some_and(|instance| instance.pid == pid)
            {
                lock.remove(&sid_exit);
                let exit_status = match status {
                    Ok(s) if s.success() => ServerStatus::Stopped,
                    _ => ServerStatus::Crashed,
                };
                let _ = app_handle_exit.emit("server-status-changed", (sid_exit, exit_status));
            }
            let _ = exit_sender.send(true);
        });

        Ok(pid)
    }

    pub async fn get_instance_pid(&self, server_id: &str) -> Option<u32> {
        let instances = self.instances.lock().await;
        instances.get(server_id).map(|inst| inst.pid)
    }

    pub async fn send_command(&self, server_id: &str, command: &str) -> Result<(), String> {
        let mut instances = self.instances.lock().await;
        let instance = instances
            .get_mut(server_id)
            .ok_or_else(|| "Server is not running".to_string())?;

        Self::write_command(instance, command).await
    }

    async fn write_command(instance: &mut ManagedInstance, command: &str) -> Result<(), String> {
        let formatted = format!("{}\n", command.trim());
        instance
            .stdin
            .write_all(formatted.as_bytes())
            .await
            .map_err(|e| format!("Failed to write to stdin: {}", e))?;
        instance
            .stdin
            .flush()
            .await
            .map_err(|e| format!("Failed to flush stdin: {}", e))?;

        Ok(())
    }

    pub async fn stop_server(&self, server_id: &str) -> Result<(), String> {
        self.send_command(server_id, "stop").await
    }

    pub async fn stop_server_and_wait(&self, server_id: &str) -> Result<(), String> {
        let mut exited = {
            let mut instances = self.instances.lock().await;
            let Some(instance) = instances.get_mut(server_id) else {
                return Ok(());
            };
            let receiver = instance.exited.clone();
            // The input pipe can close during shutdown. Even in that case, wait
            // for the process to actually exit before allowing another start.
            if let Err(error) = Self::write_command(instance, "stop").await {
                eprintln!("Could not send graceful stop to {server_id}: {error}");
            }
            receiver
        };

        tokio::time::timeout(
            Duration::from_secs(120),
            exited.wait_for(|finished| *finished),
        )
        .await
        .map_err(|_| {
            "Restart cancelled: the server did not finish shutting down within 120 seconds"
                .to_string()
        })?
        .map_err(|_| "Could not confirm that the server process exited".to_string())?;
        Ok(())
    }

    pub async fn kill_server(&self, server_id: &str) -> Result<(), String> {
        let mut instances = self.instances.lock().await;
        if let Some(instance) = instances.remove(server_id) {
            #[cfg(target_os = "windows")]
            {
                let _ = std::process::Command::new("taskkill")
                    .args(["/F", "/T", "/PID", &instance.pid.to_string()])
                    .output();
            }
            #[cfg(not(target_os = "windows"))]
            {
                let _ = std::process::Command::new("kill")
                    .args(["-9", &instance.pid.to_string()])
                    .output();
            }
        }
        drop(instances);

        // Terminate any remaining zombie process by marker
        Self::kill_orphaned_server_processes(server_id);
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Instant;

    #[tokio::test]
    async fn restart_waits_for_a_slow_graceful_shutdown() {
        #[cfg(windows)]
        let mut command = {
            let mut command = Command::new("powershell.exe");
            command.args([
                "-NoProfile",
                "-NonInteractive",
                "-Command",
                "$null = [Console]::ReadLine(); Start-Sleep -Milliseconds 1800",
            ]);
            command
        };
        #[cfg(not(windows))]
        let mut command = {
            let mut command = Command::new("sh");
            command.args(["-c", "read -r line; sleep 1.8"]);
            command
        };
        let mut child = command
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .kill_on_drop(true)
            .spawn()
            .expect("start simulated server");
        let pid = child.id().unwrap();
        let stdin = child.stdin.take().unwrap();
        let (notify_exit, exited) = watch::channel(false);
        let manager = ProcessManager::new();
        manager
            .instances
            .lock()
            .await
            .insert("slow-server".into(), ManagedInstance { stdin, pid, exited });

        let instances = Arc::clone(&manager.instances);
        tokio::spawn(async move {
            assert!(child.wait().await.unwrap().success());
            instances.lock().await.remove("slow-server");
            notify_exit.send(true).unwrap();
        });

        let started = Instant::now();
        manager.stop_server_and_wait("slow-server").await.unwrap();
        assert!(
            started.elapsed() >= Duration::from_millis(1700),
            "restart proceeded before the simulated save completed"
        );
        assert!(manager.get_instance_pid("slow-server").await.is_none());
    }
}
