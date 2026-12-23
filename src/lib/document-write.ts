import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  assertDocumentAccess,
  getDocumentForUser,
  type DocumentWithAccess,
} from "@/lib/documents";
import type { DocumentAccessRole } from "@/lib/permissions";

export const MAX_DOCUMENT_JSON_BYTES = 1_000_000;

export type DocumentSnapshot = {
  id: string;
  title: string;
  content: unknown;
  updatedAt: string;
  accessRole: DocumentAccessRole;
};

export class DocumentWriteError extends Error {
  readonly code: "NOT_FOUND" | "FORBIDDEN" | "CONFLICT" | "TOO_LARGE";
  readonly snapshot?: DocumentSnapshot;

  constructor(
    code: DocumentWriteError["code"],
    message?: string,
    snapshot?: DocumentSnapshot
  ) {
    super(message ?? code);
    this.name = "DocumentWriteError";
    this.code = code;
    this.snapshot = snapshot;
  }
}

function toSnapshot(doc: DocumentWithAccess): DocumentSnapshot {
  return {
    id: doc.id,
    title: doc.title,
    content: doc.content,
    updatedAt: doc.updatedAt.toISOString(),
    accessRole: doc.accessRole,
  };
}

function accessErrorCode(error: unknown): "NOT_FOUND" | "FORBIDDEN" | null {
  if (!(error instanceof Error)) return null;
  if (error.message === "NOT_FOUND") return "NOT_FOUND";
  if (error.message === "FORBIDDEN") return "FORBIDDEN";
  return null;
}

export async function getDocumentSnapshot(
  documentId: string,
  userId: string
): Promise<DocumentSnapshot | null> {
  const doc = await getDocumentForUser(documentId, userId);
  if (!doc) return null;
  return toSnapshot(doc);
}

export async function saveDocumentSnapshot(input: {
  documentId: string;
  userId: string;
  content: Record<string, unknown>;
  title?: string;
  expectedUpdatedAt?: string;
}): Promise<{ id: string; title: string; updatedAt: string }> {
  let doc: DocumentWithAccess;
  try {
    doc = await assertDocumentAccess(input.documentId, input.userId, "edit");
  } catch (error) {
    const code = accessErrorCode(error);
    if (code) throw new DocumentWriteError(code);
    throw error;
  }

  const encoded = JSON.stringify(input.content);
  if (Buffer.byteLength(encoded, "utf8") > MAX_DOCUMENT_JSON_BYTES) {
    throw new DocumentWriteError("TOO_LARGE", "Document is too large to save.");
  }

  if (input.expectedUpdatedAt) {
    const expected = Date.parse(input.expectedUpdatedAt);
    if (!Number.isNaN(expected) && doc.updatedAt.getTime() !== expected) {
      throw new DocumentWriteError(
        "CONFLICT",
        "Document was updated elsewhere.",
        toSnapshot(doc)
      );
    }
  }

  const data: { content: object; title?: string } = {
    content: input.content,
  };
  if (input.title) {
    data.title = input.title;
  }

  // When the caller sent a version, the write only lands if the row still has
  // that version, so two overlapping saves cannot both succeed.
  let updated: { id: string; title: string; updatedAt: Date };
  try {
    updated = await prisma.document.update({
      where: input.expectedUpdatedAt
        ? { id: input.documentId, updatedAt: doc.updatedAt }
        : { id: input.documentId },
      data,
      select: { id: true, title: true, updatedAt: true },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      const latest = await getDocumentForUser(input.documentId, input.userId);
      if (!latest) throw new DocumentWriteError("NOT_FOUND");
      throw new DocumentWriteError(
        "CONFLICT",
        "Document was updated elsewhere.",
        toSnapshot(latest)
      );
    }
    throw error;
  }

  return {
    id: updated.id,
    title: updated.title,
    updatedAt: updated.updatedAt.toISOString(),
  };
}
