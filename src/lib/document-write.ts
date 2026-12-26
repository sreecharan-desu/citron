import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  assertDocumentAccess,
  getDocumentForUser,
  lockWriteAccess,
  type DocumentWithAccess,
} from "@/lib/documents";
import type { DocumentAccessRole } from "@/lib/permissions";
import { validateTipTapDocument } from "@/lib/tiptap-document";

export const MAX_DOCUMENT_JSON_BYTES = 1_000_000;

export type DocumentSnapshot = {
  id: string;
  title: string;
  content: unknown;
  updatedAt: string;
  accessRole: DocumentAccessRole;
};

export class DocumentWriteError extends Error {
  readonly code:
    | "NOT_FOUND"
    | "FORBIDDEN"
    | "CONFLICT"
    | "TOO_LARGE"
    | "INVALID";
  readonly snapshot?: DocumentSnapshot;

  constructor(
    code: DocumentWriteError["code"],
    message?: string,
    snapshot?: DocumentSnapshot,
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
  userId: string,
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

  const validation = validateTipTapDocument(input.content);
  if (!validation.ok) {
    throw new DocumentWriteError("INVALID", validation.error);
  }

  let encoded: string;
  try {
    encoded = JSON.stringify(input.content);
  } catch {
    throw new DocumentWriteError(
      "INVALID",
      "Document JSON could not be serialized.",
    );
  }
  if (Buffer.byteLength(encoded, "utf8") > MAX_DOCUMENT_JSON_BYTES) {
    throw new DocumentWriteError("TOO_LARGE", "Document is too large to save.");
  }

  // Content updates must include the last known version. A missing or stale
  // timestamp is a conflict so two writers cannot silently clobber each other.
  if (!input.expectedUpdatedAt) {
    throw new DocumentWriteError(
      "CONFLICT",
      "expectedUpdatedAt is required to save document content.",
      toSnapshot(doc),
    );
  }

  const expected = Date.parse(input.expectedUpdatedAt);
  if (Number.isNaN(expected) || doc.updatedAt.getTime() !== expected) {
    throw new DocumentWriteError(
      "CONFLICT",
      "Document was updated elsewhere.",
      toSnapshot(doc),
    );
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
    updated = await prisma.$transaction(async (tx) => {
      await lockWriteAccess(tx, input.documentId, input.userId);
      return tx.document.update({
        where: { id: input.documentId, updatedAt: doc.updatedAt },
        data,
        select: { id: true, title: true, updatedAt: true },
      });
    });
  } catch (error) {
    const code = accessErrorCode(error);
    if (code) throw new DocumentWriteError(code);
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      const latest = await getDocumentForUser(input.documentId, input.userId);
      if (!latest) throw new DocumentWriteError("NOT_FOUND");
      throw new DocumentWriteError(
        "CONFLICT",
        "Document was updated elsewhere.",
        toSnapshot(latest),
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
