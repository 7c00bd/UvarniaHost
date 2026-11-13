import React, { useState, useEffect, useRef } from "react";
import { Terminal, Send, Trash2, ArrowDown } from "lucide-react";
import { LogEntry } from "../../types/server";
import { useLanguage } from "../../context/LanguageContext";

interface ConsoleTabProps {
  logs: LogEntry[];
  onSendCommand: (cmd: string) => void;
  onClearLogs: () => void;
}

export const ConsoleTab: React.FC<ConsoleTabProps> = ({ logs, onSendCommand, onClearLogs }) => {
  const { t } = useLanguage();
  const [command, setCommand] = useState("");
  const [filter, setFilter] = useState<string>("");
  const terminalEndRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  useEffect(() => {
    if (autoScroll) {
      terminalEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs, autoScroll]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!command.trim()) return;
    onSendCommand(command);
    setCommand("");
  };

  const filteredLogs = filter
    ? logs.filter((log) => log.message.toLowerCase().includes(filter.toLowerCase()))
    : logs;

  return (
    <div className="flex flex-col h-full bg-[var(--bg-base)]">
      {/* Console Controls Bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-color)] bg-[var(--bg-surface)]">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-[var(--text-secondary)]" />
          <span className="text-xs font-semibold">{t.console.title}</span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder={t.console.searchLogs}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="px-2 py-1 text-xs bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md outline-none text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent)]"
          />
          <button
            onClick={() => setAutoScroll(!autoScroll)}
            className={`p-1.5 rounded-md border text-xs flex items-center gap-1 transition-colors ${
              autoScroll
                ? "border-[var(--accent)] text-[var(--accent)] bg-[var(--bg-subtle)]"
                : "border-[var(--border-color)] text-[var(--text-secondary)]"
            }`}
            title="Auto-scroll"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClearLogs}
            className="p-1.5 border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--danger)] rounded-md transition-colors"
            title={t.console.clear}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Log Feed */}
      <div className="flex-1 p-4 font-mono text-[11px] leading-5 overflow-y-auto space-y-0.5 select-text">
        {filteredLogs.length === 0 ? (
          <div className="text-[var(--text-secondary)] italic">{t.console.noLogs}</div>
        ) : (
          filteredLogs.map((log, index) => (
            <div key={index} className="flex items-start gap-2 hover:bg-[var(--bg-subtle)]/50 px-1 rounded">
              <span className="text-[var(--text-secondary)] shrink-0 select-none">
                {new Date(log.timestamp).toLocaleTimeString()}
              </span>
              <span
                className={`shrink-0 font-semibold uppercase text-[10px] px-1 rounded select-none ${
                  log.level === "ERROR"
                    ? "text-[var(--danger)] bg-[var(--danger)]/10"
                    : log.level === "WARN"
                    ? "text-[var(--warning)] bg-[var(--warning)]/10"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                [{log.level}]
              </span>
              <span
                className={`break-all ${
                  log.level === "ERROR"
                    ? "text-[var(--danger)]"
                    : log.level === "WARN"
                    ? "text-[var(--warning)]"
                    : "text-[var(--text-primary)]"
                }`}
              >
                {log.message}
              </span>
            </div>
          ))
        )}
        <div ref={terminalEndRef} />
      </div>

      {/* Command Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="p-3 border-t border-[var(--border-color)] bg-[var(--bg-surface)] flex gap-2"
      >
        <div className="relative flex-1">
          <span className="absolute left-3 top-2.5 text-xs font-mono text-[var(--text-secondary)]">/</span>
          <input
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder={t.console.placeholder}
            className="w-full pl-7 pr-3 py-1.5 text-xs font-mono bg-[var(--bg-subtle)] border border-[var(--border-color)] rounded-md outline-none text-[var(--text-primary)] placeholder-[var(--text-secondary)] focus:border-[var(--accent)]"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-1.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium rounded-md flex items-center gap-1.5 transition-colors"
        >
          <Send className="w-3.5 h-3.5" />
          {t.console.execute}
        </button>
      </form>
    </div>
  );
};

