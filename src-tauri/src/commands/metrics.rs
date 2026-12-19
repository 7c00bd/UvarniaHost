use tauri::{command, State};
use std::sync::Arc;
use std::time::Duration;
use crate::services::metrics::{get_process_hardware_usage, ping_minecraft_server, ServerLiveMetrics};
use crate::services::process_manager::ProcessManager;

#[command]
pub async fn query_server_metrics(
    server_id: Option<String>,
    pid: Option<u32>,
    port: u16,
    require_managed_process: Option<bool>,
    process_manager: State<'_, Arc<ProcessManager>>,
) -> Result<ServerLiveMetrics, String> {
    let resolved_pid = if let Some(sid) = &server_id {
        process_manager.get_instance_pid(sid).await.or(pid)
    } else {
        pid
    };

    if require_managed_process == Some(true) && resolved_pid.is_none() {
        return Err("The managed server is not running yet".into());
    }

    tokio::task::spawn_blocking(move || {
        let (cpu, memory) = if let Some(p) = resolved_pid {
            get_process_hardware_usage(p)
        } else {
            (0.0, 0)
        };

        match ping_minecraft_server("127.0.0.1", port, Duration::from_millis(500)) {
            Ok((slp, latency)) => {
                let online = slp.players.as_ref().and_then(|p| p.online).unwrap_or(0);
                let max = slp.players.as_ref().and_then(|p| p.max).unwrap_or(0);
                let version = slp.version.as_ref().and_then(|v| v.name.clone()).unwrap_or_default();

                Ok(ServerLiveMetrics {
                    cpu_usage_percent: cpu,
                    memory_used_mb: memory,
                    is_online: true,
                    online_players: online,
                    max_players: max,
                    latency_ms: latency,
                    version_name: version,
                })
            }
            Err(_) => Ok(ServerLiveMetrics {
                cpu_usage_percent: cpu,
                memory_used_mb: memory,
                is_online: false,
                online_players: 0,
                max_players: 0,
                latency_ms: 0,
                version_name: String::new(),
            }),
        }
    })
    .await
    .map_err(|e| format!("Failed to execute metrics query: {}", e))?
}
