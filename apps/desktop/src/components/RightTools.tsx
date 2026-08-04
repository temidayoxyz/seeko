import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Braces,
  CaseSensitive,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleDot,
  CodeXml,
  File,
  FileCode2,
  Files,
  Folder,
  GitBranch,
  GitCommitHorizontal,
  GitPullRequestArrow,
  Network,
  PackageCheck,
  PanelRightClose,
  Play,
  Plus,
  RefreshCw,
  Search,
  Server,
  Settings,
  ShieldCheck,
  SquareTerminal,
  TerminalSquare,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { bridge, isDesktop } from "../lib/bridge";
import { useWorkspace } from "../state/workspace";
import type { FileContent, FileEntry, GitSnapshot, SearchHit, ToolId } from "../types";
import { EmptyState, IconButton, SectionLabel, Spinner } from "./Ui";

const tools: { id: ToolId; label: string; icon: typeof Files }[] = [
  { id: "files", label: "Files", icon: Files },
  { id: "git", label: "Git", icon: GitBranch },
  { id: "search", label: "Search", icon: Search },
  { id: "terminal", label: "Terminal", icon: SquareTerminal },
  { id: "mcp", label: "MCP", icon: Network },
  { id: "problems", label: "Problems", icon: AlertTriangle },
  { id: "tools", label: "Tools", icon: Wrench },
];

function FileIcon({ entry }: { entry: FileEntry }) {
  if (entry.isDirectory) return <Folder size={14} />;
  if (/\.(ts|tsx|js|jsx|rs|py|go|swift|kt)$/.test(entry.name)) return <FileCode2 size={14} />;
  if (/\.(json|toml|yaml|yml)$/.test(entry.name)) return <Braces size={14} />;
  return <File size={14} />;
}

