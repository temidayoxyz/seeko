# Seeko v0.1.0-alpha.1

The first public engineering preview of Seeko: a fast, lightweight, local-first AI coding workspace for ordinary project folders.

Seeko requires no Seeko account, hosted workspace, subscription, or licence server. Projects remain on disk, conversation metadata stays in local SQLite, and provider secrets use the operating-system credential store.

## Downloads

### Windows x64

- **`Seeko_0.1.0-alpha.1_x64-setup.exe`** — recommended interactive installer.
- **`Seeko_0.1.0-alpha.1_x64_en-US.msi`** — MSI package for managed installation.
- **`SHA256SUMS`** — SHA-256 checksums for published binary assets.

Alpha packages may be unsigned and can trigger Windows SmartScreen. Verify the checksum, inspect the public source, and continue only if you trust the build.

Native macOS and Linux packages are release-workflow targets and appear when their platform builds complete successfully.

## Highlights

- Persistent local projects, threads, messages, and runtime events.
- Streaming agent conversation with structured tool activity and interruption.
- Explicit approval modes backed by current Codex app-server policy values.
- Project file tree, bounded preview, gitignore-aware search, and path-containment checks.
- Sensitive-file protection and binary-file safeguards.
- Git status, diffs, staging, restore, commits, recent history, and confirmed push.
- Multiple PTY-backed terminal sessions with bounded output.
- Native credential storage and provider-profile metadata.
- Ollama and LM Studio loopback discovery.
- Responsive desktop layout with polished light and dark themes.

## Agent Runtime

This release packages a verified `seeko-agent` sidecar derived from OpenAI Codex app-server `0.146.0`. The runtime:

- communicates through the app-server v2 JSONL protocol;
- receives Seeko-owned identity instructions;
- supports thread creation, resume, fork, approvals, interruption, and normalized events;
- passes automated initialize, thread-start, and turn-schema smoke tests;
- is downloaded from the pinned upstream release and verified against its published SHA-256 digest.

## Privacy and Safety

- Seeko does not upload projects or conversations to a Seeko service.
- A selected cloud model, MCP server, Git remote, or update service can still use the network.
- Runtime commands launch directly rather than through shell interpolation.
- Native file operations enforce project-root containment.
- Consequential actions remain visible and require the selected approval policy.

## Known Limitations

- This is an alpha and compatibility can change before the stable release.
- Custom credential and header injection is not complete for every runtime provider.
- MCP configuration and per-tool policy editing remain incomplete.
- A full manual editor, LSP integration, tree-sitter index, container sandbox, and automatic context handoff are not included.
- Cross-platform signing and notarization depend on release credentials.

Back up important work, keep projects under version control, and inspect every diff before accepting changes.

## Documentation

- [README](https://github.com/temidayoxyz/seeko#readme)
- [Security policy](https://github.com/temidayoxyz/seeko/blob/main/SECURITY.md)
- [Architecture](https://github.com/temidayoxyz/seeko/tree/main/docs/architecture)
- [Third-party notices](https://github.com/temidayoxyz/seeko/blob/main/THIRD_PARTY_NOTICES.md)
