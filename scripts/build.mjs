import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

function loadEnvFile(path) {
  if (!existsSync(path)) return;

  for (const line of readFileSync(path, "utf8").split("\n")) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match) continue;
    const key = match[1];
    if (process.env[key]) continue;
    const raw = match[2] ?? "";
    process.env[key] = raw.replace(/^"(.*)"$/, "$1");
  }
}

function run(command, args) {
  const result = spawnSync(command, args, {
    stdio: "inherit",
    env: process.env,
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

loadEnvFile(".env");
loadEnvFile(".env.local");

run("npx", ["prisma", "generate"]);

const databaseUrl = process.env.DATABASE_URL?.trim();
if (databaseUrl) {
  run("npx", ["prisma", "migrate", "deploy"]);
} else {
  console.warn(
    "DATABASE_URL is not set. Skipping prisma migrate deploy so the build can finish. The running app will show a configuration screen until DATABASE_URL is provided.",
  );
}

run("npx", ["next", "build"]);
