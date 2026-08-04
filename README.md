<p align="center">
  <img src="docs/design-references/seeko-app-icon.png" width="128" alt="Seeko app icon">
</p>

<h1 align="center">Seeko</h1>

<p align="center">
  <strong>A fast, lightweight, local-first AI coding workspace.</strong>
</p>

<p align="center">
  Work with your code, your models, and your tools—without creating a Seeko account or moving your projects into a hosted workspace.
</p>

<p align="center">
  <a href="https://github.com/temidayoxyz/seeko/releases"><img alt="GitHub release" src="https://img.shields.io/github/v/release/temidayoxyz/seeko?include_prereleases&style=flat-square&color=2563eb"></a>
  <a href="https://github.com/temidayoxyz/seeko/actions/workflows/ci.yml"><img alt="CI status" src="https://img.shields.io/github/actions/workflow/status/temidayoxyz/seeko/ci.yml?branch=main&style=flat-square&label=CI"></a>
  <a href="LICENSE"><img alt="Apache 2.0 license" src="https://img.shields.io/badge/license-Apache--2.0-0f766e?style=flat-square"></a>
  <img alt="Windows, macOS, and Linux" src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-475569?style=flat-square">
</p>

<p align="center">
  <a href="https://github.com/temidayoxyz/seeko/releases"><strong>Download</strong></a>
  ·
  <a href="#build-from-source">Build from source</a>
  ·
  <a href="docs/architecture/overview.md">Architecture</a>
  ·
  <a href="SECURITY.md">Security</a>
  ·
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

> [!IMPORTANT]
> Seeko is currently an alpha. Review proposed changes, keep important work under version control, and expect breaking changes before the first stable release.

<p align="center">
  <img src="docs/design-references/approved-platform-matrix.png" alt="Seeko workspace in dark and light modes across macOS, Windows, and Linux">
</p>

## Why Seeko

AI coding tools are most useful when they understand a real project and remain accountable for every action. Seeko combines an agent workspace, project tools, Git, and terminals in a desktop application that keeps control with the developer.

| Principle | What it means |
| --- | --- |
| **Local first** | Project metadata and conversations live in local SQLite. Source files remain ordinary files in ordinary folders. |
| **Accountless** | Seeko has no product login, hosted workspace, licence server, or mandatory cloud backend. |
| **Model agnostic** | Use the bundled runtime architecture with cloud providers, custom endpoints, Ollama, or LM Studio as compatibility allows. |
| **Inspectable** | Tool requests, command output, file activity, diffs, and approvals remain visible in the workspace. |
| **Native workflow** | Work with the system Git executable, OS credential storage, project files, and interactive terminals. |

No Seeko account does not mean every model is free or offline. A selected cloud model may still require its provider credentials and network access.

## What Ships

- **Agent workspace** — persistent projects and threads, streaming responses, structured tool activity, interruption, and approval handling.
- **Project intelligence** — gitignore-aware search, bounded file preview, path containment, sensitive-file protection, and binary safeguards.
- **Git workflow** — status, diffs, staging, restore, commits, recent history, and explicit confirmation before push.
- **Native terminals** — multiple PTY-backed sessions with resize support, bounded output, and explicit termination.
- **Provider foundation** — secure credential references, custom endpoint metadata, and loopback discovery for Ollama and LM Studio.
- **Desktop experience** — Tauri 2, responsive three-zone layout, command palette, keyboard navigation, and polished light and dark themes.
- **Durable local state** — SQLite migrations, WAL mode, foreign keys, transactional writes, structured messages, and bounded runtime logs.

## Download

