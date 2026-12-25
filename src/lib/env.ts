export const LOCAL_DEV_AUTH_SECRET =
  "local-dev-only-auth-secret-do-not-use-in-production";

export const MIN_AUTH_SECRET_LENGTH = 32;

export type RuntimeConfigKey = "DATABASE_URL" | "AUTH_SECRET";

function readEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

export function getDatabaseUrl(): string | undefined {
  return readEnv("DATABASE_URL");
}

export function getConfiguredAuthSecret(): string | undefined {
  const secret = readEnv("AUTH_SECRET");
  if (secret) return secret;
  if (process.env.NODE_ENV !== "production") {
    return LOCAL_DEV_AUTH_SECRET;
  }
  return undefined;
}

export function getMissingRuntimeConfig(): RuntimeConfigKey[] {
  const missing: RuntimeConfigKey[] = [];

  if (!getDatabaseUrl()) {
    missing.push("DATABASE_URL");
  }

  if (process.env.NODE_ENV === "production") {
    const secret = readEnv("AUTH_SECRET");
    if (!secret || secret.length < MIN_AUTH_SECRET_LENGTH) {
      missing.push("AUTH_SECRET");
    }
  }

  return missing;
}

export function isRuntimeConfigured(): boolean {
  return getMissingRuntimeConfig().length === 0;
}
