import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  DocumentWriteError,
  getDocumentSnapshot,
  saveDocumentSnapshot,
} from "@/lib/document-write";
import { saveDocumentSchema } from "@/lib/validations";
import { isRuntimeConfigured } from "@/lib/env";

function jsonError(
  message: string,
  status: number,
  extra?: Record<string, unknown>,
) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isRuntimeConfigured()) {
    return jsonError(
      "This deployment is missing DATABASE_URL or AUTH_SECRET.",
      503,
    );
  }

  const user = await getSessionUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  const { id } = await context.params;
  const snapshot = await getDocumentSnapshot(id, user.id);
  if (!snapshot) {
    return jsonError("Not found", 404);
  }

  return NextResponse.json(
    { document: snapshot },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isRuntimeConfigured()) {
    return jsonError(
      "This deployment is missing DATABASE_URL or AUTH_SECRET.",
      503,
    );
  }

  const user = await getSessionUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  const { id } = await context.params;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError("Invalid JSON", 400);
  }

  const parsed = saveDocumentSchema.safeParse({ ...body, documentId: id });
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid payload", 400);
  }

  try {
    const document = await saveDocumentSnapshot({
      documentId: id,
      userId: user.id,
      content: parsed.data.content,
      title: parsed.data.title,
      expectedUpdatedAt: parsed.data.expectedUpdatedAt,
    });
    return NextResponse.json({ ok: true, document });
  } catch (error) {
    if (error instanceof DocumentWriteError) {
      switch (error.code) {
        case "NOT_FOUND":
          return jsonError("Not found", 404);
        case "FORBIDDEN":
          return jsonError("Forbidden", 403);
        case "TOO_LARGE":
          return jsonError(error.message, 413);
        case "INVALID":
          return jsonError(error.message, 400);
        case "CONFLICT":
          return jsonError("Conflict", 409, { document: error.snapshot });
        default: {
          const exhaustive: never = error.code;
          return jsonError(String(exhaustive), 500);
        }
      }
    }
    console.error("Failed to save document", error);
    return jsonError("Could not save document", 500);
  }
}
