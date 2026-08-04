import { create } from "zustand";
import type {
  ActivityItem,
  AgentEvent,
  ApprovalRequest,
  LocalProvider,
  Message,
  PermissionMode,
  Project,
  ProviderProfile,
  Theme,
  ThreadSummary,
  ToolId,
} from "../types";

interface WorkspaceState {
  projects: Project[];
  threads: ThreadSummary[];
  messages: Message[];
  selectedProjectId?: string;
  selectedThreadId?: string;
  leftOpen: boolean;
  rightOpen: boolean;
  leftPinned: boolean;
  rightPinned: boolean;
  activeTool: ToolId;
  theme: Theme;
  offline: boolean;
  permissionMode: PermissionMode;
  drafts: Record<string, string>;
  streaming: boolean;
  streamText: string;
  activities: ActivityItem[];
  approvals: ApprovalRequest[];
  runtimeStatus: "idle" | "connecting" | "ready" | "error";
  runtimeMessage?: string;
  localProviders: LocalProvider[];
  profiles: ProviderProfile[];
  settingsOpen: boolean;
  commandPaletteOpen: boolean;
  hydrate: (projects: Project[], threads: ThreadSummary[], messages: Message[]) => void;
  setSelectedProject: (projectId: string) => void;
  setSelectedThread: (threadId: string) => void;
  addProject: (project: Project) => void;
  removeProject: (projectId: string) => void;
  addThread: (thread: ThreadSummary) => void;
  updateThread: (threadId: string, patch: Partial<ThreadSummary>) => void;
  removeThread: (threadId: string) => void;
  addMessage: (message: Message) => void;
  setPanels: (panel: "left" | "right") => void;
  setActiveTool: (tool: ToolId) => void;
  setTheme: (theme: Theme) => void;
  setOffline: (offline: boolean) => void;
  setPermissionMode: (mode: PermissionMode) => void;
  setDraft: (threadId: string, value: string) => void;
  setSettingsOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setProviders: (local: LocalProvider[], profiles: ProviderProfile[]) => void;
  addProfile: (profile: ProviderProfile) => void;
  setRuntime: (status: WorkspaceState["runtimeStatus"], message?: string) => void;
  processAgentEvent: (event: AgentEvent) => void;
  resolveApproval: (requestId: number) => void;
  clearTurn: () => void;
}

const activityId = () => crypto.randomUUID();
const readStorage = (key: string) => {
  try {
    return globalThis.window?.localStorage.getItem(key) ?? null;
  } catch {
    return null;
  }
};
const writeStorage = (key: string, value: string) => {
  try {
    globalThis.window?.localStorage.setItem(key, value);
  } catch {
    return;
  }
};
const startsWide = typeof window !== "undefined" && !window.matchMedia("(max-width: 1099px)").matches;

