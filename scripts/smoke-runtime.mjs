import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const host = execFileSync("rustc", ["-vV"], { encoding: "utf8" })
  .split(/\r?\n/)
  .find((line) => line.startsWith("host:"))
  ?.slice("host:".length)
  .trim();

if (!host) {
  throw new Error("Could not determine the Rust host target.");
}

const executable =
  process.argv[2] ??
  path.join(
    repositoryRoot,
    "apps",
    "desktop",
    "src-tauri",
    "binaries",
    `seeko-agent-${host}${process.platform === "win32" ? ".exe" : ""}`,
  );

if (!existsSync(executable)) {
  throw new Error(`Seeko runtime not found: ${executable}`);
}

const child = spawn(executable, ["app-server", "--stdio"], {
  stdio: ["pipe", "pipe", "pipe"],
  windowsHide: true,
});

let stdout = "";
let stderr = "";
let settled = false;

const finish = (error) => {
  if (settled) {
    return;
  }
  settled = true;
  clearTimeout(timer);
  child.kill();
  if (error) {
    process.stderr.write(`${error.message}\n${stderr}`);
    process.exitCode = 1;
    return;
  }
  process.stdout.write(`Codex app-server handshake passed: ${executable}\n`);
};

const timer = setTimeout(() => {
  finish(new Error(`Timed out waiting for initialize response. Output: ${stdout}`));
}, 30_000);

child.stderr.setEncoding("utf8");
child.stderr.on("data", (chunk) => {
  stderr += chunk;
});

child.stdout.setEncoding("utf8");
child.stdout.on("data", (chunk) => {
  stdout += chunk;
  const lines = stdout.split(/\r?\n/);
  stdout = lines.pop() ?? "";

  for (const line of lines) {
    if (!line.trim()) {
      continue;
    }

    let message;
    try {
      message = JSON.parse(line);
    } catch {
      continue;
    }

    if (message.id !== 1) {
      continue;
    }

    if (message.error) {
      finish(new Error(`Initialize failed: ${JSON.stringify(message.error)}`));
      return;
    }

    if (!message.result) {
      finish(new Error(`Initialize returned no result: ${line}`));
      return;
    }

    child.stdin.write(`${JSON.stringify({ method: "initialized", params: {} })}\n`);
    finish();
    return;
  }
});

child.on("error", (error) => {
  finish(error);
});

child.on("exit", (code, signal) => {
  if (!settled) {
    finish(
      new Error(
        `Runtime exited before initialization (code=${code}, signal=${signal}).`,
      ),
    );
  }
});

child.stdin.write(
  `${JSON.stringify({
    id: 1,
    method: "initialize",
    params: {
      clientInfo: {
        name: "seeko-runtime-smoke",
        title: "Seeko Runtime Smoke",
        version: "0.1.0-alpha.1",
      },
      capabilities: {
        experimentalApi: true,
      },
    },
  })}\n`,
);
