export type Theme = "system" | "light" | "dark";
export type PermissionMode = "review" | "workspace" | "autonomous";
export type ToolId = "files" | "git" | "search" | "terminal" | "mcp" | "problems" | "tools";

export interface Project {
  id: string;
  displayName: string;
  rootPath: string;
  isGit: boolean;
  pinned: boolean;
  trusted: boolean;
  lastOpenedAt: string;
}

export interface ThreadSummary {
  id: string;
  projectId: string;
  title: string;
  selectedProvider?: string;
  selectedModel?: string;
  runtimeThreadId?: string;
  parentThreadId?: string;
  updatedAt: string;
}

export interface MessagePart {
  partType: "text" | "code" | "activity" | "error" | string;
  content: Record<string, unknown>;
}

export interface Message {
  id: string;
  threadId: string;
  role: "user" | "assistant" | "system" | string;
  parts: MessagePart[];
  createdAt: string;
}

export interface AppSnapshot {
  projects: Project[];
  threads: ThreadSummary[];
  messages: Message[];
}

export interface FileEntry {
  path: string;
  name: string;
  isDirectory: boolean;
  depth: number;
  size?: number;
}

export interface FileContent {
  path: string;
  content: string;
  truncated: boolean;
}

export interface SearchHit {
  path: string;
  line: number;
  preview: string;
}

export interface GitFileStatus {
  path: string;
  indexStatus: string;
  worktreeStatus: string;
}

export interface GitCommit {
  sha: string;
  subject: string;
  relativeTime: string;
}

export interface GitSnapshot {
  isRepository: boolean;
  branch?: string;
  remote?: string;
  files: GitFileStatus[];
  recentCommits: GitCommit[];
}

export interface LocalProvider {
  providerType: string;
  name: string;
  baseUrl: string;
  available: boolean;
  models: string[];
  error?: string;
}

export interface ProviderProfile {
  id: string;
  name: string;
  providerType: string;
  baseUrl?: string;
  enabled: boolean;
  isDefault: boolean;
  hasSecret: boolean;
}

export interface AgentEvent {
  type: string;
  payload: Record<string, unknown>;
}

export interface ApprovalRequest {
  requestId: number;
  method: string;
  threadId?: string;
  turnId?: string;
  command?: string;
  cwd?: string;
  reason?: string;
  itemId?: string;
  [key: string]: unknown;
}

export interface ActivityItem {
  id: string;
  kind: "plan" | "command" | "file" | "tool" | "diff" | "error" | "status";
  title: string;
  detail?: string;
  status?: "running" | "complete" | "failed";
  payload?: Record<string, unknown>;
}

