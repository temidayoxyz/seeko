import { readFile, readdir } from "node:fs/promises";
import { extname, join, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const roots = [
  join(root, "apps", "desktop", "src"),
  join(root, "apps", "desktop", "index.html"),
  join(root, "apps", "desktop", "src-tauri", "tauri.conf.json"),
  join(root, "migrations"),
];
const extensions = new Set([".html", ".json", ".sql", ".ts", ".tsx"]);
const forbidden = [
  { label: "upstream product identity", pattern: /\bCodex(?: Desktop| CLI| session)?\b/i },
  { label: "Goose identity", pattern: /\bGoose\b/i },
  { label: "Zed identity", pattern: /\bZed\b/i },
];

async function filesAt(path) {
  const entries = await readdir(path, { withFileTypes: true }).catch(() => null);
  if (!entries) return [path];
  const nested = await Promise.all(entries.map((entry) => filesAt(join(path, entry.name))));
  return nested.flat();
}

const failures = [];
for (const start of roots) {
  for (const path of await filesAt(start)) {
    if (!extensions.has(extname(path))) continue;
    const content = await readFile(path, "utf8");
    for (const check of forbidden) {
      if (check.pattern.test(content)) {
        failures.push(`${relative(root, path)}: ${check.label}`);
      }
    }
  }
}

if (failures.length) {
  throw new Error(`Seeko identity scan failed:\n${failures.join("\n")}`);
}

console.log("Seeko identity scan passed.");
