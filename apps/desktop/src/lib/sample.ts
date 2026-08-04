import type { AppSnapshot, FileEntry, GitSnapshot, Message } from "../types";

const threadId = "preview-thread";

export const previewMessages: Message[] = [
  {
    id: "preview-user",
    threadId,
    role: "user",
    createdAt: new Date().toISOString(),
    parts: [
      {
        partType: "text",
        content: {
          text: "Help me refactor the authentication module to improve readability, security, and maintainability.",
        },
      },
    ],
  },
  {
    id: "preview-assistant",
    threadId,
    role: "assistant",
    createdAt: new Date().toISOString(),
    parts: [
      {
        partType: "text",
        content: {
          text: "I’ll trace the current authentication flow first, then isolate responsibilities and strengthen the boundaries without changing public behavior.",
        },
      },
      {
        partType: "activity",
        content: { kind: "plan", title: "Implementation plan", detail: "4 of 4 steps complete" },
      },
      {
        partType: "activity",
        content: { kind: "file", title: "Reading files", detail: "4 files inspected" },
      },
      {
        partType: "text",
        content: {
          text: "The module is now separated into parsing, validation, and session concerns. Errors remain explicit, tests cover the boundary cases, and no unrelated files changed.",
        },
      },
      {
        partType: "activity",
        content: { kind: "diff", title: "Refactor complete", detail: "+275  −91 across 5 files" },
      },
    ],
  },
];

export const previewSnapshot: AppSnapshot = {
  projects: [
    {
      id: "preview-project",
      displayName: "nova-app",
      rootPath: "~/Dev/nova-app",
      isGit: true,
      pinned: true,
      trusted: true,
      lastOpenedAt: new Date().toISOString(),
    },
    {
      id: "preview-project-2",
      displayName: "api-server",
      rootPath: "~/Dev/api-server",
      isGit: true,
      pinned: false,
      trusted: true,
      lastOpenedAt: new Date(Date.now() - 86_400_000).toISOString(),
    },
    {
      id: "preview-project-3",
      displayName: "web-portal",
      rootPath: "~/Dev/web-portal",
      isGit: true,
      pinned: false,
      trusted: true,
      lastOpenedAt: new Date(Date.now() - 172_800_000).toISOString(),
    },
  ],
  threads: [
    {
      id: threadId,
      projectId: "preview-project",
      title: "Refactor auth module",
      selectedProvider: "OpenAI",
      selectedModel: "gpt-5.4",
      runtimeThreadId: "preview-runtime-thread",
      updatedAt: new Date().toISOString(),
    },
    {
      id: "preview-thread-2",
      projectId: "preview-project",
      title: "Add file upload endpoint",
      selectedProvider: "OpenAI",
      selectedModel: "gpt-5.4",
      updatedAt: new Date(Date.now() - 86_400_000).toISOString(),
    },
    {
      id: "preview-thread-3",
      projectId: "preview-project",
      title: "Improve error handling",
      selectedProvider: "Ollama",
      selectedModel: "qwen3-coder",
      parentThreadId: threadId,
      updatedAt: new Date(Date.now() - 172_800_000).toISOString(),
    },
  ],
  messages: previewMessages,
};

export const previewFiles: FileEntry[] = [
  { path: ".github", name: ".github", isDirectory: true, depth: 0 },
  { path: "docs", name: "docs", isDirectory: true, depth: 0 },
  { path: "src", name: "src", isDirectory: true, depth: 0 },
  { path: "src/auth", name: "auth", isDirectory: true, depth: 1 },
  { path: "src/auth/mod.rs", name: "mod.rs", isDirectory: false, depth: 2, size: 2880 },
  { path: "src/auth/jwt.rs", name: "jwt.rs", isDirectory: false, depth: 2, size: 4610 },
  { path: "src/auth/session.rs", name: "session.rs", isDirectory: false, depth: 2, size: 3178 },
  { path: "src/handlers", name: "handlers", isDirectory: true, depth: 1 },
  { path: "src/models", name: "models", isDirectory: true, depth: 1 },
  { path: "src/main.rs", name: "main.rs", isDirectory: false, depth: 1, size: 1380 },
  { path: "tests", name: "tests", isDirectory: true, depth: 0 },
  { path: "Cargo.toml", name: "Cargo.toml", isDirectory: false, depth: 0, size: 840 },
  { path: "README.md", name: "README.md", isDirectory: false, depth: 0, size: 2400 },
];

export const previewGit: GitSnapshot = {
  isRepository: true,
  branch: "main",
  remote: "git@github.com:acme/nova-app.git",
  files: [
    { path: "src/auth/mod.rs", indexStatus: " ", worktreeStatus: "M" },
    { path: "src/auth/jwt.rs", indexStatus: "M", worktreeStatus: " " },
    { path: "src/auth/session.rs", indexStatus: " ", worktreeStatus: "M" },
  ],
  recentCommits: [
    { sha: "a7c6d3e", subject: "Refactor auth module", relativeTime: "2m ago" },
    { sha: "d4d90b1", subject: "Add rate limiting", relativeTime: "2h ago" },
    { sha: "28e7a18", subject: "Fix session expiration bug", relativeTime: "1d ago" },
  ],
};

