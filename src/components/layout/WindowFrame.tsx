import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Minus, Square, X } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import brand from "../../assets/brand.svg";

const edges = ["North", "South", "East", "West", "NorthEast", "NorthWest", "SouthEast", "SouthWest"] as const;

const windowLabels = {
  fr: ["Réduire", "Agrandir", "Restaurer", "Fermer"],
  en: ["Minimize", "Maximize", "Restore", "Close"],
  es: ["Minimizar", "Maximizar", "Restaurar", "Cerrar"],
  it: ["Riduci a icona", "Massimizza", "Ripristina", "Chiudi"],
  de: ["Minimieren", "Maximieren", "Wiederherstellen", "Schließen"],
  ru: ["Свернуть", "Развернуть", "Восстановить", "Закрыть"],
  ar: ["تصغير", "تكبير", "استعادة", "إغلاق"],
};

export function WindowFrame({ children }: { children: ReactNode }) {
  const { language } = useLanguage();
  const labels = windowLabels[language];
  const native = isTauri();
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const disableContextMenu = (event: MouseEvent) => event.preventDefault();
    if (native) window.addEventListener("contextmenu", disableContextMenu);
    if (!native) return;

    const appWindow = getCurrentWindow();
    let active = true;
    const sync = () => {
      void appWindow.isMaximized().then(value => {
        if (active) setMaximized(value);
      }).catch(console.warn);
    };
    sync();
    const listener = appWindow.onResized(sync);
    return () => {
      active = false;
      window.removeEventListener("contextmenu", disableContextMenu);
      void listener.then(remove => remove()).catch(console.warn);
    };
  }, [native]);

  const windowAction = (action: "minimize" | "toggleMaximize" | "close") => {
    if (!native) return;
    void getCurrentWindow()[action]().catch(console.error);
  };

  return (
    <div className="app-window">
      <header className="app-titlebar" dir="ltr">
        <div className="app-titlebar-drag" data-tauri-drag-region>
          <img src={brand} alt="" draggable={false} />
          <span>UvarniaHost</span>
        </div>
        <div className="app-window-controls">
          <button type="button" disabled={!native} onClick={() => windowAction("minimize")} aria-label={labels[0]} title={labels[0]}><Minus size={16} /></button>
          <button type="button" disabled={!native} onClick={() => windowAction("toggleMaximize")} aria-label={maximized ? labels[2] : labels[1]} title={maximized ? labels[2] : labels[1]}>
            {maximized ? <Copy size={13} /> : <Square size={13} />}
          </button>
          <button type="button" className="app-window-close" disabled={!native} onClick={() => windowAction("close")} aria-label={labels[3]} title={labels[3]}><X size={17} /></button>
        </div>
      </header>
      <div className="app-window-content">{children}</div>
      {native && !maximized && edges.map(edge => (
        <div key={edge} className={"app-resize-edge resize-" + edge} aria-hidden="true"
          onPointerDown={event => {
            if (event.button !== 0) return;
            void getCurrentWindow().startResizeDragging(edge).catch(console.warn);
          }} />
      ))}
    </div>
  );
}
