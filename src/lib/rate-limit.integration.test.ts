import { describe, expect, it } from "vitest";
import {
  clearAttempts,
  consumeAttempt,
  loginLimits,
} from "@/lib/rate-limit";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("auth rate limiting", () => {
  const suffix = `${Date.now()}`;

  it("lets exactly the limit through when attempts arrive together", async () => {
    const limits = [{ key: `test:burst:${suffix}`, max: 5, windowMs: 60_000 }];
    const results = await Promise.all(
      Array.from({ length: 12 }, () => consumeAttempt(limits)),
    );
    expect(results.filter(Boolean)).toHaveLength(5);
  });

  it("blocks a guessing address without blocking the account owner", async () => {
    const email = `limit-${suffix}@test.local`;
    const attacker = loginLimits(email, "203.0.113.5");
    for (let i = 0; i < 10; i += 1) {
      expect(await consumeAttempt(attacker)).toBe(true);
    }
    expect(await consumeAttempt(attacker)).toBe(false);

    const owner = loginLimits(email, "198.51.100.7");
    expect(await consumeAttempt(owner)).toBe(true);
    await clearAttempts(owner);
    expect(await consumeAttempt(owner)).toBe(true);
  });
});