function FilesTool() {
  const projectId = useWorkspace((state) => state.selectedProjectId);
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [filter, setFilter] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<FileContent>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const refresh = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    setError(undefined);
    try {
      setFiles(await bridge.listFiles(projectId));
    } catch (caught) {
      setError(String(caught));
    } finally {
      setLoading(false);
    }
  }, [projectId]);
  useEffect(() => {
    const timeout = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timeout);
  }, [refresh]);

  const visible = useMemo(() => files.filter((entry) => {
    if (filter && !entry.path.toLowerCase().includes(filter.toLowerCase())) return false;
    const segments = entry.path.split("/");
    segments.pop();
    let parent = "";
    for (const segment of segments) {
      parent = parent ? `${parent}/${segment}` : segment;
      if (collapsed.has(parent)) return false;
    }
    return true;
  }), [files, filter, collapsed]);

  const openFile = async (entry: FileEntry) => {
    if (entry.isDirectory) {
      setCollapsed((current) => {
        const next = new Set(current);
        if (next.has(entry.path)) next.delete(entry.path);
        else next.add(entry.path);
        return next;
      });
      return;
    }
    if (!projectId) return;
    setError(undefined);
    try {
      setSelected(await bridge.readFile(projectId, entry.path));
    } catch (caught) {
      setError(String(caught));
    }
  };

  if (selected) {
    return (
      <div className="tool-content file-inspector">
        <div className="tool-header inspector-header">
          <IconButton label="Back to files" onClick={() => setSelected(undefined)}><ChevronLeft size={15} /></IconButton>
          <div><strong>{selected.path.split("/").at(-1)}</strong><small>{selected.path}</small></div>
          <span>{selected.truncated ? "Preview truncated" : "Read only"}</span>
        </div>
        <pre className="code-preview"><code>{selected.content}</code></pre>
      </div>
    );
  }

  return (
    <div className="tool-content">
      <div className="tool-header">
        <div><strong>Files</strong><small>{files.length} entries</small></div>
        <div className="tool-actions">
          <IconButton label="Refresh files" onClick={() => void refresh()}><RefreshCw size={14} /></IconButton>
        </div>
      </div>
      <label className="tool-search">
        <Search size={13} />
        <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter files…" />
        {filter && <button onClick={() => setFilter("")}><X size={12} /></button>}
      </label>
      {error && <div className="inline-error"><AlertTriangle size={13} />{error}</div>}
      {loading ? <Spinner label="Reading project" /> : (
        <div className="file-tree" role="tree">
          {visible.map((entry) => (
            <button key={entry.path} className="file-row" style={{ paddingLeft: 10 + entry.depth * 15 }} onClick={() => void openFile(entry)} role="treeitem">
              {entry.isDirectory ? (collapsed.has(entry.path) ? <ChevronRight size={12} /> : <ChevronDown size={12} />) : <span className="tree-spacer" />}
              <FileIcon entry={entry} />
              <span>{entry.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function GitTool() {
  const projectId = useWorkspace((state) => state.selectedProjectId);
  const [snapshot, setSnapshot] = useState<GitSnapshot>();
  const [diff, setDiff] = useState("");
  const [commitMessage, setCommitMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const refresh = useCallback(async () => {
    if (!projectId) return;
    setError(undefined);
    try {
      setSnapshot(await bridge.gitSnapshot(projectId));
    } catch (caught) {
      setError(String(caught));
    }
  }, [projectId]);
  useEffect(() => {
    const timeout = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timeout);
  }, [refresh]);

  const mutate = async (operation: () => Promise<unknown>) => {
    setBusy(true);
    setError(undefined);
    try {
      await operation();
      await refresh();
    } catch (caught) {
      setError(String(caught));
    } finally {
      setBusy(false);
    }
  };

  if (snapshot && !snapshot.isRepository) {
    return <EmptyState icon={<GitBranch size={20} />} title="Not a Git repository" detail="Seeko never initializes Git automatically. Initialize it yourself when this folder should become a repository." />;
  }

  return (
    <div className="tool-content git-tool">
      <div className="tool-header">
        <div><strong>Git</strong><small>{snapshot?.branch ?? "Loading repository…"}</small></div>
        <IconButton label="Refresh Git status" onClick={() => void refresh()}><RefreshCw size={14} /></IconButton>
      </div>
      {snapshot?.remote && <div className="repo-remote"><GitBranch size={12} /><span>{snapshot.remote}</span></div>}
      {error && <div className="inline-error"><AlertTriangle size={13} />{error}</div>}
      <SectionLabel>{`Changes ${snapshot?.files.length ? `(${snapshot.files.length})` : ""}`}</SectionLabel>
      <div className="git-files">
        {snapshot?.files.map((file) => {
          const staged = file.indexStatus.trim().length > 0 && file.indexStatus !== "?";
          return (
            <div className="git-file" key={file.path}>
              <button className="git-file-name" onClick={() => projectId && void bridge.gitDiff(projectId, file.path, staged).then(setDiff)}>
                <FileCode2 size={13} /><span>{file.path}</span><em>{staged ? file.indexStatus : file.worktreeStatus}</em>
              </button>
              <IconButton
                label={staged ? `Unstage ${file.path}` : `Stage ${file.path}`}
                onClick={() => projectId && void mutate(() => staged ? bridge.gitUnstage(projectId, [file.path]) : bridge.gitStage(projectId, [file.path]))}
              >
                {staged ? <X size={12} /> : <Plus size={12} />}
              </IconButton>
            </div>
          );
        })}
        {snapshot?.files.length === 0 && <div className="clean-state"><PackageCheck size={15} /> Working tree clean</div>}
      </div>
      {diff && (
        <div className="diff-preview-wrap">
          <div><span>Diff</span><button onClick={() => setDiff("")}><X size={12} /></button></div>
          <pre className="diff-preview">{diff}</pre>
        </div>
      )}
      <div className="commit-box">
        <textarea value={commitMessage} onChange={(event) => setCommitMessage(event.target.value)} placeholder="Commit message" rows={2} />
        <button className="button primary full" disabled={!commitMessage.trim() || busy} onClick={() => projectId && void mutate(async () => {
          await bridge.gitCommit(projectId, commitMessage);
          setCommitMessage("");
        })}><GitCommitHorizontal size={13} /> Commit</button>
        <button className="button subtle full" disabled={busy || !snapshot?.remote} onClick={() => {
          if (!projectId || !snapshot) return;
          const confirmed = window.confirm(`Push branch '${snapshot.branch}' to '${snapshot.remote}'? This sends commits to an external service.`);
          if (confirmed) void mutate(() => bridge.gitPush(projectId));
        }}><GitPullRequestArrow size={13} /> Push…</button>
      </div>
      <SectionLabel>Recent commits</SectionLabel>
      <div className="commit-list">
        {snapshot?.recentCommits.map((commit) => (
          <div key={commit.sha}><code>{commit.sha}</code><span>{commit.subject}</span><time>{commit.relativeTime}</time></div>
        ))}
      </div>
    </div>
  );
}

function SearchTool() {
  const projectId = useWorkspace((state) => state.selectedProjectId);
  const [query, setQuery] = useState("");
  const [regex, setRegex] = useState(false);
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!projectId || !query) return;
    setBusy(true);
    try { setHits(await bridge.searchProject(projectId, query, regex, caseSensitive)); } finally { setBusy(false); }
  };
  return (
    <div className="tool-content search-tool">
      <div className="tool-header"><div><strong>Search</strong><small>Gitignore-aware text search</small></div></div>
      <form className="search-form" onSubmit={(event) => { event.preventDefault(); void run(); }}>
        <label><Search size={13} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search in project…" /></label>
        <div>
          <button type="button" className={caseSensitive ? "active" : ""} onClick={() => setCaseSensitive(!caseSensitive)} title="Match case"><CaseSensitive size={14} /></button>
          <button type="button" className={regex ? "active" : ""} onClick={() => setRegex(!regex)} title="Use regular expression"><CodeXml size={14} /></button>
          <button type="submit" disabled={!query || busy}>{busy ? <RefreshCw size={13} className="spin" /> : "Search"}</button>
        </div>
      </form>
      <div className="search-results">
        {hits.map((hit, index) => (
          <button key={`${hit.path}-${hit.line}-${index}`} onClick={() => useWorkspace.getState().setActiveTool("files")}>
            <strong>{hit.path}<span>:{hit.line}</span></strong>
            <code>{hit.preview}</code>
          </button>
        ))}
        {query && !busy && hits.length === 0 && <div className="quiet-empty">No matches in indexed text files.</div>}
      </div>
    </div>
  );
}

interface TerminalSessionState { id: string; title: string; output: string }

function TerminalTool() {
  const projectId = useWorkspace((state) => state.selectedProjectId);
  const [sessions, setSessions] = useState<TerminalSessionState[]>([]);
  const [activeId, setActiveId] = useState<string>();
  const [input, setInput] = useState("");
  const outputRef = useRef<HTMLPreElement>(null);
  useEffect(() => {
    let unlisten: () => void = () => {};
    void bridge.onTerminalOutput((event) => {
      setSessions((current) => current.map((session) => session.id === event.sessionId ? { ...session, output: (session.output + event.data).slice(-250_000) } : session));
    }).then((value) => { unlisten = value; });
    return () => unlisten();
  }, []);
  useEffect(() => outputRef.current?.scrollTo({ top: outputRef.current.scrollHeight }), [sessions]);
  const start = async () => {
    if (!projectId) return;
    const id = await bridge.terminalStart(projectId);
    setSessions((current) => [...current, { id, title: `shell ${current.length + 1}`, output: isDesktop ? "" : "Seeko browser preview terminal\n$ " }]);
    setActiveId(id);
  };
  const active = sessions.find((session) => session.id === activeId);
  const send = async () => {
    if (!active || !input) return;
    if (isDesktop) {
      await bridge.terminalWrite(active.id, `${input}\r`);
    } else {
      setSessions((current) => current.map((session) => session.id === active.id ? { ...session, output: `${session.output}${input}\ncommand execution is available in the desktop build\n$ ` } : session));
    }
    setInput("");
  };
  return (
    <div className="tool-content terminal-tool">
      <div className="terminal-tabs">
        {sessions.map((session) => <button key={session.id} className={session.id === activeId ? "active" : ""} onClick={() => setActiveId(session.id)}><TerminalSquare size={12} />{session.title}</button>)}
        <IconButton label="New terminal" onClick={() => void start()}><Plus size={13} /></IconButton>
      </div>
      {active ? (
        <>
          <pre className="terminal-output" ref={outputRef}>{active.output}</pre>
          <form className="terminal-input" onSubmit={(event) => { event.preventDefault(); void send(); }}><span>›</span><input value={input} onChange={(event) => setInput(event.target.value)} autoComplete="off" spellCheck={false} /></form>
          <div className="terminal-footer">
            <button onClick={() => setSessions((current) => current.map((session) => session.id === active.id ? { ...session, output: "" } : session))}><Trash2 size={12} /> Clear</button>
            <button onClick={() => void bridge.terminalTerminate(active.id).then(() => { setSessions((current) => current.filter((session) => session.id !== active.id)); setActiveId(undefined); })}><CircleDot size={12} /> Terminate</button>
          </div>
        </>
      ) : <EmptyState icon={<SquareTerminal size={20} />} title="No terminal session" detail="Start an interactive shell in the selected project. Output stays bounded and local." action={<button className="button primary" onClick={() => void start()}><Play size={13} /> Start terminal</button>} />}
    </div>
  );
}

function McpTool() {
  const [status, setStatus] = useState<Record<string, unknown>>();
  const [error, setError] = useState<string>();
  const refresh = async () => {
    setError(undefined);
    try { setStatus(await bridge.runtimeStatus()); } catch (caught) { setError(String(caught)); }
  };
  return (
    <div className="tool-content mcp-tool">
      <div className="tool-header"><div><strong>MCP</strong><small>Runtime tool servers</small></div><IconButton label="Refresh MCP status" onClick={() => void refresh()}><RefreshCw size={14} /></IconButton></div>
      {error && <div className="inline-error"><AlertTriangle size={13} />{error}</div>}
      <div className="server-card">
        <span className={`server-status ${status ? "healthy" : "idle"}`}><Server size={15} /></span>
        <div><strong>Seeko agent runtime</strong><small>{status ? "Connected · app-server v2" : "Starts when first needed"}</small></div>
        <button onClick={() => void refresh()}>{status ? "Refresh" : "Connect"}</button>
      </div>
      <div className="info-panel"><ShieldCheck size={15} /><p>New MCP servers are never trusted automatically. Configure them in the runtime, then approve individual tools according to the active project policy.</p></div>
    </div>
  );
}

function ProblemsTool() {
  const errors = useWorkspace((state) => state.activities.filter((item) => item.kind === "error"));
  return (
    <div className="tool-content">
      <div className="tool-header"><div><strong>Problems</strong><small>{errors.length ? `${errors.length} active` : "No active diagnostics"}</small></div></div>
      {errors.length ? errors.map((error) => <div className="problem-row" key={error.id}><AlertTriangle size={13} /><div><strong>{error.title}</strong><small>{error.detail}</small></div></div>) : <EmptyState icon={<Check size={20} />} title="No problems reported" detail="Runtime errors and project diagnostics appear here." />}
    </div>
  );
}

function ToolsTool() {
  const { localProviders, profiles, offline } = useWorkspace();
  return (
    <div className="tool-content">
      <div className="tool-header"><div><strong>Tools</strong><small>Models and execution</small></div></div>
      <SectionLabel>Provider profiles</SectionLabel>
      <div className="provider-mini-list">
        {profiles.map((profile) => <div key={profile.id}><span className={profile.enabled ? "available" : ""}><Circle size={8} fill="currentColor" /></span><div><strong>{profile.name}</strong><small>{profile.providerType} · {profile.hasSecret ? "key stored securely" : "no key"}</small></div></div>)}
        {profiles.length === 0 && <div className="quiet-empty">No cloud provider profiles.</div>}
      </div>
      <SectionLabel>Local inference</SectionLabel>
      <div className="provider-mini-list">
        {localProviders.map((provider) => <div key={provider.name}><span className={provider.available ? "available" : ""}><Circle size={8} fill="currentColor" /></span><div><strong>{provider.name}</strong><small>{provider.available ? `${provider.models.length} models · ${provider.baseUrl}` : "Not detected"}</small></div></div>)}
      </div>
      <div className="info-panel"><ShieldCheck size={15} /><p>{offline ? "Offline mode blocks non-loopback model, Git, MCP, telemetry, and update traffic." : "Cloud prompts and selected project context are sent only to the provider you choose."}</p></div>
    </div>
  );
}

export function RightTools() {
  const { activeTool, rightOpen, setActiveTool, setPanels, setSettingsOpen } = useWorkspace();
  return (
    <aside className={`right-tools ${rightOpen ? "open" : "closed"}`} aria-label="Project tools">
      {rightOpen && (
        <div className="right-panel">
          {activeTool === "files" && <FilesTool />}
          {activeTool === "git" && <GitTool />}
          {activeTool === "search" && <SearchTool />}
          {activeTool === "terminal" && <TerminalTool />}
          {activeTool === "mcp" && <McpTool />}
          {activeTool === "problems" && <ProblemsTool />}
          {activeTool === "tools" && <ToolsTool />}
        </div>
      )}
      <nav className="tool-rail" aria-label="Project tool views">
        <IconButton label={rightOpen ? "Close project tools" : "Open project tools"} className="rail-collapse" onClick={() => setPanels("right")}><PanelRightClose size={15} /></IconButton>
        {tools.map((tool) => {
          const Icon = tool.icon;
          return <IconButton key={tool.id} label={tool.label} className={rightOpen && activeTool === tool.id ? "active" : ""} onClick={() => setActiveTool(tool.id)}><Icon size={16} /><span>{tool.label}</span></IconButton>;
        })}
        <div className="rail-spacer" />
        <IconButton label="Settings" onClick={() => setSettingsOpen(true)}><Settings size={16} /><span>Settings</span></IconButton>
      </nav>
    </aside>
  );
}
