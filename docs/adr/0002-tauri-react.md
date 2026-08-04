# ADR 0002: Tauri and React

**Status:** Accepted

## Decision

Use Tauri 2 with a Rust application core and React/strict TypeScript webview.

## Rationale

Tauri provides native packaging and direct Rust services without Electron. React supports the dense stateful workspace while keeping presentation separate from the backend.

## Consequences

All IPC inputs require validation. Native platform dependencies and WebView runtimes remain packaging concerns. Heavy frontend features must stay lazy.
