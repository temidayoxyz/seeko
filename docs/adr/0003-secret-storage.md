# ADR 0003: Native Secret Storage

**Status:** Accepted

## Decision

Store provider secrets in macOS Keychain, Windows Credential Manager, or Linux Secret Service through the Rust keyring API. Persist only opaque secret references in SQLite.

## Consequences

Unavailable secret services must produce a clear error or session-only path. Secrets must never appear in logs, exports, diagnostic bundles, model context, or MCP arguments by default.
