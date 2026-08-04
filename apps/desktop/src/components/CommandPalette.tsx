import { useState } from "react";
import { FileSearch, FolderOpen, GitBranch, Moon, Plus, Search, Settings, SquareTerminal, Sun, X } from "lucide-react";
import { bridge } from "../lib/bridge";
import { useWorkspace } from "../state/workspace";

export function CommandPalette() {
  const commandPaletteOpen = useWorkspace((state) => state.commandPaletteOpen);
  if (!commandPaletteOpen) return null;
  return <CommandPaletteContent />;
}

function CommandPaletteContent() {
  const state = useWorkspace();
  const [query, setQuery] = useState("");
  const commands = [
    { label: "Open project folder", detail: "Project", icon: FolderOpen, run: async () => { const path = await bridge.chooseProject(); if (!path) return; const project = await bridge.addProject(path); state.addProject(project); } },
    { label: "New thread", detail: "Thread", icon: Plus, run: async () => { if (!state.selectedProjectId) return; state.addThread(await bridge.createThread({ projectId: state.selectedProjectId, title: "New thread", model: "gpt-5.4", provider: "openai" })); } },
    { label: "Show files", detail: "View", icon: FileSearch, run: async () => state.setActiveTool("files") },
    { label: "Show Git", detail: "View", icon: GitBranch, run: async () => state.setActiveTool("git") },
    { label: "Open terminal", detail: "View", icon: SquareTerminal, run: async () => state.setActiveTool("terminal") },
    { label: state.theme === "dark" ? "Use light theme" : "Use dark theme", detail: "Appearance", icon: state.theme === "dark" ? Sun : Moon, run: async () => state.setTheme(state.theme === "dark" ? "light" : "dark") },
    { label: "Open settings", detail: "Application", icon: Settings, run: async () => state.setSettingsOpen(true) },
  ];
  const filtered = commands.filter((command) => command.label.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="palette-backdrop" onMouseDown={(event) => event.target === event.currentTarget && state.setCommandPaletteOpen(false)}>
      <div className="command-palette" role="dialog" aria-label="Command palette">
        <label><Search size={16} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Type a command…" /><button onClick={() => state.setCommandPaletteOpen(false)}><X size={14} /></button></label>
        <div>{filtered.map((command) => { const Icon = command.icon; return <button key={command.label} onClick={() => void command.run().finally(() => state.setCommandPaletteOpen(false))}><Icon size={15} /><span>{command.label}</span><small>{command.detail}</small></button>; })}</div>
        <footer><span>↑↓ navigate</span><span>Enter select</span><span>Esc close</span></footer>
      </div>
    </div>
  );
}
