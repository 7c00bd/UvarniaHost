import { isTauri } from "@tauri-apps/api/core";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { ArrowDownToLine, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { useServers } from "../../context/ServerContext";

type Phase = "idle" | "checking" | "downloading" | "installing";

export function AppUpdates() {
  const { language } = useLanguage();
  const { servers } = useServers();
  const fr = language === "fr";
  const supported = isTauri() && navigator.userAgent.includes("Windows");
  const serverBusy = servers.some(({ status }) =>
    status === "running" || status === "starting" || status === "stopping",
  );
  const busyServerRef = useRef(serverBusy);
  busyServerRef.current = serverBusy;

  const dialog = useRef<HTMLDialogElement>(null);
  const current = useRef<Update | null>(null);
  const phaseRef = useRef<Phase>("idle");
  const alive = useRef(false);
  const requested = useRef(0);
  const notifiedVersion = useRef<string>();
  const [phase, setPhase] = useState<Phase>("idle");
  const [update, setUpdate] = useState<Update | null>(null);
  const [notice, setNotice] = useState(false);
  const [upToDate, setUpToDate] = useState(false);
  const [error, setError] = useState<"check" | "install">();
  const [progress, setProgress] = useState<number>();
  const [ready, setReady] = useState(false);

  const changePhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const checkForUpdates = useCallback(async (manual = false) => {
    if (phaseRef.current !== "idle") return;
    const run = ++requested.current;
    if (manual) {
      changePhase("checking");
      setError(undefined);
      setUpToDate(false);
    }
    try {
      const result = await check({ timeout: 15000 });
      if (!alive.current || requested.current !== run || (!manual && phaseRef.current !== "idle")) {
        await result?.close();
        return;
      }
      const previous = current.current;
      if (previous?.version === result?.version && previous) {
        await result?.close();
        return;
      }
      current.current = result;
      setUpdate(result);
      setReady(false);
      if (previous) void previous.close().catch(console.warn);
      if (!result) {
        setNotice(false);
        if (manual) setUpToDate(true);
        return;
      }
      if (notifiedVersion.current !== result.version) {
        notifiedVersion.current = result.version;
        if (!manual && !dialog.current?.open) setNotice(true);
      }
    } catch (reason) {
      if (manual && alive.current && requested.current === run) setError("check");
      console.warn("Update check failed", reason);
    } finally {
      if (manual && alive.current && requested.current === run) changePhase("idle");
    }
  }, [changePhase]);

  useEffect(() => {
    if (!supported) return;
    alive.current = true;
    const initial = window.setTimeout(() => void checkForUpdates(), 1500);
    const interval = window.setInterval(() => void checkForUpdates(), 20 * 60 * 1000);
    return () => {
      alive.current = false;
      requested.current++;
      window.clearTimeout(initial);
      window.clearInterval(interval);
      void current.current?.close().catch(console.warn);
      current.current = null;
    };
  }, [checkForUpdates, supported]);

  const open = () => {
    setNotice(false);
    if (!dialog.current?.open) dialog.current?.showModal();
    if (!current.current) void checkForUpdates(true);
  };

  const install = async () => {
    const candidate = current.current;
    if (!candidate || phaseRef.current !== "idle" || busyServerRef.current) return;
    setError(undefined);
    try {
      if (!ready) {
        changePhase("downloading");
        let downloaded = 0;
        let size = 0;
        setProgress(undefined);
        await candidate.download((event) => {
          if (event.event === "Started") size = event.data.contentLength ?? 0;
          if (event.event === "Progress") {
            downloaded += event.data.chunkLength;
            if (size > 0) setProgress(Math.min(100, Math.round(downloaded / size * 100)));
          }
        }, { timeout: 300000 });
        setReady(true);
      }
      if (busyServerRef.current) return;
      changePhase("installing");
      await candidate.install();
    } catch (reason) {
      console.error("Update installation failed", reason);
      setReady(false);
      setError("install");
    } finally {
      changePhase("idle");
    }
  };

  if (!supported) return null;
  const title = fr ? "Mises à jour" : "Updates";
  const available = fr ? "Nouvelle mise à jour" : "New update";
  const installing = phase === "downloading" || phase === "installing";

  return (
    <>
      <button type="button" className="app-update-entry" onClick={open} aria-label={update ? available : title} title={update ? available : title}>
        <RefreshCw size={20} />
        <span>{title}</span>
        {update && <span className="app-update-dot" aria-hidden="true" />}
      </button>

      <div className="app-update-announcer" aria-live="polite">
        {notice && update && (
          <section className="obs-panel app-update-toast" aria-labelledby="app-update-toast-title">
            <ArrowDownToLine size={22} />
            <div>
              <strong id="app-update-toast-title">{available}</strong>
              <p>UvarniaHost {update.version}</p>
              <button type="button" className="obs-button obs-primary" onClick={open}>{fr ? "Voir la mise à jour" : "View update"}</button>
            </div>
            <button type="button" className="app-update-close" aria-label={fr ? "Masquer la notification" : "Dismiss notification"} onClick={() => setNotice(false)}><X size={17} /></button>
          </section>
        )}
      </div>

      <dialog className="obs-panel app-update-dialog" ref={dialog} aria-labelledby="app-update-title">
        <header className="obs-panel-head">
          <h2 id="app-update-title"><RefreshCw size={20} />{title}</h2>
          <button type="button" className="app-update-close" aria-label={fr ? "Fermer" : "Close"} onClick={() => dialog.current?.close()}><X size={20} /></button>
        </header>
        {update && (
          <>
            <p><strong>{available} · {update.version}</strong></p>
            <p>{fr ? "Version installée" : "Installed version"} · {update.currentVersion}</p>
            {update.body && <pre className="app-update-notes">{update.body}</pre>}
            <p>{fr ? "UvarniaHost redémarrera après l’installation." : "UvarniaHost will restart after installation."}</p>
            {serverBusy && <p role="status">{fr ? "Arrête tes serveurs Minecraft avant l’installation." : "Stop your Minecraft servers before installing."}</p>}
          </>
        )}
        {phase === "checking" && <p role="status">{fr ? "Recherche de mises à jour…" : "Checking for updates…"}</p>}
        {upToDate && !update && <p role="status">{fr ? "UvarniaHost est à jour." : "UvarniaHost is up to date."}</p>}
        {phase === "downloading" && (
          <div className="app-update-progress">
            <p role="status">{fr ? "Téléchargement…" : "Downloading…"} {progress === undefined ? "" : `${progress} %`}</p>
            <progress aria-label={fr ? "Progression du téléchargement" : "Download progress"} value={progress} max={100} />
          </div>
        )}
        {phase === "installing" && <p role="status">{fr ? "Lancement de l’installation…" : "Launching installation…"}</p>}
        {error && <p role="alert" className="app-update-error">{error === "check"
          ? (fr ? "Impossible de vérifier les mises à jour. Réessaie dans un instant." : "Could not check for updates. Try again shortly.")
          : (fr ? "La mise à jour n’a pas pu être installée. Tu peux réessayer." : "The update could not be installed. You can try again.")}</p>}
        <div className="obs-actions">
          {update ? (
            <button type="button" className="obs-button obs-primary" disabled={installing || serverBusy} onClick={() => void install()}>
              <ArrowDownToLine size={16} />
              {ready ? (fr ? "Installer" : "Install") : (fr ? "Télécharger et installer" : "Download and install")}
            </button>
          ) : (
            <button type="button" className="obs-button obs-primary" disabled={phase === "checking"} onClick={() => void checkForUpdates(true)}>
              {fr ? "Vérifier les mises à jour" : "Check for updates"}
            </button>
          )}
          <button type="button" className="obs-button" onClick={() => dialog.current?.close()}>{fr ? "Plus tard" : "Later"}</button>
        </div>
      </dialog>
    </>
  );
}
