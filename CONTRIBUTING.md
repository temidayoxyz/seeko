# Contributing

## Principles

- Preserve the no-account, local-first product contract.
- Keep UI and application core independent from runtime-specific protocol types.
- Fail closed for paths, permissions, secrets, and external actions.
- Implement real behavior or label it unavailable; do not add fake success states.
- Keep changes focused and add tests beside existing test suites.

## Setup

Install Rust `1.97.0`, Node.js 22+, platform Tauri dependencies, and PowerShell 7. Run `npm ci` in `apps/desktop`, then `pwsh scripts/fetch-runtime.ps1`.

## Required Checks

Run the validation commands in `README.md` before opening a pull request. Changes to migrations must preserve upgrade safety. Changes to runtime event handling require normalization tests. User-facing changes must pass `node scripts/check-identity.mjs`.

## Security

Do not place API keys, project data, test credentials, signing material, or downloaded runtime binaries in Git. Report vulnerabilities using `SECURITY.md`.

## Commits

Use concise imperative commit subjects. Keep generated bundles, local databases, coverage, and runtime binaries untracked.
