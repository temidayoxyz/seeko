# Architecture Overview

```mermaid
flowchart LR
  UI["React desktop UI"] --> IPC["Typed Tauri commands"]
  IPC --> Core["seeko-core"]
  IPC --> API["seeko-agent-api"]
  API --> Adapter["seeko-agent-codex"]
  Adapter --> Runtime["seeko-agent stdio process"]
  Runtime --> Provider["Selected model provider"]
  Core --> DB["SQLite"]
  Core --> OS["Credential store / filesystem / Git / PTY"]
```

The frontend contains presentation state and invokes typed commands. Tauri owns process lifetime and event delivery. `seeko-core` owns local persistence and platform services. `seeko-agent-api` prevents protocol types from leaking into product logic. The Codex adapter is replaceable by future native, remote, or test runtimes.

No backend listener is exposed. Runtime IPC uses inherited stdin/stdout JSONL. Heavy services start on demand.