export const useWorkspace = create<WorkspaceState>((set) => ({
  projects: [],
  threads: [],
  messages: [],
  leftOpen: startsWide,
  rightOpen: startsWide,
  leftPinned: false,
  rightPinned: false,
  activeTool: "files",
  theme: (readStorage("seeko-theme") as Theme) || "system",
  offline: readStorage("seeko-offline") === "true",
  permissionMode: "workspace",
  drafts: {},
  streaming: false,
  streamText: "",
  activities: [],
  approvals: [],
  runtimeStatus: "idle",
  localProviders: [],
  profiles: [],
  settingsOpen: false,
  commandPaletteOpen: false,

  hydrate: (projects, threads, messages) =>
    set((state) => ({
      projects,
      threads,
      messages,
      selectedProjectId: state.selectedProjectId ?? projects[0]?.id,
      selectedThreadId: state.selectedThreadId ?? threads[0]?.id,
    })),
  setSelectedProject: (projectId) => set({ selectedProjectId: projectId, selectedThreadId: undefined }),
  setSelectedThread: (threadId) => set({ selectedThreadId: threadId, streamText: "", activities: [], approvals: [] }),
  addProject: (project) => set((state) => ({ projects: [project, ...state.projects], selectedProjectId: project.id })),
  removeProject: (projectId) =>
    set((state) => {
      const projects = state.projects.filter((project) => project.id !== projectId);
      return { projects, selectedProjectId: projects[0]?.id };
    }),
  addThread: (thread) => set((state) => ({ threads: [thread, ...state.threads], selectedThreadId: thread.id, messages: [] })),
  updateThread: (threadId, patch) =>
    set((state) => ({ threads: state.threads.map((thread) => (thread.id === threadId ? { ...thread, ...patch } : thread)) })),
  removeThread: (threadId) =>
    set((state) => {
      const threads = state.threads.filter((thread) => thread.id !== threadId);
      return { threads, selectedThreadId: threads[0]?.id };
    }),
  addMessage: (message) => set((state) => ({ messages: [...state.messages, message] })),
  setPanels: (panel) =>
    set((state) => {
      if (panel === "left") {
        const opening = !state.leftOpen;
        return { leftOpen: opening, rightOpen: opening && !state.rightPinned ? false : state.rightOpen };
      }
      const opening = !state.rightOpen;
      return { rightOpen: opening, leftOpen: opening && !state.leftPinned ? false : state.leftOpen };
    }),
  setActiveTool: (tool) =>
    set((state) => ({
      activeTool: tool,
      rightOpen: state.rightOpen && state.activeTool === tool ? false : true,
      leftOpen: state.leftPinned ? state.leftOpen : false,
    })),
  setTheme: (theme) => {
    writeStorage("seeko-theme", theme);
    set({ theme });
  },
  setOffline: (offline) => {
    writeStorage("seeko-offline", String(offline));
    set({ offline });
  },
  setPermissionMode: (permissionMode) => set({ permissionMode }),
  setDraft: (threadId, value) => set((state) => ({ drafts: { ...state.drafts, [threadId]: value } })),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setProviders: (localProviders, profiles) => set({ localProviders, profiles }),
  addProfile: (profile) => set((state) => ({ profiles: [...state.profiles, profile] })),
  setRuntime: (runtimeStatus, runtimeMessage) => set({ runtimeStatus, runtimeMessage }),
  processAgentEvent: (event) =>
    set((state) => {
      const payload = event.payload;
      switch (event.type) {
        case "turnStarted":
          return { streaming: true, streamText: "", activities: [], approvals: [] };
        case "textDelta":
          return { streamText: state.streamText + String(payload.delta ?? "") };
        case "planUpdated":
          return {
            activities: [
              ...state.activities.filter((item) => item.kind !== "plan"),
              { id: activityId(), kind: "plan", title: "Plan updated", detail: String(payload.delta ?? payload.text ?? ""), status: "running" },
            ],
          };
        case "commandStarted": {
          const item = (payload.item ?? {}) as Record<string, unknown>;
          return {
            activities: [
              ...state.activities,
              { id: String(item.id ?? activityId()), kind: "command", title: "Running command", detail: String(item.command ?? ""), status: "running", payload },
            ],
          };
        }
        case "commandFinished": {
          const item = (payload.item ?? {}) as Record<string, unknown>;
          const id = String(item.id ?? "");
          return {
            activities: state.activities.map((activity) =>
              activity.id === id ? { ...activity, status: item.status === "completed" ? "complete" : "failed", detail: String(item.aggregatedOutput ?? activity.detail ?? "") } : activity,
            ),
          };
        }
        case "fileRead":
        case "fileChanged": {
          const item = (payload.item ?? {}) as Record<string, unknown>;
          return {
            activities: [
              ...state.activities,
              { id: String(item.id ?? activityId()), kind: "file", title: event.type === "fileRead" ? "Reading file" : "File changed", detail: String(item.path ?? item.changes ?? "Project file"), status: "complete", payload },
            ],
          };
        }
        case "diffUpdated":
          return { activities: [...state.activities, { id: activityId(), kind: "diff", title: "Diff updated", detail: "Review the current turn changes", status: "complete", payload }] };
        case "approvalRequired":
          return { approvals: [...state.approvals, payload as unknown as ApprovalRequest] };
        case "failed":
          return { streaming: false, activities: [...state.activities, { id: activityId(), kind: "error", title: "Turn failed", detail: String(payload.message ?? "The runtime reported an error."), status: "failed" }] };
        case "runtimeStatus":
          return { runtimeStatus: "error", runtimeMessage: String(payload.message ?? "Runtime stopped"), streaming: false };
        case "turnCompleted":
          return { streaming: false, activities: state.activities.map((item) => ({ ...item, status: item.status === "running" ? "complete" : item.status })) };
        default:
          return state;
      }
    }),
  resolveApproval: (requestId) => set((state) => ({ approvals: state.approvals.filter((approval) => approval.requestId !== requestId) })),
  clearTurn: () => set({ streamText: "", activities: [], approvals: [], streaming: false }),
}));
