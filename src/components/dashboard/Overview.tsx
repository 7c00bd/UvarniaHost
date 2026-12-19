import { Activity, Box, ChevronRight, Cpu, Database, MemoryStick, Monitor, Play, Plus, Square, Star } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { useServers } from "../../context/ServerContext";
import { useSettings } from "../../context/SettingsContext";
import type { ServerInstance } from "../../types/server";

interface Props {
  overview: boolean;
  onCreate: () => void;
  onOpen: (server: ServerInstance) => void;
  onFiles: (server: ServerInstance) => void;
}

export function Overview({ overview, onCreate, onOpen, onFiles }: Props) {
  const { t, language } = useLanguage();
  const { servers, activeServer, logs, startServer, stopServer } = useServers();
  const { hostRam, safeMaxRamMb, ramSafety } = useSettings();
  const featured = activeServer ?? servers[0];
  const total = hostRam?.total_ram_mb;
  const available = hostRam?.available_ram_mb;
  const used = total && available != null ? Math.max(0, total - available) : undefined;
  const number = new Intl.NumberFormat(language, { maximumFractionDigits: 2 });
  const time = new Intl.DateTimeFormat(language, { hour: "2-digit", minute: "2-digit" });
  const memory = (mb?: number) => mb == null || !Number.isFinite(mb)
    ? t.settings.unavailable
    : new Intl.NumberFormat(language, { style: "unit", unit: "gigabyte", maximumFractionDigits: 2 }).format(mb / 1024);

  const statusLabel = {
    running: t.overview.online,
    stopped: t.overview.offline,
    starting: t.header.starting,
    stopping: t.header.stopping,
    crashed: t.overview.crashed,
  };

  const activity = overview ? servers.flatMap((server) =>
    (logs[server.id] ?? []).slice(-5).map((entry) => ({ server, entry })),
  ).sort((a, b) => b.entry.timestamp - a.entry.timestamp).slice(0, 5) : [];

  const serverAction = (server: ServerInstance, iconOnly = false) => {
    const running = server.status === "running";
    const busy = server.status === "starting" || server.status === "stopping";
    const label = running ? t.header.stop : t.header.start;
    const Icon = running ? Square : Play;
    return (
      <button type="button" className={iconOnly || running ? "obs-button" : "obs-button obs-primary"}
        disabled={busy} aria-label={label} title={label}
        onClick={() => running ? stopServer(server.id) : startServer(server.id)}>
        <Icon size={16} />{!iconOnly && label}
      </button>
    );
  };

  return (
    <div className="obs-content">
      <header className="obs-heading">
        <h1>{overview ? t.overview.title : t.overview.servers}</h1>
        {overview && <p>{t.overview.subtitle}</p>}
      </header>

      {overview && (
        <div className="obs-top">
          <section className="obs-feature">
            <div className="obs-feature-badge"><Star size={15} />{t.overview.featured}</div>
            <h2>{featured?.name ?? t.sidebar.noServers}</h2>
            {featured && (
              <>
                <span className="obs-status" data-status={featured.status}>{statusLabel[featured.status]}</span>
                <div className="obs-meta"><Box size={17} />Minecraft {featured.version}<span>·</span><span className="capitalize">{featured.type}</span></div>
              </>
            )}
            <div className="obs-actions">
              {featured ? (
                <>
                  {serverAction(featured)}
                  <button type="button" className="obs-button" onClick={() => onOpen(featured)}>{t.nav.console}</button>
                  <button type="button" className="obs-button" onClick={() => onFiles(featured)}>{t.nav.files}</button>
                </>
              ) : (
                <button type="button" className="obs-button obs-primary" onClick={onCreate}><Plus size={17} />{t.nav.createServer}</button>
              )}
            </div>
          </section>

          <section className="obs-panel obs-host">
            <h2><Monitor size={21} />{t.overview.host}</h2>
            <dl className="obs-memory">
              <div><dt><MemoryStick size={17} />{t.settings.totalPhysicalRam}</dt><dd>{memory(total || undefined)}</dd></div>
              <div><dt>{t.settings.safeLimit}</dt><dd>{ramSafety ? memory(total ? safeMaxRamMb : undefined) : t.settings.disabled}</dd></div>
            </dl>
            <dl className="obs-host-stats">
              <div><dt>{t.overview.usedMemory}</dt><dd>{memory(used)}</dd></div>
              {total && used !== undefined ? <progress aria-label={t.overview.usedMemory} value={used} max={total} /> : null}
              <div><dt>{t.settings.availableRam}</dt><dd>{memory(available)}</dd></div>
              <div><dt><Cpu size={16} />{t.overview.runningServers}</dt><dd>{number.format(servers.filter((server) => server.status === "running").length)} / {number.format(servers.length)}</dd></div>
            </dl>
          </section>
        </div>
      )}

      <div className={overview ? "obs-bottom" : undefined}>
        <section className="obs-panel">
          <header className="obs-panel-head">
            <h2><Database size={20} />{t.overview.servers} <span>({number.format(servers.length)})</span></h2>
            <button type="button" className="obs-button obs-primary" onClick={onCreate}><Plus size={17} />{t.nav.createServer}</button>
          </header>
          {servers.length === 0 && <p className="obs-empty">{t.sidebar.noServers}</p>}
          <ul className="obs-list">
            {servers.map((server) => (
              <li key={server.id} className="obs-server-row" data-featured={server.id === featured?.id}>
                <button type="button" className="obs-server-link" onClick={() => onOpen(server)}>
                  <span className="obs-server-icon"><Box size={20} /></span>
                  <span className="obs-server-name"><strong>{server.name}</strong><small>{server.version} · <span className="capitalize">{server.type}</span></small></span>
                </button>
                <span className="obs-status" data-status={server.status}>{statusLabel[server.status]}</span>
                {serverAction(server, true)}
                <button type="button" className="obs-button obs-chevron" aria-label={server.name + " · " + t.nav.console} onClick={() => onOpen(server)}><ChevronRight size={17} /></button>
              </li>
            ))}
          </ul>
        </section>

        {overview && (
          <section className="obs-panel">
            <header className="obs-panel-head"><h2><Activity size={21} />{t.overview.recentActivity}</h2></header>
            {activity.length === 0 && <p className="obs-empty">{t.overview.noActivity}</p>}
            <ul className="obs-list obs-activity">
              {activity.map(({ server, entry }, index) => (
                <li key={server.id + "-" + entry.timestamp + "-" + index}>
                  <button type="button" onClick={() => onOpen(server)}>
                    <Activity size={15} />
                    <span><strong>{server.name}</strong><small>{entry.message}</small></span>
                    <time dateTime={new Date(entry.timestamp).toISOString()}>{time.format(entry.timestamp)}</time>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
