import { describe, expect, it } from "vitest";
import { signSessionToken, verifySessionToken } from "@/lib/session";

const user = { id: "user_1", email: "alice@demo.com", name: "Alice" };

describe("session tokens", () => {
  it("round-trips a signed session payload", async () => {
    const token = await signSessionToken(user);
    await expect(verifySessionToken(token)).resolves.toEqual(user);
  });

  it("rejects a tampered token", async () => {
    const token = await signSessionToken(user);
    await expect(verifySessionToken(`${token}x`)).resolves.toBeNull();
  });

  it("rejects a token signed with a different secret", async () => {
    const token = await signSessionToken(
      user,
      new TextEncoder().encode("another-secret-value-32chars!!"),
    );
    await expect(verifySessionToken(token)).resolves.toBeNull();
  });
});
