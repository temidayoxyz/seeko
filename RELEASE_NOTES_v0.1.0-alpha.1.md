# Seeko v0.1.0-alpha.1

Seeko is a local-first AI coding workspace for ordinary project folders. This alpha establishes the native desktop shell, persistent project threads, inspectable tool activity, and a runtime-neutral architecture.

## No-Account Promise

Seeko requires no Seeko account, login, subscription, licence server, or hosted Seeko backend. Local project metadata and conversation records stay in a local SQLite database. Provider keys use native credential storage.

## Included

- Project and thread navigation with local persistence.
- Streaming conversation UI, structured tool activity, approvals, and interruption.
- File tree, bounded preview, text search, sensitive-file policy, and path containment.
- Git status, diff, staging, restore, commit, recent history, and explicit push confirmation.
- Multiple PTY terminal sessions with bounded output.
- Ollama and LM Studio loopback detection.
- Runtime MCP health entry point.
- Light/dark themes and responsive desktop layouts.

## Model Paths

The verified runtime path is the pinned `seeko-agent` component derived from OpenAI Codex app-server `0.146.0`. Ollama and LM Studio discovery is available, but individual local/cloud model compatibility is not yet certified by Seeko. Custom provider records are experimental.

## Planned Artifacts

The release workflow targets Windows x64 MSI and NSIS installers, macOS Apple Silicon and Intel application/DMG bundles, and Linux x86_64 AppImage and DEB packages. An artifact is supported only after the workflow publishes it successfully.

## Privacy

Seeko transmits data only when a selected provider, explicitly invoked MCP service, explicit Git remote operation, or enabled update check requires it. Offline mode communicates the intended hard network boundary; complete runtime-wide enforcement remains under continued audit.

## Known Limitations

- No built-in manual editor, LSP, tree-sitter symbol index, container sandbox, or automatic context-handoff UI.
- Provider credentials are stored securely, but custom credential/header injection is not complete for every runtime provider.
- MCP configuration and per-tool policy editing are incomplete.
- Packaging, code signing, notarization, and updater publication require CI credentials and have not been completed locally.
- This is an alpha; back up important work and review every diff.

## Upgrade Notes

This is the first Seeko schema. Future builds run ordered SQLite migrations. Back up the platform Seeko application-data directory before testing an upgrade.

## Verification

Published releases include `SHA256SUMS` and CycloneDX SBOM artifacts. Verify the installer digest before execution.

## Licences and Security

See `THIRD_PARTY_NOTICES.md`, `LICENSE`, and `SECURITY.md`.
