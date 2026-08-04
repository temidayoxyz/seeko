# Releasing

## Preconditions

1. Use a clean checkout of `temidayoxyz/seeko`.
2. Match the version in `Cargo.toml`, `apps/desktop/package.json`, and `tauri.conf.json`.
3. Verify the runtime pin and digests in `vendor/codex/revision.json`.
4. Run `node scripts/validate-release.mjs` and `node scripts/check-identity.mjs`.
5. Run formatting, Clippy, Rust tests, frontend typecheck/lint/tests/build, and platform packaging smoke checks.
6. Review third-party notices, dependency audit, secret scan, SBOM, release notes, and Git diff.

## Workflow

Push an annotated `v*` tag only after the release commit is reviewed. `.github/workflows/release.yml` fetches the pinned runtime, builds every declared native artifact, uploads matrix artifacts, generates SHA-256 checksums, and creates a prerelease for alpha/beta tags.

The release job must fail if a required platform build or artifact collection fails. Do not publish a partial stable release.

## Local Unsigned Build

```powershell
pwsh scripts/fetch-runtime.ps1
cd apps/desktop
npm ci
npm run tauri build
```

Unsigned builds are for local testing only.
