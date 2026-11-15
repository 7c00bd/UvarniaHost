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
  Info,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
} from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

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
  const { language } = useLanguage();
  const isFr = language === "fr";

  const [localIp, setLocalIp] = useState<string>("Chargement...");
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
  const [showDomainHelp, setShowDomainHelp] = useState<boolean>(false);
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
      setPlayitStatus((prev) => ({
        ...prev,
        status: "error",
        last_log: String(err),
      }));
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
    <div className="p-6 max-w-4xl space-y-6 text-xs bg-background h-full overflow-y-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-text-primary">
              {isFr ? "Accès Réseau & Multijoueur" : "Network & Multiplayer Access"}
            </h2>
          </div>
          <p className="text-[11px] text-text-secondary mt-0.5">
            {isFr
              ? "Connectez des joueurs à votre serveur : à distance via Internet (Playit.gg) ou chez vous en réseau local (Wi-Fi / LAN)."
              : "Connect players to your server: remotely over the Internet (Playit.gg) or at home via local network (Wi-Fi / LAN)."}
          </p>
        </div>
      </div>

      {/* SECTION 1: ACCÈS PUBLIC INTERNET (PLAYIT.GG) */}
      <div className="p-5 rounded-xl border border-border bg-surface space-y-4">
        {/* Card Header & Status Badge */}
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-accent/10 border border-accent/20 text-accent">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <div className="font-semibold text-xs text-text-primary flex items-center gap-2">
                {isFr ? "Accès Public à Distance (Playit.gg)" : "Public Remote Access (Playit.gg)"}
                <span className="text-[10px] font-normal text-text-secondary">
                  {isFr ? "· Pour jouer avec des amis sur Internet" : "· For playing with friends over the Internet"}
                </span>
              </div>
            </div>
          </div>

          {/* Status Badge */}
          <div className="flex items-center gap-2">
            {playitStatus.status === "online" && (
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {isFr ? "En Ligne & Connecté" : "Online & Connected"}
              </span>
            )}
            {playitStatus.status === "waiting_claim" && (
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-amber-500/10 text-amber-400 border border-amber-500/20 animate-pulse">
                <AlertTriangle className="w-3 h-3" />
                {isFr ? "Liaison Requise (1re fois)" : "Pairing Required"}
              </span>
            )}
            {(playitStatus.status === "starting" || playitStatus.status === "downloading") && (
              <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-blue-500/10 text-blue-400 border border-blue-500/20">
                <Loader2 className="w-3 h-3 animate-spin" />
                {playitStatus.status === "downloading"
                  ? isFr ? "Téléchargement..." : "Downloading..."
                  : isFr ? "Connexion..." : "Connecting..."}
              </span>
            )}
            {playitStatus.status === "stopped" && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-subtle text-text-secondary border border-border">
                {isFr ? "Inactif (Arrêté)" : "Inactive"}
              </span>
            )}
            {playitStatus.status === "error" && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-rose-500/10 text-rose-400 border border-rose-500/20">
                {isFr ? "Erreur" : "Error"}
              </span>
            )}
          </div>
        </div>

        {/* Short human explanation */}
        <p className="text-[11px] text-text-secondary leading-relaxed">
          {isFr
            ? "Permet à vos amis de se connecter à votre serveur depuis chez eux sans ouvrir aucun port sur votre box internet (Livebox, Freebox, SFR, Bouygues). Votre adresse IP personnelle reste masquée et protégée."
            : "Allows friends to connect to your server from anywhere without opening any router ports. Your personal IP address stays hidden and protected."}
        </p>

        {/* STATE 1: STOPPED */}
        {playitStatus.status === "stopped" && (
          <div className="space-y-3.5 pt-1">
            <div className="flex items-center gap-3">
              <button
                onClick={handleStartTunnel}
                disabled={isProcessing}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-all shadow-sm disabled:opacity-50"
              >
                {isProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                {isFr ? "Démarrer l'accès public" : "Start Public Tunnel"}
              </button>
            </div>

            {/* 3-step simplified explanation */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
              <div className="p-3 rounded-lg border border-border bg-base space-y-1">
                <div className="flex items-center gap-2 font-semibold text-text-primary text-[11px]">
                  <span className="w-4 h-4 rounded-full bg-accent/10 border border-accent/20 text-accent flex items-center justify-center text-[10px] font-bold">1</span>
                  {isFr ? "Cliquez sur Démarrer" : "Click Start"}
                </div>
                <p className="text-[10px] text-text-secondary leading-normal">
                  {isFr
                    ? "UvarniaHost démarre l'agent de tunneling Playit sécurisé."
                    : "UvarniaHost starts the secure Playit tunnel in the background."}
                </p>
              </div>

              <div className="p-3 rounded-lg border border-border bg-base space-y-1">
                <div className="flex items-center gap-2 font-semibold text-text-primary text-[11px]">
                  <span className="w-4 h-4 rounded-full bg-accent/10 border border-accent/20 text-accent flex items-center justify-center text-[10px] font-bold">2</span>
                  {isFr ? "Liez en 1 clic (1re fois)" : "1-Click Link (1st time)"}
                </div>
                <p className="text-[10px] text-text-secondary leading-normal">
                  {isFr
                    ? "Une seule fois : validez l'association gratuite sur Playit.gg."
                    : "One time only: confirm the free pairing on Playit.gg in browser."}
                </p>
              </div>

              <div className="p-3 rounded-lg border border-border bg-base space-y-1">
                <div className="flex items-center gap-2 font-semibold text-text-primary text-[11px]">
                  <span className="w-4 h-4 rounded-full bg-accent/10 border border-accent/20 text-accent flex items-center justify-center text-[10px] font-bold">3</span>
                  {isFr ? "Partagez l'adresse" : "Share the Address"}
                </div>
                <p className="text-[10px] text-text-secondary leading-normal">
                  {isFr
                    ? "Vos amis collent l'adresse dans Minecraft et jouent avec vous !"
                    : "Friends paste the address directly into Minecraft and join you!"}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* STATE 2: STARTING / DOWNLOADING */}
        {(playitStatus.status === "starting" || playitStatus.status === "downloading") && (
          <div className="p-4 rounded-xl border border-blue-500/30 bg-blue-500/5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Loader2 className="w-5 h-5 animate-spin text-accent shrink-0" />
              <div>
                <span className="font-semibold text-xs text-text-primary">
                  {playitStatus.status === "downloading"
                    ? (isFr ? "Téléchargement de l'exécutable officiel Playit..." : "Downloading official Playit binary...")
                    : (isFr ? "Connexion au réseau de tunneling sécurisé..." : "Connecting to secure tunneling network...")}
                </span>
                <p className="text-[11px] text-text-secondary mt-0.5">
                  {isFr
                    ? "Cette opération ne prend que quelques secondes."
                    : "This only takes a few moments."}
                </p>
              </div>
            </div>
            <button
              onClick={handleStopTunnel}
              disabled={isProcessing}
              className="px-3 py-1.5 rounded-lg border border-border hover:bg-subtle text-text-secondary hover:text-text-primary transition-colors text-xs shrink-0"
            >
              {isFr ? "Annuler" : "Cancel"}
            </button>
          </div>
        )}

        {/* STATE 3: WAITING CLAIM (ONE-TIME ACCOUNT PAIRING) */}
        {playitStatus.status === "waiting_claim" && playitStatus.claim_url && (
          <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-400">
              <ShieldCheck className="w-4 h-4" />
              {isFr
                ? "Liaison du serveur requise (gratuit et en 1 seul clic)"
                : "One-Time Account Pairing Required"}
            </div>
            <p className="text-[11px] text-text-secondary leading-relaxed">
              {isFr
                ? "Pour vous attribuer une adresse permanente et gratuite, Playit demande de lier ce serveur à votre compte. Cliquez sur le bouton ci-dessous pour ouvrir la page de validation dans votre navigateur (100% gratuit, sans carte bancaire ni abonnement)."
                : "To assign your server a permanent free address, Playit needs to link this server to an account. Click the button below to confirm the one-time link in your web browser."}
            </p>

            <div className="flex items-center flex-wrap gap-2 pt-1">
              <button
                onClick={() => handleOpenUrl(playitStatus.claim_url!)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-black text-xs font-bold transition-colors shadow-sm"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {isFr ? "Lier mon serveur sur Playit.gg" : "Open Link in Browser"}
              </button>

              <button
                onClick={() => copyToClipboard(playitStatus.claim_url!, "claim")}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border bg-base hover:bg-subtle text-text-primary text-xs transition-colors"
              >
                {copiedField === "claim" ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedField === "claim" ? (isFr ? "Lien copié !" : "Copied!") : (isFr ? "Copier le lien" : "Copy Link")}
              </button>

              <button
                onClick={handleStopTunnel}
                disabled={isProcessing}
                className="ml-auto px-3 py-2 rounded-lg border border-border hover:bg-subtle text-rose-400 hover:text-rose-300 text-xs transition-colors"
              >
                {isFr ? "Annuler" : "Cancel"}
              </button>
            </div>

            <p className="text-[10px] text-text-secondary italic">
              {isFr
                ? "Astuce : Dès que vous avez validé sur le site web, UvarniaHost détecte la liaison automatiquement et affiche votre adresse de jeu."
                : "Tip: Once you confirm on the webpage, UvarniaHost will automatically detect it and reveal your server address."}
            </p>
          </div>
        )}

        {/* STATE 4: ONLINE & READY */}
        {playitStatus.status === "online" && playitStatus.tunnel_address && (
          <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                <Radio className="w-4 h-4 animate-pulse" />
                {isFr ? "Adresse publique prête à être partagée !" : "Public Server Address (Online)"}
              </div>
              <button
                onClick={handleStopTunnel}
                disabled={isProcessing}
                className="flex items-center gap-1 px-2.5 py-1 text-xs border border-border bg-base hover:bg-subtle text-rose-400 hover:text-rose-300 rounded-lg transition-colors"
                title={isFr ? "Arrêter l'accès public" : "Stop Tunnel"}
              >
                <Square className="w-3 h-3" />
                {isFr ? "Couper l'accès public" : "Stop Tunnel"}
              </button>
            </div>

            <p className="text-[11px] text-text-secondary leading-relaxed">
              {isFr
                ? "Donnez cette adresse à vos amis. Ils peuvent la coller directement dans Minecraft pour vous rejoindre :"
                : "Share this address with your friends. They can paste it directly into their Minecraft Multiplayer menu:"}
            </p>

            {/* Address Display & Copy Button */}
            <div className="flex items-center flex-wrap gap-2">
              <input
                type="text"
                readOnly
                value={playitStatus.tunnel_address}
                className="flex-1 min-w-[280px] px-3.5 py-2 font-mono text-xs font-bold bg-subtle border border-emerald-500/40 rounded-lg text-emerald-300 outline-none select-all"
              />
              <button
                onClick={() => copyToClipboard(playitStatus.tunnel_address!, "tunnel")}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-semibold transition-colors shadow-sm"
              >
                {copiedField === "tunnel" ? <Check className="w-3.5 h-3.5 text-emerald-200" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedField === "tunnel" ? (isFr ? "Adresse copiée !" : "Copied!") : (isFr ? "Copier l'adresse" : "Copy Address")}
              </button>
            </div>

            {/* How to join guide for friends */}
            <div className="p-3 rounded-lg bg-base border border-border flex items-start gap-2.5 text-[11px]">
              <Info className="w-4 h-4 text-accent shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-semibold text-text-primary">
                  {isFr ? "Comment vos amis se connectent :" : "How your friends connect:"}
                </span>
                <p className="text-text-secondary">
                  {isFr
                    ? "Dans Minecraft, ils vont dans 'Multijoueur' > 'Connexion directe' (ou 'Nouveau serveur') et collent l'adresse ci-dessus. Aucune manipulation de box n'est requise de leur côté non plus."
                    : "In Minecraft, they go to 'Multiplayer' > 'Direct Connection' (or 'Add Server') and paste the address above. No port forwarding needed for them either."}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* STATE 5: ERROR */}
        {playitStatus.status === "error" && (
          <div className="p-4 rounded-xl border border-rose-500/30 bg-rose-500/10 flex items-center justify-between gap-4">
            <div className="text-xs text-rose-400 space-y-0.5">
              <span className="font-bold">
                {isFr ? "Le tunnel a rencontré une erreur." : "Tunnel encountered an error."}
              </span>
              <p className="text-[11px] text-text-secondary">
                {playitStatus.last_log || (isFr ? "Consultez les logs ci-dessous pour plus de détails." : "Check logs below for details.")}
              </p>
            </div>
            <button
              onClick={handleStartTunnel}
              disabled={isProcessing}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold transition-colors shrink-0"
            >
              <RefreshCw className="w-3 h-3" />
              {isFr ? "Réessayer" : "Retry"}
            </button>
          </div>
        )}

        {/* Collapsible Tunnel Daemon Logs */}
        <div className="pt-2 border-t border-border">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setShowLogs(!showLogs)}
              className="flex items-center gap-1.5 text-[11px] text-text-secondary hover:text-text-primary transition-colors font-medium"
            >
              <Terminal className="w-3.5 h-3.5" />
              {showLogs
                ? (isFr ? "Masquer les logs du tunnel" : "Hide Tunnel Logs")
                : (isFr ? "Afficher les logs en direct du tunnel" : "View Live Tunnel Logs")}
            </button>
            {logs.length > 0 && (
              <span className="text-[10px] text-text-secondary font-mono">
                {logs.length} {isFr ? "lignes" : "lines"}
              </span>
            )}
          </div>

          {showLogs && (
            <div
              ref={logContainerRef}
              className="mt-3 p-3 rounded-lg bg-base border border-border font-mono text-[11px] text-text-secondary max-h-48 overflow-y-auto space-y-0.5"
            >
              {logs.length === 0 ? (
                <div className="italic text-text-secondary/60">
                  {isFr ? "Aucun log enregistré pour l'instant." : "No tunnel logs recorded yet."}
                </div>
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

      {/* SECTION 2: RÉSEAU LOCAL (LAN) */}
      <div className="p-5 rounded-xl border border-border bg-surface space-y-3.5">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-accent/10 border border-accent/20 text-accent">
            <Wifi className="w-4 h-4" />
          </div>
          <div>
            <div className="font-semibold text-xs text-text-primary flex items-center gap-2">
              {isFr ? "Réseau Local (Wi-Fi / LAN à la maison)" : "Local Network Access (Wi-Fi / LAN)"}
            </div>
            <p className="text-[11px] text-text-secondary mt-0.5">
              {isFr
                ? "Réservé aux personnes connectées à la même box Wi-Fi ou au même routeur que vous (famille, colocataires dans la même maison)."
                : "For players connected to the same home Wi-Fi or Ethernet router network as you."}
            </p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <input
            type="text"
            readOnly
            value={`${localIp}:${serverPort}`}
            className="w-72 px-3.5 py-1.5 font-mono text-xs bg-subtle border border-border rounded-lg text-text-primary outline-none select-all"
          />
          <button
            onClick={() => copyToClipboard(`${localIp}:${serverPort}`, "lan")}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-border bg-subtle hover:bg-base text-text-primary text-xs transition-colors"
          >
            {copiedField === "lan" ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedField === "lan" ? (isFr ? "Adresse copiée !" : "Copied!") : (isFr ? "Copier l'adresse locale" : "Copy LAN IP")}
          </button>
        </div>

        <p className="text-[10px] text-text-secondary">
          {isFr
            ? "Important : Cette adresse ne fonctionnera pas pour des amis qui jouent depuis chez eux. Pour eux, utilisez l'accès public Playit.gg ci-dessus."
            : "Note: This local IP will not work for friends outside your home network. Use the Playit.gg public tunnel above for them."}
        </p>
      </div>

      {/* SECTION 3: NOM DE DOMAINE PERSONNALISÉ (OPTIONNEL) */}
      <div className="p-5 rounded-xl border border-border bg-surface space-y-3">
        <button
          onClick={() => setShowDomainHelp(!showDomainHelp)}
          className="w-full flex items-center justify-between text-left group"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-accent/10 border border-accent/20 text-accent">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <div className="font-semibold text-xs text-text-primary group-hover:text-accent transition-colors flex items-center gap-2">
                {isFr ? "Optionnel : Utiliser votre propre nom de domaine" : "Optional: Use a Custom Domain"}
                <span className="text-[10px] font-normal text-text-secondary font-mono">
                  (ex: play.monserveur.fr)
                </span>
              </div>
              <p className="text-[11px] text-text-secondary mt-0.5">
                {isFr
                  ? "Associez gratuitement un nom de domaine que vous possédez (OVH, Cloudflare, Namecheap, etc.) à votre serveur."
                  : "Link your own domain (e.g. from Cloudflare, OVH, Namecheap) to this server."}
              </p>
            </div>
          </div>
          {showDomainHelp ? (
            <ChevronUp className="w-4 h-4 text-text-secondary shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-text-secondary shrink-0" />
          )}
        </button>

        {showDomainHelp && (
          <div className="pt-3 border-t border-border space-y-3">
            <p className="text-[11px] text-text-secondary leading-relaxed">
              {isFr
                ? "Playit.gg permet d'associer gratuitement votre propre nom de domaine. Pour cela :"
                : "Playit.gg allows you to bind your custom domain for free in 2 steps:"}
            </p>

            <ol className="list-decimal list-inside space-y-1.5 text-[11px] text-text-secondary">
              <li>
                {isFr ? (
                  <>Rendez-vous sur la console Playit et ajoutez votre domaine personnalisé.</>
                ) : (
                  <>Go to Playit.gg dashboard and add your custom domain.</>
                )}
              </li>
              <li>
                {isFr ? (
                  <>Chez votre hébergeur DNS (Cloudflare, OVH, etc.), créez un enregistrement SRV ou CNAME pointant vers votre tunnel Playit :</>
                ) : (
                  <>On your DNS provider (Cloudflare, OVH, etc.), create a CNAME or SRV record pointing to your Playit tunnel address:</>
                )}
              </li>
            </ol>

            {/* DNS SRV Example Card */}
            <div className="p-3 rounded-lg bg-base border border-border space-y-1.5 font-mono text-[11px]">
              <div className="text-text-primary font-bold text-[10px] uppercase tracking-wider">
                {isFr ? "Exemple d'enregistrement DNS SRV Minecraft :" : "Example Minecraft SRV Record:"}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-text-secondary text-[10px]">
                <div>
                  <span className="text-text-primary font-semibold">Service :</span> <span className="text-accent">_minecraft</span>
                </div>
                <div>
                  <span className="text-text-primary font-semibold">Protocole :</span> <span className="text-accent">_tcp</span>
                </div>
                <div>
                  <span className="text-text-primary font-semibold">Nom / Host :</span> <span className="text-accent">play</span>
                </div>
                <div>
                  <span className="text-text-primary font-semibold">Port :</span> <span className="text-accent">{serverPort}</span>
                </div>
              </div>
            </div>

            <div className="pt-1">
              <button
                onClick={() => handleOpenUrl("https://playit.gg/manage")}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-subtle hover:bg-base text-text-primary text-xs transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {isFr ? "Gérer mes domaines sur Playit.gg" : "Manage Domains on Playit.gg"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
