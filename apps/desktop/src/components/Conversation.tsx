import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  Bot,
  Check,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Code2,
  FileCode2,
  FolderOpen,
  GitCompareArrows,
  Image,
  ListChecks,
  Paperclip,
  ShieldCheck,
  Square,
  TerminalSquare,
  Wrench,
  X,
} from "lucide-react";
import { bridge, isDesktop } from "../lib/bridge";
import { useWorkspace } from "../state/workspace";
import type { ActivityItem, ApprovalRequest, Message, MessagePart, PermissionMode } from "../types";
import { IconButton } from "./Ui";

const textFromPart = (part: MessagePart) => String(part.content.text ?? "");
const Markdown = lazy(() => import("./Markdown").then((module) => ({ default: module.Markdown })));

function ActivityCard({ item }: { item: ActivityItem }) {
  const Icon = item.kind === "plan" ? ListChecks : item.kind === "command" ? TerminalSquare : item.kind === "diff" ? GitCompareArrows : item.kind === "file" ? FileCode2 : item.kind === "error" ? CircleAlert : Wrench;
  return (
    <details className={`activity-card ${item.status ?? ""}`} open={item.kind === "error"}>
      <summary>
        <span className="activity-icon">{item.status === "complete" ? <CircleCheck size={14} /> : <Icon size={14} />}</span>
        <span className="activity-title">{item.title}</span>
        {item.detail && <span className="activity-detail">{item.detail.split("\n")[0]}</span>}
        <ChevronDown size={13} className="disclosure" />
      </summary>
      {item.detail && <pre>{item.detail}</pre>}
    </details>
  );
}

function ApprovalCard({ approval }: { approval: ApprovalRequest }) {
  const resolveApproval = useWorkspace((state) => state.resolveApproval);
  const isFile = approval.method.includes("fileChange");
  const action = String(approval.command ?? approval.itemId ?? (isFile ? "Apply proposed file changes" : "Run requested action"));
  const decide = async (decision: "accept" | "acceptForSession" | "decline") => {
    await bridge.runtimeApprove(approval.requestId, decision);
    resolveApproval(approval.requestId);
  };
  return (
    <div className="approval-card">
      <div className="approval-heading">
        <span><ShieldCheck size={15} /></span>
        <div>
          <strong>Approval required</strong>
          <p>{approval.reason || "This action changes your project or executes a command."}</p>
        </div>
      </div>
      <dl>
        <div><dt>Action</dt><dd><code>{action}</code></dd></div>
        {approval.cwd && <div><dt>Working directory</dt><dd>{approval.cwd}</dd></div>}
        <div><dt>Risk</dt><dd>{isFile ? "Writes project files" : "Executes a project command"}</dd></div>
        <div><dt>Network</dt><dd>{String(approval.additionalPermissions ?? "Not requested")}</dd></div>
      </dl>
      <div className="approval-actions">
        <button className="button subtle" onClick={() => void decide("decline")}>Deny</button>
        <button className="button secondary" onClick={() => void decide("acceptForSession")}>Allow for thread</button>
        <button className="button primary" onClick={() => void decide("accept")}><Check size={13} /> Allow once</button>
      </div>
    </div>
  );
}

