import { type ReactNode, useEffect, useRef, useState } from "react";
import { useAnimation } from "../../context/AnimationContext";
import { useLanguage } from "../../context/LanguageContext";
import { useServers } from "../../context/ServerContext";
import { useSettings } from "../../context/SettingsContext";
import brand from "../../assets/brand.svg";

const loadingLabels = {
  fr: "Préparation de votre espace…",
  en: "Preparing your workspace…",
  es: "Preparando tu espacio…",
  it: "Preparazione dello spazio…",
  de: "Arbeitsbereich wird vorbereitet…",
  ru: "Подготовка рабочего пространства…",
  ar: "جارٍ إعداد مساحة العمل…",
};

export function StartupCover({ children }: { children: ReactNode }) {
  const { initialized: serversReady } = useServers();
  const { initialized: settingsReady } = useSettings();
  const { mode } = useAnimation();
  const { language } = useLanguage();
  const [visible, setVisible] = useState(true);
  const [leaving, setLeaving] = useState(false);
  const [timeout, setTimeoutReached] = useState(false);
  const started = useRef(performance.now());
  const animated = mode !== "none" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    const timer = window.setTimeout(() => setTimeoutReached(true), 7000);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!visible || leaving || (!timeout && (!serversReady || !settingsReady))) return;
    const remaining = animated ? Math.max(0, 750 - (performance.now() - started.current)) : 0;
    const timer = window.setTimeout(() => {
      if (animated) setLeaving(true);
      else setVisible(false);
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [animated, leaving, serversReady, settingsReady, timeout, visible]);

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setVisible(false), animated ? 220 : 0);
    return () => window.clearTimeout(timer);
  }, [animated, leaving]);

  return (
    <>
      <div className="app-workspace" ref={element => { if (element) element.inert = visible; }}>{children}</div>
      {visible && <section className="app-splash" data-leaving={leaving} role="status" aria-live="polite">
        <div className="app-splash-brand">
          <img src={brand} alt="" draggable={false} />
          <div className="app-splash-title">Uvarnia<span>Host</span></div>
        </div>
        <p>{loadingLabels[language]}</p>
        <div className="app-splash-track" aria-hidden="true"><i /></div>
      </section>}
    </>
  );
}
