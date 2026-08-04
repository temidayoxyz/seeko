# Threat Model

## Assets

Source code, project history, credentials, conversations, command output, model context, provider/MCP configuration, permission decisions, and release integrity.

## Trust Boundaries

- Webview to Tauri command boundary.
- Approved project root to the rest of the filesystem.
- Seeko to the child agent runtime.
- Agent runtime to model providers and MCP servers.
- Local repository to Git remotes.
- Build workflow to downloaded runtime and signing services.

## Primary Threats and Controls

- **Path escape:** canonicalize roots and targets, reject parent traversal, fail on root escape, and treat symlinks conservatively.
- **Secret disclosure:** classify likely secret paths, store keys in native services, zeroize temporary values, redact logs, and omit secrets from SQLite/events.
- **Command injection:** pass Git/runtime arguments directly without shell composition; terminal input remains an explicit user-controlled interactive channel.
- **Approval bypass:** model requests are normalized into visible approval records; destructive, external, publish, deploy, release, secret, and elevation operations remain explicit.
- **Runtime compromise:** pin release commit and asset digests, use stdio rather than an unauthenticated listener, bound channels, detect process exit, and kill on drop.
- **Data exfiltration:** default network policy is restricted; offline mode and selected-provider boundaries remain visible. Full enforcement is an alpha audit item.
- **Supply chain:** lock Rust/npm dependencies, verify runtime hashes, run dependency review/audit, produce checksums and SBOMs, and require complete artifact sets.

## Residual Alpha Risks

Runtime/provider policy enforcement, custom headers, MCP configuration, update signing, container isolation, and cross-platform sandbox behavior require further adversarial testing before stable release.
