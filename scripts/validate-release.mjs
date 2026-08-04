import { access, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const packageJson = JSON.parse(await readFile(join(root, "apps/desktop/package.json"), "utf8"));
const tauriConfig = JSON.parse(await readFile(join(root, "apps/desktop/src-tauri/tauri.conf.json"), "utf8"));
const revision = JSON.parse(await readFile(join(root, "vendor/codex/revision.json"), "utf8"));
const cargo = await readFile(join(root, "Cargo.toml"), "utf8");
const cargoVersion = cargo.match(/^\s*version\s*=\s*"([^"]+)"/m)?.[1];
const versions = new Set([packageJson.version, tauriConfig.version, cargoVersion]);

if (versions.size !== 1 || versions.has(undefined)) {
  throw new Error(`Version mismatch: package=${packageJson.version}, tauri=${tauriConfig.version}, cargo=${cargoVersion}`);
}
if (!/^e363b08c9175ac1cbe5893615dd2cb9ddf95043b$/.test(revision.commit)) {
  throw new Error("Pinned runtime commit is missing or unexpected.");
}
if (Object.keys(revision.assets ?? {}).length < 5) {
  throw new Error("Pinned cross-platform runtime assets are incomplete.");
}

const required = [
  "README.md",
  "CONTRIBUTING.md",
  "SECURITY.md",
  "CHANGELOG.md",
  "LICENSE",
  "THIRD_PARTY_NOTICES.md",
  "RELEASE_NOTES_v0.1.0-alpha.1.md",
  "docs/security/threat-model.md",
  "docs/security/sandbox.md",
  "docs/release/releasing.md",
  "docs/release/signing.md",
];
await Promise.all(required.map((path) => access(join(root, path))));

console.log(`Seeko release metadata is consistent at ${packageJson.version}.`);
