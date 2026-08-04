import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open } from "@tauri-apps/plugin-dialog";
import { previewFiles, previewGit, previewSnapshot } from "./sample";
import type {
  AgentEvent,
  AppSnapshot,
  FileContent,
  FileEntry,
  GitSnapshot,
  LocalProvider,
  Message,
  MessagePart,
  PermissionMode,
  Project,
  ProviderProfile,
  SearchHit,
  ThreadSummary,
} from "../types";

export const isDesktop = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const browserProfiles: ProviderProfile[] = [
  {
    id: "preview-provider",
    name: "OpenAI — personal",
    providerType: "openai",
    enabled: true,
    isDefault: true,
    hasSecret: true,
  },
];

export const bridge = {
  async loadSnapshot(projectId?: string, threadId?: string): Promise<AppSnapshot> {
    if (!isDesktop) return previewSnapshot;
    return invoke("load_snapshot", { selectedProject: projectId, selectedThread: threadId });
  },

  async chooseProject(): Promise<string | null> {
    if (!isDesktop) return "~/Dev/preview-project";
    const selection = await open({ directory: true, multiple: false, title: "Open project folder" });
    return typeof selection === "string" ? selection : null;
  },

  async addProject(path: string): Promise<Project> {
    if (!isDesktop) {
      return { ...previewSnapshot.projects[0]!, id: crypto.randomUUID(), rootPath: path };
    }
    return invoke("add_project", { path });
  },

  removeProject(projectId: string): Promise<void> {
    return isDesktop ? invoke("remove_project", { projectId }) : Promise.resolve();
  },

  pinProject(projectId: string, pinned: boolean): Promise<void> {
    return isDesktop ? invoke("set_project_pinned", { projectId, pinned }) : Promise.resolve();
  },

  async createThread(input: {
    projectId: string;
    title: string;
    provider?: string;
    model?: string;
    parentThreadId?: string;
  }): Promise<ThreadSummary> {
    if (!isDesktop) {
      return {
        id: crypto.randomUUID(),
        projectId: input.projectId,
        title: input.title || "New thread",
        selectedProvider: input.provider,
        selectedModel: input.model,
        parentThreadId: input.parentThreadId,
        updatedAt: new Date().toISOString(),
      };
    }
    return invoke("create_thread", { input });
  },

  renameThread(threadId: string, title: string): Promise<void> {
    return isDesktop ? invoke("rename_thread", { threadId, title }) : Promise.resolve();
  },

  archiveThread(threadId: string): Promise<void> {
    return isDesktop ? invoke("archive_thread", { threadId }) : Promise.resolve();
  },

  async saveMessage(threadId: string, role: string, parts: MessagePart[]): Promise<Message> {
    if (!isDesktop) {
      return { id: crypto.randomUUID(), threadId, role, parts, createdAt: new Date().toISOString() };
    }
    return invoke("save_message", { threadId, role, parts });
  },

  async listFiles(projectId: string): Promise<FileEntry[]> {
    return isDesktop ? invoke("list_files", { projectId }) : previewFiles;
  },

  async readFile(projectId: string, path: string, sensitiveApproved = false): Promise<FileContent> {
    if (!isDesktop) {
      return {
        path,
        truncated: false,
        content: `// ${path}\n\npub fn validate_session(token: &str) -> Result<Session, AuthError> {\n    let claims = decode_token(token)?;\n    Session::from_claims(claims)\n}\n`,
      };
    }
    return invoke("read_file", { projectId, path, sensitiveApproved });
  },

  async searchProject(projectId: string, query: string, regex: boolean, caseSensitive: boolean): Promise<SearchHit[]> {
    if (!isDesktop) {
      return previewFiles
        .filter((file) => file.name.toLowerCase().includes(query.toLowerCase()))
        .map((file) => ({ path: file.path, line: 1, preview: `Match in ${file.name}` }));
    }
    return invoke("search_project", { projectId, query, regex, caseSensitive });
  },

  async gitSnapshot(projectId: string): Promise<GitSnapshot> {
    return isDesktop ? invoke("git_snapshot", { projectId }) : previewGit;
  },

  async gitDiff(projectId: string, path?: string, staged = false): Promise<string> {
    if (!isDesktop) {
      return `diff --git a/${path ?? "src/auth/mod.rs"} b/${path ?? "src/auth/mod.rs"}\n@@ -18,7 +18,10 @@\n-pub fn validate(token: &str) -> bool {\n+pub fn validate(token: &str) -> Result<Claims, AuthError> {\n+    let claims = decode(token)?;\n+    ensure_not_expired(&claims)?;\n+    Ok(claims)\n }`;
    }
    return invoke("git_diff", { projectId, path, staged });
  },

  gitStage(projectId: string, paths: string[]): Promise<void> {
    return isDesktop ? invoke("git_stage", { projectId, paths }) : Promise.resolve();
  },

  gitUnstage(projectId: string, paths: string[]): Promise<void> {
    return isDesktop ? invoke("git_unstage", { projectId, paths }) : Promise.resolve();
  },

  gitRestore(projectId: string, paths: string[]): Promise<void> {
    return isDesktop ? invoke("git_restore", { projectId, paths }) : Promise.resolve();
  },

  async gitCommit(projectId: string, message: string): Promise<string> {
    return isDesktop ? invoke("git_commit", { projectId, message }) : "preview-commit";
  },

  gitPush(projectId: string): Promise<void> {
    return isDesktop ? invoke("git_push", { projectId }) : Promise.resolve();
  },

  async detectProviders(): Promise<LocalProvider[]> {
    if (!isDesktop) {
      return [
        { providerType: "ollama", name: "Ollama", baseUrl: "http://127.0.0.1:11434", available: true, models: ["qwen3-coder:30b"] },
        { providerType: "openai-compatible", name: "LM Studio", baseUrl: "http://127.0.0.1:1234/v1", available: false, models: [] },
      ];
    }
    return invoke("detect_local_providers");
  },

  async profiles(): Promise<ProviderProfile[]> {
    return isDesktop ? invoke("list_provider_profiles") : browserProfiles;
  },

  async saveProfile(input: { name: string; providerType: string; baseUrl?: string; apiKey?: string }): Promise<ProviderProfile> {
    if (!isDesktop) {
      const profile = { id: crypto.randomUUID(), enabled: true, isDefault: false, hasSecret: Boolean(input.apiKey), ...input };
      browserProfiles.push(profile);
      return profile;
    }
    return invoke("save_provider_profile", { input });
  },

  runtimeStatus(): Promise<Record<string, unknown>> {
    return isDesktop ? invoke("runtime_status") : Promise.resolve({ protocolVersion: "browser-preview", approvals: true });
  },

  async createOrResumeRuntimeThread(input: {
    threadId: string;
    projectId: string;
    runtimeThreadId?: string;
    model?: string;
    provider?: string;
    permissionMode: PermissionMode;
  }): Promise<{ id: string; model?: string; provider?: string }> {
    if (!isDesktop) return { id: input.runtimeThreadId ?? `preview-${crypto.randomUUID()}`, model: input.model, provider: input.provider };
    return invoke("runtime_create_or_resume_thread", { input });
  },

  runtimeSendTurn(input: {
    threadId: string;
    runtimeThreadId: string;
    projectId: string;
    text: string;
    model?: string;
    permissionMode: PermissionMode;
  }): Promise<void> {
    return isDesktop ? invoke("runtime_send_turn", { input }) : Promise.resolve();
  },

  runtimeApprove(requestId: number, decision: "accept" | "acceptForSession" | "decline" | "cancel"): Promise<void> {
    const wireDecision = {
      accept: "accept",
      acceptForSession: "acceptForSession",
      decline: "decline",
      cancel: "cancel",
    }[decision];
    return isDesktop ? invoke("runtime_approve", { requestId, decision: wireDecision }) : Promise.resolve();
  },

  runtimeInterrupt(runtimeThreadId: string): Promise<void> {
    return isDesktop ? invoke("runtime_interrupt", { runtimeThreadId }) : Promise.resolve();
  },

  terminalStart(projectId: string): Promise<string> {
    return isDesktop ? invoke("terminal_start", { projectId }) : Promise.resolve("preview-terminal");
  },

  terminalWrite(sessionId: string, data: string): Promise<void> {
    return isDesktop ? invoke("terminal_write", { sessionId, data }) : Promise.resolve();
  },

  terminalTerminate(sessionId: string): Promise<void> {
    return isDesktop ? invoke("terminal_terminate", { sessionId }) : Promise.resolve();
  },

  async onAgentEvent(handler: (event: AgentEvent) => void): Promise<UnlistenFn> {
    if (!isDesktop) return () => undefined;
    return listen<AgentEvent>("seeko://agent-event", (event) => handler(event.payload));
  },

  async onTerminalOutput(handler: (event: { sessionId: string; data: string }) => void): Promise<UnlistenFn> {
    if (!isDesktop) return () => undefined;
    return listen("seeko://terminal-output", (event) => handler(event.payload as { sessionId: string; data: string }));
  },
};
