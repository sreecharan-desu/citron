import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";
import { getConfiguredAuthSecret } from "@/lib/env";

export const SESSION_COOKIE = "collab_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export type SessionUser = {
  id: string;
  email: string;
  name: string;
};

export function getAuthSecretBytes(): Uint8Array | null {
  const secret = getConfiguredAuthSecret();
  if (!secret) return null;
  return new TextEncoder().encode(secret);
}

export function requireAuthSecretBytes(): Uint8Array {
  const secret = getAuthSecretBytes();
  if (!secret) {
    throw new Error("AUTH_SECRET environment variable is not set");
  }
  return secret;
}

export async function signSessionToken(
  user: SessionUser,
  secret: Uint8Array = requireAuthSecretBytes(),
): Promise<string> {
  return new SignJWT({
    id: user.id,
    email: user.email,
    name: user.name,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secret);
}

export async function verifySessionToken(
  token: string,
  secret: Uint8Array | null = getAuthSecretBytes(),
): Promise<SessionUser | null> {
  if (!secret) return null;

  try {
    const { payload } = await jwtVerify(token, secret);
    const id = payload.id;
    const email = payload.email;
    const name = payload.name;
    if (
      typeof id !== "string" ||
      typeof email !== "string" ||
      typeof name !== "string"
    ) {
      return null;
    }
    return { id, email, name };
  } catch {
    return null;
  }
}
