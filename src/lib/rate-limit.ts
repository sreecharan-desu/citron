import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";

export type RateLimit = { key: string; max: number; windowMs: number };

const WINDOW = 15 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

/** Keys are hashed so the table holds no email or IP addresses. */
function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function loginLimits(email: string, ip: string | null): RateLimit[] {
  const limits = [{ key: `login:email:${email}`, max: 50, windowMs: WINDOW }];
  if (ip) {
    limits.push(
      { key: `login:pair:${email}:${ip}`, max: 10, windowMs: WINDOW },
      { key: `login:ip:${ip}`, max: 50, windowMs: WINDOW },
    );
  }
  return limits;
}

export function registerLimits(ip: string | null): RateLimit[] {
  return ip ? [{ key: `register:ip:${ip}`, max: 10, windowMs: HOUR }] : [];
}

/**
 * Records an attempt against every limit and returns false, recording nothing,
 * when any of them is already used up. The counters live in Postgres so they
 * hold across serverless instances.
 */
export async function consumeAttempt(limits: RateLimit[]): Promise<boolean> {
  if (limits.length === 0) return true;
  const hashed = limits
    .map((limit) => ({ ...limit, key: hashKey(limit.key) }))
    .sort((a, b) => a.key.localeCompare(b.key));

  return prisma.$transaction(async (tx) => {
    for (const { key, max, windowMs } of hashed) {
      // Serialises concurrent attempts so they cannot all pass the count.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
      const since = new Date(Date.now() - windowMs);
      await tx.authAttempt.deleteMany({
        where: { key, createdAt: { lt: since } },
      });
      if ((await tx.authAttempt.count({ where: { key } })) >= max) return false;
    }
    await tx.authAttempt.createMany({
      data: hashed.map(({ key }) => ({ key })),
    });
    return true;
  });
}

/** Forgets failed attempts once the right password has been given. */
export async function clearAttempts(limits: RateLimit[]): Promise<void> {
  const keys = limits
    .filter((limit) => !limit.key.startsWith("login:ip:"))
    .map((limit) => hashKey(limit.key));
  await prisma.authAttempt.deleteMany({ where: { key: { in: keys } } });
}
