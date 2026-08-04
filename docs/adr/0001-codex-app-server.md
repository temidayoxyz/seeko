# ADR 0001: Codex App-Server Runtime

**Status:** Accepted

## Decision

Use a pinned OpenAI Codex app-server executable behind the `AgentRuntime` trait and package it privately as `seeko-agent`.

## Rationale

App-server provides mature thread, turn, tool, approval, MCP, and sandbox semantics. A typed adapter prevents protocol ownership from leaking into Seeko product code.

## Consequences

Release assets require upstream licence notice, exact revision/digest pinning, compatibility tests, and continued protocol adaptation. Seeko identity must be injected on every thread lifecycle path.