function MessageView({ message }: { message: Message }) {
  if (message.role === "user") {
    return (
      <article className="user-message">
        <div className="message-avatar">Y</div>
        <div className="message-content">
          {message.parts.filter((part) => part.partType === "text").map((part, index) => <p key={index}>{textFromPart(part)}</p>)}
        </div>
      </article>
    );
  }
  return (
    <article className="assistant-message">
      <div className="assistant-identity">
        <span className="seeko-mark">S</span>
        <strong>Seeko</strong>
        <time>{new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
      </div>
      <div className="assistant-content">
        {message.parts.map((part, index) => {
          if (part.partType === "text") {
            const text = textFromPart(part);
            return <Suspense key={index} fallback={<p>{text}</p>}><Markdown>{text}</Markdown></Suspense>;
          }
          if (part.partType === "activity") {
            const kind = String(part.content.kind ?? "tool") as ActivityItem["kind"];
            return <ActivityCard key={index} item={{ id: `${message.id}-${index}`, kind, title: String(part.content.title ?? "Activity"), detail: String(part.content.detail ?? ""), status: "complete" }} />;
          }
          return null;
        })}
      </div>
    </article>
  );
}

const permissionCopy: Record<PermissionMode, string> = {
  review: "Read-only. Commands and patches require approval.",
  workspace: "Writes stay inside the project. Risky actions require approval.",
  autonomous: "Routine project work proceeds. External and destructive actions still require approval.",
};

export function Conversation() {
  const state = useWorkspace();
  const selectedProject = state.projects.find((project) => project.id === state.selectedProjectId);
  const selectedThread = state.threads.find((thread) => thread.id === state.selectedThreadId);
  const draftKey = selectedThread?.id ?? "new";
  const draft = state.drafts[draftKey] ?? "";
  const [sendError, setSendError] = useState<string>();
  const [editingTitle, setEditingTitle] = useState(false);
  const [title, setTitle] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const wasStreaming = useRef(false);

  useEffect(() => {
    const focusComposer = () => textareaRef.current?.focus();
    window.addEventListener("seeko:focus-composer", focusComposer);
    return () => window.removeEventListener("seeko:focus-composer", focusComposer);
  }, []);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: state.streaming ? "auto" : "smooth" });
  }, [state.messages, state.streamText, state.activities, state.approvals, state.streaming]);
  useEffect(() => {
    if (wasStreaming.current && !state.streaming && state.streamText.trim() && selectedThread?.id) {
      const part: MessagePart = { partType: "text", content: { text: state.streamText } };
      void bridge.saveMessage(selectedThread.id, "assistant", [part]).then((message) => {
        const workspace = useWorkspace.getState();
        workspace.addMessage(message);
        workspace.clearTurn();
      });
    }
    wasStreaming.current = state.streaming;
  }, [state.streaming, state.streamText, selectedThread?.id]);

  const models = useMemo(() => {
    const detected = state.localProviders.flatMap((provider) => provider.models.map((model) => ({ id: model, label: model, provider: provider.name })));
    return [
      { id: "gpt-5.4", label: "gpt-5.4", provider: "OpenAI" },
      { id: "gpt-5.4-mini", label: "gpt-5.4-mini", provider: "OpenAI" },
      ...detected,
    ];
  }, [state.localProviders]);

  const submit = async () => {
    const text = draft.trim();
    if (!text || !selectedProject || !selectedThread || state.streaming) return;
    setSendError(undefined);
    state.setDraft(draftKey, "");
    const optimistic: Message = {
      id: crypto.randomUUID(),
      threadId: selectedThread.id,
      role: "user",
      createdAt: new Date().toISOString(),
      parts: [{ partType: "text", content: { text } }],
    };
    state.addMessage(optimistic);
    try {
      state.setRuntime("connecting");
      const runtimeThread = await bridge.createOrResumeRuntimeThread({
        threadId: selectedThread.id,
        projectId: selectedProject.id,
        runtimeThreadId: selectedThread.runtimeThreadId,
        model: selectedThread.selectedModel,
        provider: selectedThread.selectedProvider,
        permissionMode: state.permissionMode,
      });
      state.updateThread(selectedThread.id, { runtimeThreadId: runtimeThread.id });
      state.setRuntime("ready");
      state.processAgentEvent({ type: "turnStarted", payload: {} });
      await bridge.runtimeSendTurn({
        threadId: selectedThread.id,
        runtimeThreadId: runtimeThread.id,
        projectId: selectedProject.id,
        text,
        model: selectedThread.selectedModel,
        permissionMode: state.permissionMode,
      });
      if (!isDesktop) {
        const response = "I’ve reviewed the request in browser preview mode. In the desktop build, Seeko streams this turn from your configured model and records every tool action locally.";
        for (const chunk of response.match(/.{1,12}/g) ?? []) {
          await new Promise((resolve) => window.setTimeout(resolve, 24));
          state.processAgentEvent({ type: "textDelta", payload: { delta: chunk } });
        }
        state.processAgentEvent({ type: "turnCompleted", payload: {} });
      }
    } catch (error) {
      state.setRuntime("error", String(error));
      state.processAgentEvent({ type: "failed", payload: { message: String(error) } });
      setSendError(String(error));
    }
  };

  const stop = async () => {
    if (selectedThread?.runtimeThreadId) await bridge.runtimeInterrupt(selectedThread.runtimeThreadId);
  };

  const saveTitle = async () => {
    setEditingTitle(false);
    if (!selectedThread || !title.trim() || title.trim() === selectedThread.title) return;
    await bridge.renameThread(selectedThread.id, title.trim());
    state.updateThread(selectedThread.id, { title: title.trim() });
  };

  if (!selectedProject) {
    return (
      <main className="conversation empty-conversation">
        <img className="empty-logo" src="/seeko-icon.png" alt="Seeko" />
        <h1>Your projects. Your models. Your keys.</h1>
        <p>Open a local folder to start. Seeko does not require an account and does not upload your project to a Seeko service.</p>
        <button className="button primary" onClick={() => void bridge.chooseProject().then(async (path) => {
          if (!path) return;
          const project = await bridge.addProject(path);
          state.addProject(project);
          const snapshot = await bridge.loadSnapshot(project.id);
          state.hydrate(snapshot.projects, snapshot.threads, snapshot.messages);
        })}><FolderOpen size={15} /> Open project</button>
      </main>
    );
  }

  return (
    <main className="conversation">
      <header className="conversation-header">
        <div className="thread-heading">
          {editingTitle ? (
            <input className="title-input" value={title} onChange={(event) => setTitle(event.target.value)} onBlur={() => void saveTitle()} onKeyDown={(event) => event.key === "Enter" && void saveTitle()} autoFocus />
          ) : (
            <button className="editable-title" onClick={() => {
              setTitle(selectedThread?.title ?? "");
              setEditingTitle(true);
            }}>{selectedThread?.title ?? "New thread"}</button>
          )}
          <span className="project-breadcrumb">{selectedProject.displayName}</span>
        </div>
        <div className="thread-controls">
          <label className="compact-select model-select">
            <Bot size={13} />
            <select
              value={selectedThread?.selectedModel ?? models[0]?.id}
              onChange={(event) => selectedThread && state.updateThread(selectedThread.id, { selectedModel: event.target.value })}
              aria-label="Active model"
            >
              {models.map((model) => <option key={`${model.provider}-${model.id}`} value={model.id}>{model.label} · {model.provider}</option>)}
            </select>
            <ChevronDown size={12} />
          </label>
          <label className="compact-select" title={permissionCopy[state.permissionMode]}>
            <ShieldCheck size={13} />
            <select value={state.permissionMode} onChange={(event) => state.setPermissionMode(event.target.value as PermissionMode)} aria-label="Permission mode">
              <option value="review">Review</option>
              <option value="workspace">Workspace</option>
              <option value="autonomous">Autonomous</option>
            </select>
            <ChevronDown size={12} />
          </label>
          <div className="context-meter" title="Estimated thread context usage">
            <span style={{ width: `${Math.min(72, 18 + state.messages.length * 4)}%` }} />
          </div>
        </div>
      </header>

      <div className="conversation-scroll" ref={scrollRef}>
        {!selectedThread ? (
          <div className="thread-zero-state">
            <span className="seeko-mark large">S</span>
            <h2>What are we building?</h2>
            <p>Create a thread to keep the objective, changes, commands, and Git history together.</p>
            <button className="button primary" onClick={async () => {
              const thread = await bridge.createThread({ projectId: selectedProject.id, title: "New thread", model: "gpt-5.4", provider: "openai" });
              state.addThread(thread);
            }}>New thread</button>
          </div>
        ) : state.messages.length === 0 && !state.streaming ? (
          <div className="thread-zero-state prompt-zero-state">
            <span className="seeko-mark large">S</span>
            <h2>Start with a clear outcome</h2>
            <p>Seeko can inspect this project, edit files, run commands, and work with Git under the permission mode you choose.</p>
            <div className="starter-prompts">
              {["Map this project and explain its architecture", "Find the highest-risk bug and fix it", "Run the tests and resolve the first failure"].map((prompt) => (
                <button key={prompt} onClick={() => { state.setDraft(draftKey, prompt); textareaRef.current?.focus(); }}>{prompt}<ArrowUp size={13} /></button>
              ))}
            </div>
          </div>
        ) : (
          <div className="worklog">
            {state.messages.map((message) => <MessageView key={message.id} message={message} />)}
            {(state.streaming || state.streamText) && (
              <article className="assistant-message live-message">
                <div className="assistant-identity"><span className="seeko-mark">S</span><strong>Seeko</strong><span className="live-dot" /> <small>working</small></div>
                <div className="assistant-content">
                  {state.streamText && <Suspense fallback={<p>{state.streamText}</p>}><Markdown>{state.streamText}</Markdown></Suspense>}
                  {state.activities.map((activity) => <ActivityCard key={activity.id} item={activity} />)}
                  {!state.streamText && state.activities.length === 0 && <div className="thinking-line"><span /><span /><span /></div>}
                </div>
              </article>
            )}
            {state.approvals.map((approval) => <ApprovalCard key={approval.requestId} approval={approval} />)}
          </div>
        )}
      </div>

      <footer className="composer-wrap">
        {sendError && <div className="composer-error"><CircleAlert size={13} /> {sendError}<button onClick={() => setSendError(undefined)}><X size={12} /></button></div>}
        {state.offline && <div className="offline-banner"><ShieldCheck size={13} /> Offline mode — only localhost models and local tools are allowed.</div>}
        <div className={`composer ${state.streaming ? "streaming" : ""}`}>
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(event) => state.setDraft(draftKey, event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void submit();
              }
            }}
            placeholder="Ask Seeko anything…"
            rows={1}
            disabled={!selectedThread}
          />
          <div className="composer-toolbar">
            <div>
              <IconButton label="Add file or folder context" onClick={() => state.setActiveTool("files")}><Paperclip size={14} /></IconButton>
              <IconButton label="Image attachments require a verified vision-capable model" disabled><Image size={14} /></IconButton>
              <IconButton label="Open terminal" onClick={() => state.setActiveTool("terminal")}><Code2 size={14} /></IconButton>
            </div>
            <div className="composer-meta">
              <span className="shortcut-hint">Enter to send · Shift+Enter newline</span>
              {state.streaming ? (
                <button className="send-button stop" onClick={() => void stop()} aria-label="Stop turn"><Square size={12} fill="currentColor" /></button>
              ) : (
                <button className="send-button" onClick={() => void submit()} disabled={!draft.trim() || !selectedThread} aria-label="Send message"><ArrowUp size={15} /></button>
              )}
            </div>
          </div>
        </div>
        <div className="composer-status">
          <span><span className={`status-dot ${state.runtimeStatus}`} /> {state.runtimeStatus === "ready" ? "Agent connected" : state.runtimeStatus === "connecting" ? "Connecting agent…" : state.runtimeStatus === "error" ? "Agent unavailable" : "Agent starts on first turn"}</span>
          <span>{permissionCopy[state.permissionMode]}</span>
        </div>
      </footer>
    </main>
  );
}
