import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Check, Copy, ExternalLink, Globe, Info, Play, Radio, Square, Terminal, Wifi } from "lucide-react";
import { NetworkInformation } from "./NetworkInformation";
import { useLanguage } from "../../context/LanguageContext";

interface PlayitStatus {
  is_running: boolean;
  status: "no_agent" | "invalid_agent" | "external_unavailable" | "service_stopped" | "stopped" | "starting" | "waiting_claim" | "online" | "configured" | "external" | "unconfirmed" | "error";
  claim_url: string | null;
  routes: { address: string; local_port: number }[];
  disabled_ports?: number[];
  last_log: string | null;
}

function readSavedAddress(key: string) {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

export function NetworkTab({ serverId, serverPort }: { serverId: string; serverPort: number }) {
  const { language, t } = useLanguage();
  const fr = language === "fr";
  const storageKey = "uvarnia.playit.address." + serverId + "." + serverPort;
  const windows = navigator.userAgent.includes("Windows");
  const [agentMode, setAgentMode] = useState<"managed" | "installed">(
    () => windows && readSavedAddress("uvarnia.playit.agent_mode") === "installed" ? "installed" : "managed",
  );
  const managed = agentMode === "managed";
  const [status, setStatus] = useState<PlayitStatus>();
  const [localIp, setLocalIp] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [showInformation, setShowInformation] = useState(false);
  const [tunnelRequested, setTunnelRequested] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [saved, setSaved] = useState(() => readSavedAddress(storageKey));

  useEffect(() => {
    let active = true;
    let version = 0;
    const refresh = async () => {
      const currentVersion = ++version;
      try {
        const next = await invoke<PlayitStatus>("get_playit_status", { managedOnly: managed });
        if (active && currentVersion === version) {
          setStatus(next);
        }
      } catch (reason) {
        if (active && currentVersion === version) setError(String(reason));
      }
    };
    const statusListener = listen<PlayitStatus>("playit-status-changed", ({ payload }) => {
      if (!active) return;
      if (!managed) return;
      version++;
      setStatus(payload);
    });
    statusListener.then(refresh, refresh);
    const logsListener = listen<string>("playit-status-log", ({ payload }) => {
      if (active && managed) setLogs((previous) => [...previous.slice(-99), payload]);
    });
    const timer = window.setInterval(refresh, 3000);
    invoke<string>("get_local_ip_address").then((ip) => {
      if (active) setLocalIp(ip);
    }).catch(() => undefined);
    return () => {
      active = false;
      window.clearInterval(timer);
      for (const listener of [statusListener, logsListener]) {
        listener.then((remove) => remove()).catch(() => undefined);
      }
    };
  }, [managed]);

  useEffect(() => {
    setSaved(readSavedAddress(storageKey));
    setCopied("");
  }, [storageKey]);

  const addresses = status?.status === "online" || status?.status === "configured" || status?.status === "external"
    ? [...new Set(status.routes.filter((route) => route.local_port === serverPort).map((route) => route.address))]
    : [];
  const firstAddress = addresses[0];

  useEffect(() => {
    if (!firstAddress) return;
    setTunnelRequested(false);
    try {
      localStorage.setItem(storageKey, firstAddress);
    } catch (reason) {
      console.warn("Could not save Playit address", reason);
    }
    setSaved(firstAddress);
  }, [firstAddress, storageKey]);

  const run = async (command: string, args?: Record<string, unknown>) => {
    setError("");
    try {
      await invoke(command, args);
    } catch (reason) {
      setError(String(reason));
    }
  };

  const toggle = async (stop: boolean) => {
    setBusy(true);
    setCopied("");
    if (!stop) setLogs([]);
    try {
      if (managed) {
        await run(stop ? "stop_playit_tunnel" : "start_playit_tunnel");
      } else {
        await run("control_installed_playit", { start: !stop });
      }
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setBusy(true);
    setError("");
    try {
      await invoke("reset_playit_tunnel");
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith("uvarnia.playit.address.")) localStorage.removeItem(key);
      }
      setSaved("");
      setCopied("");
      setLogs([]);
      setConfirmReset(false);
      await invoke("start_playit_tunnel");
    } catch (reason) {
      setError(String(reason));
    } finally {
      setBusy(false);
    }
  };

  const selectAgent = (mode: "managed" | "installed") => {
    localStorage.setItem("uvarnia.playit.agent_mode", mode);
    setStatus(undefined);
    setError("");
    setLogs([]);
    setConfirmReset(false);
    setAgentMode(mode);
    setTunnelRequested(false);
    setShowInformation(false);
  };

  const createTunnel = async () => {
    setBusy(true);
    try {
      setError("");
      await invoke("create_playit_minecraft_tunnel", { serverPort });
      setTunnelRequested(true);
    } catch (reason) {
      setError(String(reason));
    } finally {
      setBusy(false);
    }
  };

  const copy = async (value: string) => {
    setError("");
    setCopied("");
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
    } catch {
      setError(fr ? "Copie impossible. Sélectionne l’adresse pour la copier." : "Could not copy. Select the address to copy it manually.");
    }
  };

  const addressField = (address: string) => (
    <div key={address} className="network-address">
      <input readOnly value={address} aria-label={fr ? "Adresse Minecraft" : "Minecraft address"} onFocus={(event) => event.target.select()} />
      <button type="button" className="obs-button" onClick={() => void copy(address)}>
        {copied === address ? <Check size={16} /> : <Copy size={16} />}
        {copied === address ? (fr ? "Copié" : "Copied") : (fr ? "Copier" : "Copy")}
      </button>
    </div>
  );

  const current = status?.status;
  const claimUrl = status?.claim_url;
  const tunnelDisabled = status?.disabled_ports?.includes(serverPort);
  const running = status?.is_running ?? false;
  const statusText = {
    no_agent: fr ? "Aucun agent associé" : "No linked agent",
    invalid_agent: fr ? "Association expirée" : "Agent link expired",
    external_unavailable: fr ? "Service indisponible" : "Service unavailable",
    service_stopped: fr ? "Service arrêté ou absent" : "Service stopped or missing",
    stopped: fr ? "Agent arrêté" : "Agent stopped",
    starting: fr ? "Connexion à Playit…" : "Connecting to Playit…",
    waiting_claim: fr ? "Association requise" : "Link required",
    online: fr ? "Agent connecté" : "Agent connected",
    external: fr ? "Service Playit connecté" : "Playit service connected",
    configured: fr ? "Configuration récupérée" : "Configuration retrieved",
    unconfirmed: fr ? "Connexion non confirmée" : "Connection unconfirmed",
    error: fr ? "Agent interrompu" : "Agent interrupted",
  };

  return (
    <div className="obs-content network-content">
      <header className="obs-heading">
        <h1>{t.nav.network}</h1>
        <p>{fr ? "Retrouve les adresses à partager pour ce serveur Minecraft." : "Find the addresses players can use to join this Minecraft server."}</p>
      </header>

      <nav className="network-sections" aria-label={t.nav.network}>
        <button type="button" className={showInformation ? "obs-button" : "obs-button obs-primary"} aria-pressed={!showInformation} onClick={() => setShowInformation(false)}>
          <Globe size={16} />{fr ? "Connexion" : "Connection"}
        </button>
        <button type="button" className={showInformation ? "obs-button obs-primary" : "obs-button"} aria-pressed={showInformation} onClick={() => setShowInformation(true)}>
          <Info size={16} />{fr ? "Informations" : "Information"}
        </button>
      </nav>
      {showInformation ? <NetworkInformation fr={fr} windows={windows} port={serverPort} onChoose={selectAgent}
        onOpenUrl={(url) => void run("open_external_url", { url })} /> : <>
      <div className="network-grid">
        <section className="obs-panel network-public">
          <header className="obs-panel-head">
            <h2><Globe size={21} />{fr ? "Accès Internet" : "Internet access"}</h2>
            <span className="obs-status" data-status={(current === "online" || current === "external") ? "running" : current === "error" ? "crashed" : undefined} role="status">
              {current ? statusText[current] : (fr ? "Vérification…" : "Checking…")}
            </span>
          </header>
          <div className="network-connection">
            <label htmlFor="playit-agent-choice">{fr ? "Agent Playit" : "Playit agent"}</label>
            <select id="playit-agent-choice" className="obs-button" value={agentMode} disabled={busy}
              onChange={(event) => selectAgent(event.target.value === "installed" ? "installed" : "managed")}>
              <option value="managed">{fr ? "Agent intégré · recommandé sans Playit" : "Built-in agent · recommended without Playit"}</option>
              {windows && <option value="installed">{fr ? "Service Playit installé sur Windows" : "Installed Playit Windows service"}</option>}
            </select>
            {managed && <p>{fr ? "Tu as seulement besoin d’un navigateur pour confirmer l’association." : "You only need a browser to approve the link."}</p>}
          </div>
          {current === "invalid_agent" && <p role="status">{fr
            ? (managed ? "Playit refuse la clé de cet agent. Clique sur Réassocier pour obtenir un nouveau lien." : "Playit refuse la clé du service installé. Tu peux choisir Agent UvarniaHost pour obtenir un nouveau lien.")
            : (managed ? "Playit rejected this agent key. Relink it to get a new link." : "Playit rejected the installed service key. Choose UvarniaHost agent to get a new link.")}</p>}
          {current === "no_agent" && <p>{fr ? "Choisis Agent UvarniaHost pour créer un lien d’association, ou associe le service depuis l’application Playit." : "Choose the UvarniaHost agent to create a linking URL, or link the installed service in the Playit app."}</p>}
          {addresses.length > 0 ? (
            <div className="network-connection">
              <strong>{fr ? "Adresse publique à partager" : "Public address to share"}</strong>
              {addresses.map(addressField)}
              {current === "configured" && <p>{fr ? "Adresse récupérée auprès de Playit. La connexion depuis Minecraft reste à vérifier." : "Address retrieved from Playit. Joining from Minecraft is still unverified."}</p>}
            </div>
          ) : saved ? (
            <div className="network-connection">
              <strong>{fr ? "Dernière adresse détectée" : "Last detected address"}</strong>
              {addressField(saved)}
              <p>{fr ? "Cette adresse est mémorisée. Le tunnel de ce serveur n’est pas confirmé actuellement." : "This address is saved. The tunnel for this server is currently unconfirmed."}</p>
            </div>
          ) : null}
          {current === "waiting_claim" && claimUrl && (
            <div className="network-connection">
              <p>{fr ? "Associe l’agent à ton compte Playit. UvarniaHost détectera ensuite les tunnels automatiquement." : "Link the agent to your Playit account. UvarniaHost will then detect tunnels automatically."}</p>
              <div className="network-guide-actions">
                <button type="button" className="obs-button obs-primary" onClick={() => void run("open_external_url", { url: claimUrl })}>
                  <ExternalLink size={16} />{fr ? "Ouvrir le lien d’association" : "Open linking URL"}
                </button>
                <button type="button" className="obs-button" onClick={() => void copy(claimUrl)}>
                  {copied === claimUrl ? <Check size={16} /> : <Copy size={16} />}
                  {copied === claimUrl ? (fr ? "Lien copié" : "Link copied") : (fr ? "Copier le lien" : "Copy URL")}
                </button>
              </div>
            </div>
          )}
          {(current === "online" || current === "configured" || current === "external") && addresses.length === 0 && (
            <div className="network-connection">
              {managed && !tunnelDisabled && <button type="button" className="obs-button obs-primary" disabled={busy || tunnelRequested} onClick={() => void createTunnel()}>{fr ? "Créer le tunnel Minecraft automatiquement" : "Create Minecraft tunnel automatically"}</button>}
              {tunnelRequested && <p role="status">{fr ? "Tunnel créé. En attente de l’adresse publique…" : "Tunnel created. Waiting for the public address…"}</p>}
              <p>{tunnelDisabled ? (fr ? "Le tunnel de ce serveur est désactivé dans Playit. Réactive-le dans ton compte Playit." : "This server’s tunnel is disabled. Enable it in your Playit account.") : <>{fr ? "Aucun tunnel Minecraft Java ou TCP actif ne cible ce serveur. Dans Playit, crée un tunnel vers" : "No active Minecraft Java or TCP tunnel targets this server. In Playit, create a tunnel to"} <code>127.0.0.1:{serverPort}</code>.</>}</p>
              <button type="button" className="obs-button" onClick={() => void run("open_external_url", { url: "https://playit.gg/account/tunnels" })}>
                <ExternalLink size={16} />{fr ? "Configurer le tunnel" : "Configure tunnel"}
              </button>
            </div>
          )}
          {current === "starting" && <p>{fr ? "Recherche d’un tunnel Playit en cours…" : "Looking for a Playit tunnel…"}</p>}
          {current === "stopped" && !saved && <p>{fr ? "Démarre Playit pour récupérer l’adresse que tes amis utiliseront dans Minecraft." : "Start Playit to retrieve the address your friends can use in Minecraft."}</p>}
          {current === "unconfirmed" && (
            <p>{fr ? "Playit tourne, mais l’état du tunnel n’a pas pu être confirmé. La vérification continue en arrière-plan." : "Playit is running, but the tunnel status could not be confirmed. Checks continue in the background."}</p>
          )}
          <div className="obs-actions">
            <button type="button" className="obs-button obs-primary" disabled={busy || (!current && !error)} onClick={() => void toggle(running)}>
              {running ? <Square size={16} /> : <Play size={16} />}
              {running
                ? (managed ? (fr ? "Arrêter l’agent" : "Stop agent") : (fr ? "Arrêter le service Playit" : "Stop Playit service"))
                : (managed ? (fr ? "Démarrer ou associer l’agent" : "Start or link agent") : (fr ? "Démarrer le service Playit" : "Start Playit service"))}
            </button>
            {managed && <button type="button" className="obs-button" disabled={busy || confirmReset} onClick={() => setConfirmReset(true)}>
              {fr ? "Réassocier l’agent" : "Relink agent"}
            </button>}
            {!managed && <button type="button" className="obs-button" onClick={() => void run("open_external_url", { url: "https://playit.gg/account/tunnels" })}>
              <ExternalLink size={16} />{fr ? "Gérer les tunnels Playit" : "Manage Playit tunnels"}
            </button>}
          </div>
          {confirmReset && (
            <div className="network-connection">
              <p>{fr ? "L’agent d’UvarniaHost va redémarrer avec une nouvelle association. Les adresses mémorisées seront effacées. Tes tunnels existants resteront dans ton compte Playit." : "UvarniaHost will restart Playit with a new link. Saved addresses will be cleared. Existing tunnels will remain in your Playit account."}</p>
              <div className="obs-actions">
                <button type="button" className="obs-button obs-primary" disabled={busy} onClick={() => void reset()}>{fr ? "Confirmer la réinitialisation" : "Confirm reset"}</button>
                <button type="button" className="obs-button" disabled={busy} onClick={() => setConfirmReset(false)}>{fr ? "Annuler" : "Cancel"}</button>
              </div>
            </div>
          )}
          {(error || current === "error") && <p role="alert" className="network-error">{error || status?.last_log || (fr ? "Playit s’est arrêté." : "Playit stopped.")}</p>}
        </section>

        <section className="obs-panel network-local">
          <header className="obs-panel-head"><h2><Wifi size={21} />{fr ? "Réseau local" : "Local network"}</h2></header>
          <p>{fr ? "Pour les joueurs sur le même réseau Wi-Fi ou Ethernet." : "For players on the same Wi-Fi or Ethernet network."}</p>
          {localIp ? addressField(localIp + ":" + serverPort) : <p>{t.settings.unavailable}</p>}
          <div className="network-connection">
            <strong><Radio size={16} />{fr ? "Sur cet ordinateur" : "On this computer"}</strong>
            {addressField("localhost:" + serverPort)}
          </div>
        </section>
      </div>

      <details className="obs-panel network-diagnostics">
        <summary><Terminal size={18} />{fr ? "Diagnostic Playit" : "Playit diagnostics"}</summary>
        <pre>{logs.length ? logs.join("\n") : status?.last_log || (fr ? "Aucun message pour le moment." : "No messages yet.")}</pre>
      </details>
      </>}
      {showInformation && error && <p role="alert" className="network-error">{error}</p>}
    </div>
  );
}
