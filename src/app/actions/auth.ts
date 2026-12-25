"use server";

import { redirect } from "next/navigation";
import {
  createSession,
  destroySession,
  getUserByEmail,
  verifyPassword,
  hashPassword,
} from "@/lib/auth";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { loginSchema, registerSchema } from "@/lib/validations";
import { safeInternalPath } from "@/lib/redirect";
import { isRuntimeConfigured } from "@/lib/env";

export type AuthActionState = {
  error?: string;
};

export async function loginAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  if (!isRuntimeConfigured()) {
    return {
      error:
        "This deployment is missing DATABASE_URL or AUTH_SECRET. Add them, then try again.",
    };
  }

  let user;
  try {
    user = await getUserByEmail(parsed.data.email.toLowerCase());
  } catch {
    return {
      error: "Sign-in is unavailable right now. Try again in a moment.",
    };
  }
  if (
    !user ||
    !(await verifyPassword(parsed.data.password, user.passwordHash))
  ) {
    return { error: "Email or password is incorrect." };
  }

  await createSession({
    id: user.id,
    email: user.email,
    name: user.name,
  });

  redirect(safeInternalPath(formData.get("next")));
}

export async function registerAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  if (!isRuntimeConfigured()) {
    return {
      error:
        "This deployment is missing DATABASE_URL or AUTH_SECRET. Add them, then try again.",
    };
  }

  const email = parsed.data.email.toLowerCase();
  let existing;
  try {
    existing = await getUserByEmail(email);
  } catch {
    return {
      error: "Account creation is unavailable right now. Try again in a moment.",
    };
  }
  if (existing) {
    return { error: "An account with this email already exists." };
  }

  let user;
  try {
    user = await prisma.user.create({
      data: {
        email,
        name: parsed.data.name,
        passwordHash: await hashPassword(parsed.data.password),
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: "An account with this email already exists." };
    }
    return {
      error: "Account creation is unavailable right now. Try again in a moment.",
    };
  }

  await createSession({
    id: user.id,
    email: user.email,
    name: user.name,
  });

  redirect("/");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
