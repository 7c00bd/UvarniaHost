export type ServerType = "paper" | "mohist" | "vanilla" | "fabric" | "forge" | "custom";

export type ServerStatus = "stopped" | "starting" | "running" | "stopping" | "crashed";

export interface ServerInstance {
  id: string;
  name: string;
  version: string;
  type: ServerType;
  status: ServerStatus;
  port: number;
  minRamMb: number;
  maxRamMb: number;
  directory: string;
  javaPath: string;
  cpuCores?: number;
  customJvmArgs?: string;
  autoStopMinutes?: number;
}

export interface RuntimeInfo {
  version: number;
  is_installed: boolean;
  path: string;
}

export interface LogEntry {
  server_id: string;
  message: string;
  level: "INFO" | "WARN" | "ERROR";
  timestamp: number;
}

export interface HostSystemMemory {
  total_ram_mb: number;
  available_ram_mb: number;
  recommended_server_mb: number;
}

export interface ServerLiveMetrics {
  cpu_usage_percent: number;
  memory_used_mb: number;
  is_online: boolean;
  online_players: number;
  max_players: number;
  latency_ms: number;
  version_name: string;
}

export interface FileEntry {
  name: string;
  is_dir: boolean;
  size_bytes: number;
  modified_timestamp: number;
}

export interface WorldDimensionInfo {
  name: string;
  dimension_type: string;
  relative_path: string;
  size_bytes: number;
  formatted_size: string;
  region_count: number;
  exists_on_disk: boolean;
}

export interface WorldInfo {
  previous_world?: [number, string] | null;
  name: string;
  display_name: string;
  is_active: boolean;
  total_size_bytes: number;
  formatted_size: string;
  last_modified: number | null;
  seed: string | null;
  mc_version: string | null;
  data_version: number | null;
  difficulty: string | null;
  gamemode: string | null;
  hardcore: boolean;
  dimensions: WorldDimensionInfo[];
  force_upgrade: boolean;
  erase_cache: boolean;
}

export interface WorldValidationResult {
  is_valid: boolean;
  detected_name: string;
  has_level_dat: boolean;
  has_region: boolean;
  data_version: number | null;
  mc_version: string | null;
  seed: string | null;
  size_bytes: number;
  warning: string | null;
  error: string | null;
}

