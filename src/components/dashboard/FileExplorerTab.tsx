import React, { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Folder, FileText, ChevronRight, Save, ArrowLeft, RefreshCw } from "lucide-react";
import { FileEntry } from "../../types/server";

interface FileExplorerTabProps {
  serverDirectory: string;
}

export const FileExplorerTab: React.FC<FileExplorerTabProps> = ({ serverDirectory }) => {
  const [currentPath, setCurrentPath] = useState("");
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string>("");
  const [isSaving, setIsSaving] = useState(false);

  const loadDirectory = async (path: string) => {
    try {
      const result = await invoke<FileEntry[]>("read_server_directory", {
        serverDir: serverDirectory,
        subpath: path,
      });
      setEntries(result);
      setSelectedFile(null);
    } catch (err) {
      console.error("Failed to read directory", err);
    }
  };

  useEffect(() => {
    loadDirectory(currentPath);
  }, [currentPath, serverDirectory]);

  const handleOpenFolder = (folderName: string) => {
    const nextPath = currentPath ? `${currentPath}/${folderName}` : folderName;
    setCurrentPath(nextPath);
  };

  const handleGoBack = () => {
    if (!currentPath) return;
    const parts = currentPath.split("/");
    parts.pop();
    setCurrentPath(parts.join("/"));
  };

  const handleOpenFile = async (fileName: string) => {
    const filePath = currentPath ? `${currentPath}/${fileName}` : fileName;
    try {
      const content = await invoke<string>("read_file_content", {
        serverDir: serverDirectory,
        fileRelativePath: filePath,
      });
      setSelectedFile(filePath);
      setFileContent(content);
    } catch (err) {
      console.error("Failed to read file", err);
    }
  };

  const handleSaveFile = async () => {
    if (!selectedFile) return;
    setIsSaving(true);
    try {
      await invoke("write_file_content", {
        serverDir: serverDirectory,
        fileRelativePath: selectedFile,
        content: fileContent,
      });
    } catch (err) {
      console.error("Failed to save file", err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex h-full bg-[var(--bg-base)]">
      {/* File Tree Panel */}
      <div className="w-80 border-r border-[var(--border-color)] bg-[var(--bg-surface)] flex flex-col h-full">
        <div className="p-3 border-b border-[var(--border-color)] flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs truncate">
            {currentPath && (
              <button
                onClick={handleGoBack}
                className="p-1 hover:bg-[var(--bg-subtle)] rounded transition-colors"
                title="Go Up"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            )}
            <span className="font-medium text-[var(--text-primary)] truncate">
              /{currentPath || "root"}
            </span>
          </div>
          <button
            onClick={() => loadDirectory(currentPath)}
            className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {entries.map((entry) => (
            <button
              key={entry.name}
              onClick={() =>
                entry.is_dir ? handleOpenFolder(entry.name) : handleOpenFile(entry.name)
              }
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs transition-colors text-left ${
                selectedFile && selectedFile.endsWith(entry.name)
                  ? "bg-[var(--accent)]/10 text-[var(--accent)] font-medium"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                {entry.is_dir ? (
                  <Folder className="w-4 h-4 text-[var(--accent)] shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                )}
                <span className="truncate">{entry.name}</span>
              </div>
              {entry.is_dir && <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-40" />}
            </button>
          ))}
        </div>
      </div>

      {/* Editor Panel */}
      <div className="flex-1 flex flex-col h-full">
        {selectedFile ? (
          <>
            <div className="h-11 border-b border-[var(--border-color)] bg-[var(--bg-surface)] px-4 flex items-center justify-between">
              <span className="text-xs font-mono font-medium text-[var(--text-primary)]">
                {selectedFile}
              </span>
              <button
                onClick={handleSaveFile}
                disabled={isSaving}
                className="flex items-center gap-1.5 px-3 py-1 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium rounded transition-colors disabled:opacity-50"
              >
                <Save className="w-3 h-3" />
                {isSaving ? "Saving..." : "Save"}
              </button>
            </div>
            <textarea
              value={fileContent}
              onChange={(e) => setFileContent(e.target.value)}
              className="flex-1 w-full p-4 font-mono text-xs bg-[var(--bg-base)] text-[var(--text-primary)] outline-none resize-none leading-relaxed select-text"
              spellCheck={false}
            />
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-xs text-[var(--text-secondary)]">
            Select a configuration file (.yml, .properties, .json) to view or edit.
          </div>
        )}
      </div>
    </div>
  );
};

