# ADR 0004: Layered Sandbox

**Status:** Accepted

## Decision

Combine runtime-native platform sandboxing with Seeko root validation, explicit permission modes, structured approvals, and typed native services.

## Consequences

Seeko must report actual platform capability rather than implying perfect isolation. External, destructive, secret, elevation, publish, deploy, release, and force operations stay consequential in every mode.
