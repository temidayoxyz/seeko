# Domain Model

Projects reference canonical local roots and own settings, threads, Git metadata, MCP enablement, and permission policy. Threads form parent/continuation relationships and reference a runtime thread ID. Messages contain ordered structured parts rather than one opaque transcript.

Agent events capture bounded protocol history. Tool calls and results link commands, files, approvals, and retained output. File changes record before/after hashes and unified diffs. Context snapshots and handoffs support future continuation without rewriting prior messages.

Provider profiles persist non-secret configuration and point to credential-store references. MCP servers and tools are separate from project enablement. Permission decisions retain scope and reason. Git commits/checkpoints can link back to a thread without changing Git semantics.

`migrations/0001_initial.sql` is the schema source of truth.
