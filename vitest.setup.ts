import { existsSync, readFileSync } from "node:fs";

if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match) continue;
    const key = match[1];
    const raw = match[2] ?? "";
    if (process.env[key]) continue;
    process.env[key] = raw.replace(/^"(.*)"$/, "$1");
  }
}

if (!process.env.AUTH_SECRET) {
  process.env.AUTH_SECRET = "test-secret-should-be-long-enough-32chars";
}
