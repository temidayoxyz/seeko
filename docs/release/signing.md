# Signing

## Windows

Configure the Tauri signing certificate and password as protected CI secrets. Sign the application and installers, timestamp signatures, then verify with platform tooling before upload.

## macOS

Use a Developer ID Application identity, sign the bundled `seeko-agent` helper before the outer application, enable hardened runtime, notarize the application/DMG, staple the ticket, and verify Gatekeeper assessment. Store App Store Connect credentials only in protected CI secrets.

## Linux

Publish SHA-256 checksums and SBOMs. Distribution-specific repository signing is separate from AppImage/DEB artifact generation.

Never put certificates, private keys, provisioning profiles, tokens, or passwords in Git. If signing credentials are unavailable, produce only clearly labelled unsigned test artifacts and do not claim a signed release.
