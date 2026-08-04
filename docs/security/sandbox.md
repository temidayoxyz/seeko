# Sandbox and Permissions

Seeko exposes three user-facing modes:

- **Review:** read-only defaults, command and patch approval, network off, secrets protected.
- **Workspace:** writes constrained to approved project roots, risky commands approved, network configurable, Git push approved.
- **Autonomous:** routine project-local actions may proceed; external paths, secrets, destructive work, privilege elevation, publication, and deployment remain blocked or approved.

The runtime receives an explicit app-server sandbox policy. Seeko additionally validates filesystem roots before native file operations and wraps Git as argument arrays. The interactive terminal is a direct user surface and does not imply agent permission.

Platform enforcement follows the pinned runtime capabilities: Seatbelt on macOS, Landlock/Bubblewrap on supported Linux paths, and the supported restricted execution path on Windows. Seeko does not claim stronger enforcement than the runtime reports.

Optional Docker/Podman isolation is planned: non-root, no Docker socket, no host-home mount, controlled worktree, network off, resource limits, environment allowlist, no inherited cloud credentials, and cleanup lifecycle.
