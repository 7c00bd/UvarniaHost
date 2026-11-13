use std::io::{Read, Write};
use std::net::TcpStream;
use std::time::{Duration, Instant};
use serde::{Deserialize, Serialize};
use sysinfo::{Pid, ProcessRefreshKind, System};

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct ServerLiveMetrics {
    pub cpu_usage_percent: f32,
    pub memory_used_mb: u64,
    pub is_online: bool,
    pub online_players: u32,
    pub max_players: u32,
    pub latency_ms: u64,
    pub version_name: String,
}

#[derive(Deserialize, Debug)]
pub struct SlpPlayers {
    pub max: Option<u32>,
    pub online: Option<u32>,
}

#[derive(Deserialize, Debug)]
pub struct SlpVersion {
    pub name: Option<String>,
}

#[derive(Deserialize, Debug)]
pub struct SlpResponse {
    pub version: Option<SlpVersion>,
    pub players: Option<SlpPlayers>,
}

/// Standard Minecraft VarInt encoder (uses logical unsigned shift to prevent infinite loops)
fn write_varint(buffer: &mut Vec<u8>, value: i32) {
    let mut val = value as u32;
    loop {
        if (val & !0x7F) == 0 {
            buffer.push(val as u8);
            return;
        }
        buffer.push(((val & 0x7F) | 0x80) as u8);
        val >>= 7;
    }
}

/// Standard Minecraft VarInt decoder with 35-bit overflow protection
fn read_varint<R: Read>(reader: &mut R) -> Result<i32, String> {
    let mut value: u32 = 0;
    let mut position = 0;
    let mut byte = [0u8; 1];

    loop {
        reader.read_exact(&mut byte).map_err(|e| e.to_string())?;
        value |= ((byte[0] & 0x7F) as u32) << position;

        if (byte[0] & 0x80) == 0 {
            break;
        }

        position += 7;
        if position >= 35 {
            return Err("VarInt exceeds 35 bits".to_string());
        }
    }

    Ok(value as i32)
}

/// Executes native Minecraft TCP handshake and SLP status query safely
pub fn ping_minecraft_server(host: &str, port: u16, timeout: Duration) -> Result<(SlpResponse, u64), String> {
    let start_time = Instant::now();
    let target = format!("{}:{}", host, port);
    let socket_addr = target
        .parse::<std::net::SocketAddr>()
        .map_err(|e| format!("Invalid target address: {}", e))?;

    let mut stream = TcpStream::connect_timeout(&socket_addr, timeout)
        .map_err(|e| format!("Connection failed: {}", e))?;

    stream.set_read_timeout(Some(timeout)).map_err(|e| e.to_string())?;
    stream.set_write_timeout(Some(timeout)).map_err(|e| e.to_string())?;

    // 1. Handshake Packet (ID: 0x00)
    let mut handshake_data = Vec::with_capacity(64);
    write_varint(&mut handshake_data, 0x00); // Packet ID = 0x00
    write_varint(&mut handshake_data, 765);  // Protocol version (1.20.4+ / standard status request)
    
    write_varint(&mut handshake_data, host.len() as i32);
    handshake_data.extend_from_slice(host.as_bytes());
    
    handshake_data.extend_from_slice(&port.to_be_bytes());
    
    write_varint(&mut handshake_data, 1);    // Next state: 1 (status query)

    let mut handshake_packet = Vec::with_capacity(handshake_data.len() + 5);
    write_varint(&mut handshake_packet, handshake_data.len() as i32);
    handshake_packet.extend_from_slice(&handshake_data);
    stream.write_all(&handshake_packet).map_err(|e| e.to_string())?;

    // 2. Status Request Packet (ID: 0x00, Length: 1)
    stream.write_all(&[0x01, 0x00]).map_err(|e| e.to_string())?;

    // 3. Read Status Response
    let packet_len = read_varint(&mut stream)?;
    if packet_len <= 0 || packet_len > 1_048_576 {
        return Err("Invalid SLP packet length".to_string());
    }

    let packet_id = read_varint(&mut stream)?;
    if packet_id != 0x00 {
        return Err("Invalid status response packet id".to_string());
    }

    let json_len = read_varint(&mut stream)?;
    if json_len <= 0 || json_len > 1_048_576 {
        return Err("Invalid SLP json length".to_string());
    }

    let mut json_bytes = vec![0u8; json_len as usize];
    stream.read_exact(&mut json_bytes).map_err(|e| e.to_string())?;

    let latency = start_time.elapsed().as_millis() as u64;
    let parsed: SlpResponse = serde_json::from_slice(&json_bytes).map_err(|e| e.to_string())?;

    Ok((parsed, latency))
}

pub fn get_process_hardware_usage(pid: u32) -> (f32, u64) {
    let mut sys = System::new();
    let sysinfo_pid = Pid::from_u32(pid);
    sys.refresh_process_specifics(
        sysinfo_pid,
        ProcessRefreshKind::new().with_cpu().with_memory(),
    );

    if let Some(process) = sys.process(sysinfo_pid) {
        let cpu = process.cpu_usage();
        let memory_mb = process.memory() / 1024 / 1024;
        (cpu, memory_mb)
    } else {
        (0.0, 0)
    }
}
