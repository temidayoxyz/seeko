import { useEffect } from "react";
import { Command, Menu, PanelLeftClose, Search, ShieldCheck, WifiOff } from "lucide-react";
import { bridge } from "./lib/bridge";
import { useWorkspace } from "./state/workspace";
import { CommandPalette } from "./components/CommandPalette";
import { Conversation } from "./components/Conversation";
import { LeftSidebar } from "./components/LeftSidebar";
import { RightTools } from "./components/RightTools";
import { SettingsDialog } from "./components/SettingsDialog";
import { IconButton } from "./components/Ui";

export default function App() {
  const state = useWorkspace();
  const theme = useWorkspace((workspace) => workspace.theme);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([bridge.loadSnapshot(), bridge.detectProviders(), bridge.profiles()]).then(([snapshot, providers, profiles]) => {
      if (cancelled) return;
      const workspace = useWorkspace.getState();
      workspace.hydrate(snapshot.projects, snapshot.threads, snapshot.messages);
      workspace.setProviders(providers, profiles);
    });
    let unlisten: () => void = () => {};
    void bridge.onAgentEvent((event) => useWorkspace.getState().processAgentEvent(event)).then((value) => { unlisten = value; });
    return () => { cancelled = true; unlisten(); };
  }, []);

  useEffect(() => {
    const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const resolved = theme === "system" ? (systemDark.matches ? "dark" : "light") : theme;
      document.documentElement.dataset.theme = resolved;
      document.documentElement.style.colorScheme = resolved;
    };
    apply();
    systemDark.addEventListener("change", apply);
    return () => systemDark.removeEventListener("change", apply);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.accent = localStorage.getItem("seeko-accent") || "blue";
    const onKeyDown = (event: KeyboardEvent) => {
      const workspace = useWorkspace.getState();
      const command = event.metaKey || event.ctrlKey;
      if (command && event.key.toLowerCase() === "k") {
        event.preventDefault();
        workspace.setCommandPaletteOpen(true);
      }
      if (command && event.key.toLowerCase() === "l") {
        event.preventDefault();
        window.dispatchEvent(new Event("seeko:focus-composer"));
      }
      if (event.key === "Escape") {
        if (workspace.commandPaletteOpen) workspace.setCommandPaletteOpen(false);
        else if (workspace.settingsOpen) workspace.setSettingsOpen(false);
        else if (workspace.rightOpen && !workspace.rightPinned) workspace.setPanels("right");
        else if (workspace.leftOpen && !workspace.leftPinned) workspace.setPanels("left");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const compact = window.matchMedia("(max-width: 1099px)");
    const apply = () => {
      if (!compact.matches) return;
      useWorkspace.setState((workspace) => ({
        leftOpen: workspace.leftPinned && workspace.leftOpen,
        rightOpen: workspace.rightPinned && workspace.rightOpen,
      }));
    };
    const timeout = window.setTimeout(apply, 0);
    compact.addEventListener("change", apply);
    return () => {
      window.clearTimeout(timeout);
      compact.removeEventListener("change", apply);
    };
  }, []);

  return (
    <div className={`app-shell ${state.leftOpen ? "left-visible" : ""} ${state.rightOpen ? "right-visible" : ""}`}>
      <div className="app-titlebar" data-tauri-drag-region>
        <div className="titlebar-left">
          <IconButton label={state.leftOpen ? "Close navigation" : "Open navigation"} onClick={() => state.setPanels("left")}><PanelLeftClose size={15} /></IconButton>
        </div>
        <button className="titlebar-project" onClick={() => state.setCommandPaletteOpen(true)}>
          <span>{state.projects.find((project) => project.id === state.selectedProjectId)?.displayName ?? "Seeko"}</span>
          <small>{state.threads.find((thread) => thread.id === state.selectedThreadId)?.title ?? "Local AI coding workspace"}</small>
        </button>
        <div className="titlebar-right">
          {state.offline && <span className="offline-chip"><WifiOff size={12} /> Offline</span>}
          <button className="command-trigger" onClick={() => state.setCommandPaletteOpen(true)}><Search size={13} /> Command <kbd><Command size={10} />K</kbd></button>
          <IconButton label="Application menu" onClick={() => state.setSettingsOpen(true)}><Menu size={15} /></IconButton>
        </div>
      </div>
      <div className="workspace-grid">
        {state.leftOpen && <LeftSidebar />}
        <Conversation />
        <RightTools />
      </div>
      <div className="statusbar">
        <div><span className={`connection-light ${state.runtimeStatus}`} />{state.runtimeStatus === "ready" ? "Connected" : "Local"}<span className="status-separator" />{state.offline ? <><WifiOff size={11} /> Offline</> : <><ShieldCheck size={11} /> Privacy controlled</>}</div>
        <div><span>{state.threads.find((thread) => thread.id === state.selectedThreadId)?.selectedModel ?? "Choose model"}</span><span className="status-separator" /><span>{state.permissionMode}</span><span className="status-separator" /><span>Seeko v0.1.0-alpha.1</span></div>
      </div>
      <SettingsDialog />
      <CommandPalette />
    </div>
  );
}
