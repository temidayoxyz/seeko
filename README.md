# Seeko

Seeko is a local-first AI coding workspace for desktop. It opens ordinary folders, keeps project and conversation state on the device, and connects a compact native shell to a pinned agent runtime.

> **Alpha:** `v0.1.0-alpha.1` is an engineering preview. It is not a stable release and has not yet been published or signed.

## Product Promise

- No Seeko signup, login, cloud account, or licence server.
- No Seeko-hosted storage for source code, conversations, or credentials.
- Project files remain ordinary files and Git history remains ordinary Git history.
- Credentials use the operating-system credential store rather than SQLite.
- Consequential actions stay visible and require approval.

## Implemented

- Tauri 2 desktop shell with React, strict TypeScript, light/dark themes, responsive three-zone layout, command palette, project/thread navigation, and settings.
- SQLite persistence with migrations, WAL mode, foreign keys, transactional writes, structured message parts, runtime events, provider metadata, Git links, MCP metadata, checkpoints, and bounded logs.
- Typed runtime boundary plus a real stdio JSONL adapter for pinned Codex app-server `0.146.0`.
- Seeko-owned assistant identity injected into new, resumed, and forked runtime threads.
- Project file tree, bounded file preview, gitignore-aware text search, traversal protection, symlink/root validation, binary limits, and sensitive-file blocking.
- Typed Git status, diff, stage, unstage, restore, commit, recent-commit, and explicit push operations.
- Native credential-store integration, provider profile metadata, custom endpoint fields, and loopback detection for Ollama and LM Studio.
- Interactive PTY sessions with bounded output and explicit termination.
- Runtime approvals, streaming work log, interruption, error surfaces, browser preview data, and hard offline-mode state.

## Current Limits

- Provider profile storage exists, but arbitrary profile credentials and custom headers are not yet injected into every runtime provider path.
- Ollama and LM Studio detection is implemented; the broader compatibility matrix remains unverified.
- File preview is read-only. A lazy manual editor, tree-sitter index, LSP, and side-by-side diff editor remain future work.
- MCP status uses runtime connectivity; full server configuration and per-tool policy editing are not complete.
- Context handoff tables exist, but automatic compaction and continuation UI are not complete.
- Cross-platform packaging is defined in CI, but signed/notarized artifacts require release credentials and successful native runners.
- Container isolation is documented but not implemented in this alpha.

## Development

Prerequisites: Node.js 22+, Rust `1.97.0`, platform Tauri dependencies, and PowerShell 7 for the cross-platform runtime fetch script.

```powershell
cd apps/desktop
npm ci
cd ../..
pwsh scripts/fetch-runtime.ps1
cd apps/desktop
npm run tauri dev
```

The fetch script downloads the exact upstream asset pinned in `vendor/codex/revision.json`, validates its SHA-256 digest, and prepares the private `seeko-agent` sidecar name expected by Tauri.

## Validation

```powershell
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cd apps/desktop
npm run typecheck
npm run lint
npm test
npm run build
cd ../..
node scripts/check-identity.mjs
node scripts/validate-release.mjs
```

## Data Locations

Tauri resolves the platform application-data directory for `dev.seeko.desktop`. Seeko stores `seeko.sqlite3` there. Provider secrets are referenced by ID from SQLite and stored by the operating-system credential service.

## Architecture

`apps/desktop` owns presentation and Tauri commands. `seeko-core` owns local data, files, Git, credentials, and provider detection. `seeko-agent-api` defines runtime-neutral types. `seeko-agent-codex` is the only crate that knows the upstream app-server protocol.

See `docs/architecture/overview.md`, `docs/security/threat-model.md`, and `THIRD_PARTY_NOTICES.md`.

## Licence

Seeko is licensed under Apache-2.0. The bundled runtime is a modified distribution of OpenAI Codex under Apache-2.0; see `THIRD_PARTY_NOTICES.md`.
