import { useMemo, useState } from "react";
import {
  Archive,
  ChevronDown,
  GitBranch,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { bridge } from "../lib/bridge";
import { useWorkspace } from "../state/workspace";
import type { Project, ThreadSummary } from "../types";
import { IconButton, SectionLabel } from "./Ui";

const timeAgo = (value: string) => {
  const seconds = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86_400)}d`;
};

export function LeftSidebar() {
  const {
    projects,
    threads,
    selectedProjectId,
    selectedThreadId,
    hydrate,
    addProject,
    removeProject,
    addThread,
    updateThread,
    removeThread,
    setSelectedProject,
    setSelectedThread,
  } = useWorkspace();
  const [projectQuery, setProjectQuery] = useState("");
  const [threadQuery, setThreadQuery] = useState("");
  const [projectMenu, setProjectMenu] = useState<string>();
  const [threadMenu, setThreadMenu] = useState<string>();
  const [busy, setBusy] = useState(false);

  const filteredProjects = useMemo(
    () => projects.filter((project) => `${project.displayName} ${project.rootPath}`.toLowerCase().includes(projectQuery.toLowerCase())),
    [projects, projectQuery],
  );
  const filteredThreads = useMemo(
    () => threads.filter((thread) => thread.title.toLowerCase().includes(threadQuery.toLowerCase())),
    [threads, threadQuery],
  );

  const selectProject = async (project: Project) => {
    setSelectedProject(project.id);
    const snapshot = await bridge.loadSnapshot(project.id);
    hydrate(snapshot.projects, snapshot.threads, snapshot.messages);
  };

  const selectThread = async (thread: ThreadSummary) => {
    setSelectedThread(thread.id);
    const snapshot = await bridge.loadSnapshot(selectedProjectId, thread.id);
    hydrate(snapshot.projects, snapshot.threads, snapshot.messages);
  };

  const openProject = async () => {
    setBusy(true);
    try {
      const path = await bridge.chooseProject();
      if (!path) return;
      const project = await bridge.addProject(path);
      addProject(project);
      await selectProject(project);
    } finally {
      setBusy(false);
    }
  };

  const newThread = async () => {
    if (!selectedProjectId) return;
    const thread = await bridge.createThread({
      projectId: selectedProjectId,
      title: "New thread",
      provider: "openai",
      model: "gpt-5.4",
    });
    addThread(thread);
  };

  const rename = async (thread: ThreadSummary) => {
    const title = window.prompt("Rename thread", thread.title)?.trim();
    if (!title || title === thread.title) return;
    await bridge.renameThread(thread.id, title);
    updateThread(thread.id, { title });
  };

  const archive = async (thread: ThreadSummary) => {
    await bridge.archiveThread(thread.id);
    removeThread(thread.id);
  };

  return (
    <aside className="left-sidebar" aria-label="Projects and threads">
      <div className="sidebar-brand">
        <img src="/seeko-icon.png" alt="" />
        <span>Seeko</span>
        <span className="version-badge">alpha</span>
      </div>

      <section className="sidebar-section projects-section">
        <SectionLabel
          action={
            <IconButton label="Open project folder" onClick={openProject} disabled={busy}>
              <Plus size={14} />
            </IconButton>
          }
        >
          Projects
        </SectionLabel>
        <button className="new-project-button" onClick={openProject} disabled={busy}>
          <Plus size={14} />
          <span>{busy ? "Opening…" : "New project"}</span>
        </button>
        <label className="sidebar-search">
          <Search size={13} />
          <input value={projectQuery} onChange={(event) => setProjectQuery(event.target.value)} placeholder="Search projects…" aria-label="Search projects" />
        </label>
        <div className="project-list">
          {filteredProjects.map((project) => (
            <div key={project.id} className="menu-anchor">
              <button className={`project-row ${selectedProjectId === project.id ? "active" : ""}`} onClick={() => void selectProject(project)}>
                <span className="project-glyph">{project.displayName.slice(0, 1).toUpperCase()}</span>
                <span className="project-copy">
                  <strong>{project.displayName}</strong>
                  <small>{project.rootPath}</small>
                </span>
                {project.isGit && <GitBranch size={12} className="muted-icon" />}
              </button>
              <IconButton className="row-menu-button" label={`Project actions for ${project.displayName}`} onClick={() => setProjectMenu(projectMenu === project.id ? undefined : project.id)}>
                <MoreHorizontal size={14} />
              </IconButton>
              {projectMenu === project.id && (
                <div className="context-menu">
                  <button
                    onClick={() => {
                      void bridge.pinProject(project.id, !project.pinned);
                      useWorkspace.setState((state) => ({ projects: state.projects.map((item) => (item.id === project.id ? { ...item, pinned: !item.pinned } : item)) }));
                      setProjectMenu(undefined);
                    }}
                  >
                    {project.pinned ? <PinOff size={13} /> : <Pin size={13} />}
                    {project.pinned ? "Unpin" : "Pin project"}
                  </button>
                  <button
                    className="danger"
                    onClick={() => {
                      if (window.confirm(`Remove ${project.displayName} from Seeko? Files on disk will not be deleted.`)) {
                        void bridge.removeProject(project.id);
                        removeProject(project.id);
                      }
                      setProjectMenu(undefined);
                    }}
                  >
                    <Trash2 size={13} /> Remove from Seeko
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="sidebar-divider" />

      <section className="sidebar-section threads-section">
        <SectionLabel
          action={
            <button className="small-text-button" onClick={() => void newThread()} disabled={!selectedProjectId}>
              <Plus size={12} /> New thread
            </button>
          }
        >
          Threads
        </SectionLabel>
        {threads.length > 5 && (
          <label className="sidebar-search compact-search">
            <Search size={13} />
            <input value={threadQuery} onChange={(event) => setThreadQuery(event.target.value)} placeholder="Search threads…" aria-label="Search threads" />
          </label>
        )}
        <div className="thread-list">
          {filteredThreads.map((thread) => (
            <div key={thread.id} className="menu-anchor">
              <button className={`thread-row ${selectedThreadId === thread.id ? "active" : ""}`} onClick={() => void selectThread(thread)} onDoubleClick={() => void rename(thread)}>
                <span className="thread-lineage">{thread.parentThreadId ? "↳" : ""}</span>
                <span className="thread-title">{thread.title}</span>
                <time>{timeAgo(thread.updatedAt)}</time>
              </button>
              <IconButton className="row-menu-button" label={`Thread actions for ${thread.title}`} onClick={() => setThreadMenu(threadMenu === thread.id ? undefined : thread.id)}>
                <MoreHorizontal size={14} />
              </IconButton>
              {threadMenu === thread.id && (
                <div className="context-menu thread-menu">
                  <button onClick={() => void rename(thread)}><Pencil size={13} /> Rename</button>
                  <button onClick={() => void archive(thread)}><Archive size={13} /> Archive</button>
                </div>
              )}
            </div>
          ))}
          {selectedProjectId && filteredThreads.length === 0 && <button className="quiet-empty-row" onClick={() => void newThread()}>Start the first thread</button>}
        </div>
      </section>

      <button className="sidebar-collapse-hint" aria-hidden="true">
        <ChevronDown size={12} /> Recent
      </button>
    </aside>
  );
}