Download the newest build from [GitHub Releases](https://github.com/temidayoxyz/seeko/releases).

| Platform | Artifact | Status |
| --- | --- | --- |
| Windows x64 | `Seeko_*_x64-setup.exe` | Recommended installer |
| Windows x64 | `Seeko_*_x64_en-US.msi` | MSI package for managed installation |
| macOS Apple Silicon / Intel | `.dmg` | Produced by the native release workflow |
| Linux x64 | `.AppImage` and `.deb` | Produced by the native release workflow |

Alpha builds may be unsigned. Windows SmartScreen, macOS Gatekeeper, or Linux desktop security controls can therefore request confirmation. Release assets include SHA-256 checksums when published.

## Getting Started

1. Install Seeko from the latest release.
2. Open an existing project folder.
3. Review the detected provider options or add a provider profile.
4. Create a thread and select the permission mode appropriate for the task.
5. Inspect the work log and diff before accepting consequential changes.

Seeko stores application data under the platform directory assigned to `dev.seeko.desktop`. Provider secrets use the operating-system credential service and are never intentionally written to the SQLite database.

## Architecture

```mermaid
flowchart LR
    UI["React + TypeScript workspace"] --> Shell["Tauri desktop shell"]
    Shell --> Core["seeko-core"]
    Shell --> API["seeko-agent-api"]
    API --> Adapter["seeko-agent-codex"]
    Adapter --> Runtime["Bundled seeko-agent<br>Codex app-server v0.146.0"]
    Core --> SQLite["SQLite"]
    Core --> Files["Project files"]
    Core --> Git["System Git"]
    Core --> Keys["OS credential store"]
```

The runtime boundary remains intentionally typed and replaceable. `seeko-agent-codex` is the only crate that understands the upstream app-server protocol; the desktop and core layers depend on Seeko-owned types.

Read the [architecture overview](docs/architecture/overview.md), [runtime design](docs/architecture/runtime.md), [threat model](docs/security/threat-model.md), and [architectural decisions](docs/adr/).

## Build From Source

### Prerequisites

- Node.js 22 or newer
- Rust `1.97.0`
- PowerShell 7, or Windows PowerShell on Windows
- The platform dependencies required by [Tauri 2](https://v2.tauri.app/start/prerequisites/)

### Development

```powershell
git clone https://github.com/temidayoxyz/seeko.git
cd seeko

cd apps/desktop
npm ci
cd ../..

powershell -ExecutionPolicy Bypass -File scripts/fetch-runtime.ps1

cd apps/desktop
npm run tauri dev
```

`scripts/fetch-runtime.ps1` downloads the exact upstream runtime pinned in `vendor/codex/revision.json`, verifies its SHA-256 digest, checks its version, and prepares the private sidecar name expected by Tauri.

### Validation

```powershell
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
node scripts/smoke-runtime.mjs
node scripts/check-identity.mjs
node scripts/validate-release.mjs

cd apps/desktop
npm run typecheck
npm run lint
npm test
npm run build
```

## Security and Privacy

- Seeko does not operate a hosted source-code or conversation service.
- Credentials are stored through the native operating-system credential store.
- Native file operations validate project-root containment and block likely secrets by default.
- Git and runtime processes launch directly without shell interpolation.
- External network access depends on the selected model provider, MCP server, Git remote, or update mechanism.

Review [SECURITY.md](SECURITY.md), the [sandbox model](docs/security/sandbox.md), and the [threat model](docs/security/threat-model.md) before using Seeko with sensitive repositories.

## Alpha Scope

The current alpha does not yet include a full manual editor, LSP integration, tree-sitter symbol index, container isolation, automatic context handoff, or complete MCP policy editing. Custom provider credentials and headers are not yet injected into every possible runtime provider path.

See the [release notes](RELEASE_NOTES_v0.1.0-alpha.1.md) and [changelog](CHANGELOG.md) for version-specific details.

## Contributing

Issues and focused pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md), keep changes scoped, and include validation appropriate to the affected Rust or TypeScript surface.

## Licence

Seeko is available under the [Apache License 2.0](LICENSE). The bundled agent runtime is derived from OpenAI Codex under Apache-2.0; attribution and component details are documented in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
