import React, { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  Copy,
  Check,
  Globe,
  Wifi,
  Radio,
  ExternalLink,
  Play,
  Square,
  Terminal,
  ShieldCheck,
  Loader2,
  RefreshCw,
} from "lucide-react";

interface NetworkTabProps {
  serverPort: number;
}

interface PlayitStatusPayload {
  is_running: boolean;
  status: string; // "stopped" | "downloading" | "starting" | "waiting_claim" | "online" | "error"
  claim_url: string | null;
  tunnel_address: string | null;
  last_log: string | null;
}

export const NetworkTab: React.FC<NetworkTabProps> = ({ serverPort }) => {
  const [localIp, setLocalIp] = useState<string>("Loading...");
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Playit state
  const [playitStatus, setPlayitStatus] = useState<PlayitStatusPayload>({
    is_running: false,
    status: "stopped",
    claim_url: null,
    tunnel_address: null,
    last_log: null,
  });
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [showLogs, setShowLogs] = useState<boolean>(false);
  const logContainerRef = useRef<HTMLDivElement>(null);

  // Initial data fetch & event listeners
  useEffect(() => {
    // 1. Fetch LAN IP
    invoke<string>("get_local_ip_address")
      .then(setLocalIp)
      .catch(() => setLocalIp("127.0.0.1"));

    // 2. Fetch initial Playit state
    invoke<PlayitStatusPayload>("get_playit_status")
      .then((st) => setPlayitStatus(st))
      .catch(() => {});

    // 3. Listen for Playit status transitions
    const unlistenStatus = listen<PlayitStatusPayload>("playit-status-changed", (event) => {
      setPlayitStatus(event.payload);
      setIsProcessing(false);
    });

    // 4. Listen for Playit console logs
    const unlistenLogs = listen<string>("playit-status-log", (event) => {
      setLogs((prev) => [...prev.slice(-300), event.payload]);
    });

    return () => {
      unlistenStatus.then((f) => f());
      unlistenLogs.then((f) => f());
    };
  }, []);

  // Auto-scroll logs when open
  useEffect(() => {
    if (showLogs && logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logs, showLogs]);

  const copyToClipboard = (text: string, fieldId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleStartTunnel = async () => {
    try {
      setIsProcessing(true);
      const res = await invoke<PlayitStatusPayload>("start_playit_tunnel");
      setPlayitStatus(res);
    } catch (err) {
      setIsProcessing(false);
    }
  };

  const handleStopTunnel = async () => {
    try {
      setIsProcessing(true);
      await invoke("stop_playit_tunnel");
      setPlayitStatus((prev) => ({
        ...prev,
        is_running: false,
        status: "stopped",
      }));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleOpenUrl = (url: string) => {
    invoke("open_external_url", { url }).catch(() => {
      window.open(url, "_blank");
    });
  };

  return (
    <div className="p-6 max-w-4xl space-y-6 text-xs bg-[var(--bg-base)] h-full overflow-y-auto">
      <div>
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">Network & Public Access</h2>
        <p className="text-[11px] text-[var(--text-secondary)]">
          Manage local network access or establish public tunnels for players around the world.
        </p>
      </div>

      {/* Local LAN Connection Card */}
      <div className="p-4 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] space-y-3">
        <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
          <Wifi className="w-4 h-4 text-[var(--accent)]" />
          Local Network Access (LAN)
        </div>
        <p className="text-[11px] text-[var(--text-secondary)]">
          Players connected to the same home Wi-Fi or router network can join using this internal address.
        </p>
        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={`${localIp}:${serverPort}`}
            className="w-72 px-3 py-1.5 font-mono text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md text-[var(--text-primary)] outline-none"
          />
          <button
            onClick={() => copyToClipboard(`${localIp}:${serverPort}`, "lan")}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] transition-colors"
          >
            {copiedField === "lan" ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedField === "lan" ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      {/* Playit.gg Public Tunneling Card */}
      <div className="p-5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] space-y-4">
        {/* Header with Status Pill */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
            <Globe className="w-4 h-4 text-[var(--accent)]" />
            Zero-Portforward Public Tunnel (Playit.gg)
          </div>
          <div className="flex items-center gap-2">
            {playitStatus.status === "online" && (
              <span className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Active
              </span>
            )}
            {playitStatus.status === "waiting_claim" && (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-amber-500/10 text-amber-400 border border-amber-500/20">
                Action Required
              </span>
            )}
            {(playitStatus.status === "starting" || playitStatus.status === "downloading") && (
              <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-blue-500/10 text-blue-400 border border-blue-500/20">
                <Loader2 className="w-2.5 h-2.5 animate-spin" />
                {playitStatus.status === "downloading" ? "Downloading" : "Connecting"}
              </span>
            )}
            {playitStatus.status === "stopped" && (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-[var(--border-color)]">
                Inactive
              </span>
            )}
            {playitStatus.status === "error" && (
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-rose-500/10 text-rose-400 border border-rose-500/20">
                Error
              </span>
            )}
          </div>
        </div>

        <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
          Provides a secure public address (e.g., <code className="font-mono text-[var(--accent)]">xyz.joinmc.link</code>) for outside players without router port forwarding, IP exposure, or router configuration.
        </p>

        {/* State 1: Stopped */}
        {playitStatus.status === "stopped" && (
          <div className="pt-2">
            <button
              onClick={handleStartTunnel}
              disabled={isProcessing}
              className="flex items-center gap-2 px-4 py-2 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors disabled:opacity-50"
            >
              {isProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              Start Public Tunnel
            </button>
          </div>
        )}

        {/* State 2: Starting or Downloading */}
        {(playitStatus.status === "starting" || playitStatus.status === "downloading") && (
          <div className="p-3.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
              <div className="text-xs">
                <span className="font-medium text-[var(--text-primary)]">
                  {playitStatus.status === "downloading"
                    ? "Downloading official Playit agent binary..."
                    : "Initializing secure tunnel socket..."}
                </span>
                <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">
                  This only takes a few moments.
                </p>
              </div>
            </div>
            <button
              onClick={handleStopTunnel}
              disabled={isProcessing}
              className="px-2.5 py-1 text-xs border border-[var(--border-color)] hover:bg-[var(--bg-base)] text-[var(--text-secondary)] rounded transition-colors"
            >
              Cancel
            </button>
          </div>
        )}

        {/* State 3: Waiting Claim URL */}
        {playitStatus.status === "waiting_claim" && playitStatus.claim_url && (
          <div className="p-4 rounded-md border border-amber-500/30 bg-amber-500/5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
              <ShieldCheck className="w-4 h-4" />
              Account Pairing Required
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
              To activate this tunnel, link this server to your Playit.gg account. Click the button below to complete the one-time link in your web browser.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => handleOpenUrl(playitStatus.claim_url!)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-600 text-black text-xs font-semibold transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Claim Link
              </button>
              <button
                onClick={() => copyToClipboard(playitStatus.claim_url!, "claim")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] text-xs text-[var(--text-primary)] transition-colors"
              >
                {copiedField === "claim" ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedField === "claim" ? "Copied Link" : "Copy URL"}
              </button>
              <button
                onClick={handleStopTunnel}
                disabled={isProcessing}
                className="ml-auto px-3 py-1.5 text-xs border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] text-[var(--danger)] rounded transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* State 4: Tunnel Online */}
        {playitStatus.status === "online" && playitStatus.tunnel_address && (
          <div className="p-4 rounded-md border border-emerald-500/30 bg-emerald-500/5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                <Radio className="w-4 h-4 animate-pulse" />
                Public Server Address (Online)
              </div>
              <button
                onClick={handleStopTunnel}
                disabled={isProcessing}
                className="flex items-center gap-1 px-2.5 py-1 text-xs border border-[var(--border-color)] hover:bg-[var(--bg-surface)] text-[var(--danger)] rounded transition-colors"
              >
                <Square className="w-3 h-3" />
                Stop Tunnel
              </button>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Share this address with your friends. They can paste it directly into their Minecraft Multiplayer server list:
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={playitStatus.tunnel_address}
                className="w-80 px-3 py-2 font-mono text-xs font-semibold bg-[var(--bg-base)] border border-emerald-500/40 rounded-md text-emerald-300 outline-none"
              />
              <button
                onClick={() => copyToClipboard(playitStatus.tunnel_address!, "tunnel")}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium transition-colors"
              >
                {copiedField === "tunnel" ? <Check className="w-3.5 h-3.5 text-emerald-200" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedField === "tunnel" ? "Copied Address" : "Copy Public Address"}
              </button>
            </div>
          </div>
        )}

        {/* State 5: Error */}
        {playitStatus.status === "error" && (
          <div className="p-3.5 rounded-md border border-rose-500/30 bg-rose-500/5 flex items-center justify-between">
            <div className="text-xs text-rose-400">
              Tunnel encountered an error while starting or running. Check the logs below.
            </div>
            <button
              onClick={handleStartTunnel}
              disabled={isProcessing}
              className="flex items-center gap-1 px-3 py-1 text-xs bg-rose-600 hover:bg-rose-700 text-white rounded transition-colors"
            >
              <RefreshCw className="w-3 h-3" />
              Retry
            </button>
          </div>
        )}

        {/* Real-time Tunnel Daemon Console Logs */}
        <div className="pt-2 border-t border-[var(--border-color)]">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setShowLogs(!showLogs)}
              className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              <Terminal className="w-3.5 h-3.5" />
              {showLogs ? "Hide Tunnel Output" : "View Live Tunnel Output"}
            </button>
            {logs.length > 0 && (
              <span className="text-[10px] text-[var(--text-secondary)] font-mono">
                {logs.length} log lines
              </span>
            )}
          </div>

          {showLogs && (
            <div
              ref={logContainerRef}
              className="mt-3 p-3 rounded-md bg-[var(--bg-base)] border border-[var(--border-color)] font-mono text-[11px] text-[var(--text-secondary)] max-h-48 overflow-y-auto space-y-0.5"
            >
              {logs.length === 0 ? (
                <div className="italic text-[var(--text-secondary)]/60">No tunnel logs recorded yet.</div>
              ) : (
                logs.map((log, idx) => (
                  <div key={idx} className="break-all whitespace-pre-wrap leading-tight">
                    {log}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Custom Domains & DNS Configuration Card */}
      <div className="p-4 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
            <Globe className="w-4 h-4 text-[var(--accent)]" />
            Custom Domains & DNS (play.yourdomain.com)
          </div>
          <button
            onClick={() => handleOpenUrl("https://playit.gg/manage")}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs border border-[var(--border-color)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] rounded transition-colors"
          >
            <ExternalLink className="w-3 h-3" />
            Manage Domains on Playit
          </button>
        </div>
        <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
          You can connect your own domain (e.g. <code className="font-mono text-[var(--accent)]">play.myserver.com</code>) to this server.
          On your DNS provider (Cloudflare, OVH, Namecheap), create a <span className="font-semibold text-[var(--text-primary)]">CNAME</span> or <span className="font-semibold text-[var(--text-primary)]">SRV</span> record pointing to your tunnel address.
        </p>
        <div className="p-3 rounded bg-[var(--bg-subtle)] border border-[var(--border-color)] space-y-1.5 font-mono text-[11px] text-[var(--text-secondary)]">
          <div className="text-[var(--text-primary)] font-semibold">Example Minecraft SRV Record:</div>
          <div>Service: <span className="text-[var(--accent)]">_minecraft</span> | Protocol: <span className="text-[var(--accent)]">_tcp</span> | Name: <span className="text-[var(--accent)]">play</span></div>
          <div>Priority: <span className="text-[var(--accent)]">0</span> | Weight: <span className="text-[var(--accent)]">5</span> | Port: <span className="text-[var(--accent)]">{serverPort}</span></div>
        </div>
      </div>
    </div>
  );
};
