# Runtime

`seeko-agent-api` defines runtime-neutral capabilities, requests, thread handles, approval decisions, and normalized events. `seeko-agent-codex` implements that contract using the app-server v2 JSONL protocol.

## Lifecycle

1. Resolve `SEEKO_AGENT_PATH`, a bundled sibling named `seeko-agent`, or a development `codex` executable.
2. Spawn directly without a shell and pipe stdin/stdout/stderr.
3. Send `initialize`, then `initialized`.
4. Inject Seeko identity through `developerInstructions` on create, resume, and fork.
5. Convert runtime notifications into Seeko events and persist a bounded event record.
6. Resolve approvals by JSON-RPC request ID.
7. Interrupt turns explicitly and terminate the child on shutdown or drop.

The pinned revision and official asset digests live in `vendor/codex/revision.json`. `scripts/fetch-runtime.ps1` verifies the downloaded bytes before Tauri packages them under the private component name.
