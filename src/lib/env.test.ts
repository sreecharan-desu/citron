import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LOCAL_DEV_AUTH_SECRET,
  getConfiguredAuthSecret,
  getMissingRuntimeConfig,
  isRuntimeConfigured,
} from "@/lib/env";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("runtime configuration", () => {
  it("uses a local AUTH_SECRET fallback outside production", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("AUTH_SECRET", "");
    expect(getConfiguredAuthSecret()).toBe(LOCAL_DEV_AUTH_SECRET);
  });

  it("does not invent an AUTH_SECRET in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AUTH_SECRET", "");
    expect(getConfiguredAuthSecret()).toBeUndefined();
  });

  it("reports missing DATABASE_URL and a short production AUTH_SECRET", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("AUTH_SECRET", "too-short");
    expect(getMissingRuntimeConfig()).toEqual(["DATABASE_URL", "AUTH_SECRET"]);
    expect(isRuntimeConfigured()).toBe(false);
  });

  it("accepts a complete production configuration", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://user:pass@localhost:5432/collab_docs",
    );
    vi.stubEnv("AUTH_SECRET", "production-secret-should-be-long-enough");
    expect(getMissingRuntimeConfig()).toEqual([]);
    expect(isRuntimeConfigured()).toBe(true);
  });
});
