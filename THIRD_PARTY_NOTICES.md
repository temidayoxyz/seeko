# Third-Party Notices

Seeko uses open-source software. This notice summarizes direct dependencies; transitive dependency licences remain available from each package and are checked during release preparation.

## Bundled Agent Runtime

Seeko distributes a pinned, renamed runtime component as `seeko-agent`.

- Upstream: [OpenAI Codex](https://github.com/openai/codex)
- Version: `0.146.0`
- Tag: `rust-v0.146.0`
- Commit: `e363b08c9175ac1cbe5893615dd2cb9ddf95043b`
- Licence: Apache License 2.0
- Modification notice: Seeko does not modify the upstream executable bytes. Packaging renames the executable, launches only its app-server stdio mode, injects a Seeko-owned instruction layer, and converts its protocol into Seeko-owned domain events.

OpenAI and Codex are trademarks of their respective owner. They do not imply endorsement of Seeko.

## Rust

Direct dependencies include Tauri, Tokio, Serde, Rusqlite/libsqlite3-sys, Reqwest, Tracing, Keyring, Portable PTY, Ignore, ULID, SHA-2, Zeroize, Thiserror, and Async Trait. Their licences are predominantly MIT, Apache-2.0, or dual MIT/Apache-2.0; SQLite is public domain.

## Frontend

Direct dependencies include React, Zustand, React Hook Form, Zod, React Markdown, remark-gfm, Lucide, Vite, TypeScript, ESLint, Vitest, and Tauri JavaScript packages. Their licences are predominantly MIT, ISC, or Apache-2.0.

Release engineering must review `Cargo.lock` and `apps/desktop/package-lock.json` and archive a machine-generated SBOM with each published release.
