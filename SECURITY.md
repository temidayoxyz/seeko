# Security Policy

## Supported Versions

Security fixes currently target the latest Seeko alpha on the default branch. No stable version is supported yet.

## Reporting

Do not open a public issue for a suspected vulnerability. Use GitHub private vulnerability reporting for `temidayoxyz/seeko` when available. If private reporting is unavailable, contact the repository owner through the private contact method listed on their GitHub profile.

Include the affected revision, platform, reproduction steps, impact, and whether credentials or source data may have been exposed. Do not include real secrets or private source code.

## Scope

High-priority areas include path traversal, symlink escape, command policy bypass, secret disclosure, approval bypass, unsafe runtime process handling, insecure updates, and Git operations that alter or publish user work without consent.

See `docs/security/threat-model.md` and `docs/security/sandbox.md`.
