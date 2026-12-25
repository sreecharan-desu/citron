import { afterAll, beforeAll, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import {
  assertDocumentAccess,
  getDocumentForUser,
  listDocumentsForUser,
} from "@/lib/documents";
import {
  DocumentWriteError,
  getDocumentSnapshot,
  saveDocumentSnapshot,
} from "@/lib/document-write";

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("document persistence and collaboration", () => {
  const suffix = `${Date.now()}`;
  let ownerId = "";
  let editorId = "";
  let viewerId = "";
  let strangerId = "";
  let documentId = "";

  beforeAll(async () => {
    const passwordHash = await bcrypt.hash("password123", 4);
    const [owner, editor, viewer, stranger] = await Promise.all([
      prisma.user.create({
        data: {
          email: `owner-${suffix}@test.local`,
          name: "Owner",
          passwordHash,
        },
      }),
      prisma.user.create({
        data: {
          email: `editor-${suffix}@test.local`,
          name: "Editor",
          passwordHash,
        },
      }),
      prisma.user.create({
        data: {
          email: `viewer-${suffix}@test.local`,
          name: "Viewer",
          passwordHash,
        },
      }),
      prisma.user.create({
        data: {
          email: `stranger-${suffix}@test.local`,
          name: "Stranger",
          passwordHash,
        },
      }),
    ]);

    ownerId = owner.id;
    editorId = editor.id;
    viewerId = viewer.id;
    strangerId = stranger.id;

    const doc = await prisma.document.create({
      data: {
        title: "Shared notes",
        ownerId,
        content: { type: "doc", content: [{ type: "paragraph" }] },
        shares: {
          create: [
            { userId: editorId, role: "EDITOR" },
            { userId: viewerId, role: "VIEWER" },
          ],
        },
      },
    });
    documentId = doc.id;
  });

  afterAll(async () => {
    await prisma.document.deleteMany({ where: { ownerId } });
    await prisma.user.deleteMany({
      where: { id: { in: [ownerId, editorId, viewerId, strangerId] } },
    });
    await prisma.$disconnect();
  });

  it("lets owners and shared collaborators read, and hides the doc from strangers", async () => {
    await expect(
      getDocumentForUser(documentId, ownerId),
    ).resolves.toMatchObject({
      accessRole: "owner",
    });
    await expect(
      getDocumentForUser(documentId, editorId),
    ).resolves.toMatchObject({
      accessRole: "editor",
    });
    await expect(
      getDocumentForUser(documentId, viewerId),
    ).resolves.toMatchObject({
      accessRole: "viewer",
    });
    await expect(
      getDocumentForUser(documentId, strangerId),
    ).resolves.toBeNull();
  });

  it("lists owned and shared documents separately", async () => {
    const ownerList = await listDocumentsForUser(ownerId);
    const viewerList = await listDocumentsForUser(viewerId);

    expect(ownerList.owned.some((doc) => doc.id === documentId)).toBe(true);
    expect(viewerList.shared.some((doc) => doc.id === documentId)).toBe(true);
    expect(viewerList.owned.some((doc) => doc.id === documentId)).toBe(false);
  });

  it("persists editor saves and rejects viewer writes", async () => {
    const current = await getDocumentSnapshot(documentId, editorId);
    expect(current).toBeTruthy();

    const saved = await saveDocumentSnapshot({
      documentId,
      userId: editorId,
      title: "Edited together",
      expectedUpdatedAt: current!.updatedAt,
      content: {
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "hello" }] },
        ],
      },
    });

    expect(saved.title).toBe("Edited together");

    const snapshot = await getDocumentSnapshot(documentId, viewerId);
    expect(snapshot?.title).toBe("Edited together");
    expect(JSON.stringify(snapshot?.content)).toContain("hello");

    await expect(
      saveDocumentSnapshot({
        documentId,
        userId: viewerId,
        expectedUpdatedAt: saved.updatedAt,
        content: { type: "doc", content: [] },
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects content saves that omit expectedUpdatedAt", async () => {
    await expect(
      saveDocumentSnapshot({
        documentId,
        userId: ownerId,
        content: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "no version" }],
            },
          ],
        },
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("detects stale writes so concurrent editors do not silently overwrite", async () => {
    const current = await getDocumentSnapshot(documentId, ownerId);
    expect(current).toBeTruthy();

    await saveDocumentSnapshot({
      documentId,
      userId: ownerId,
      expectedUpdatedAt: current!.updatedAt,
      content: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "owner write" }],
          },
        ],
      },
    });

    await expect(
      saveDocumentSnapshot({
        documentId,
        userId: editorId,
        expectedUpdatedAt: current!.updatedAt,
        content: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "stale editor write" }],
            },
          ],
        },
      }),
    ).rejects.toBeInstanceOf(DocumentWriteError);

    const latest = await getDocumentSnapshot(documentId, ownerId);
    expect(JSON.stringify(latest?.content)).toContain("owner write");
    expect(JSON.stringify(latest?.content)).not.toContain("stale editor write");
  });

  it("blocks share management for editors", async () => {
    await expect(
      assertDocumentAccess(documentId, editorId, "share"),
    ).rejects.toThrow("FORBIDDEN");
    await expect(
      assertDocumentAccess(documentId, ownerId, "share"),
    ).resolves.toMatchObject({
      id: documentId,
    });
  });

  it("lets owners and editors rename without a content save version", async () => {
    await expect(
      assertDocumentAccess(documentId, ownerId, "rename"),
    ).resolves.toMatchObject({
      id: documentId,
    });
    await expect(
      assertDocumentAccess(documentId, editorId, "rename"),
    ).resolves.toMatchObject({
      id: documentId,
    });
    await expect(
      assertDocumentAccess(documentId, viewerId, "rename"),
    ).rejects.toThrow("FORBIDDEN");
    await expect(
      assertDocumentAccess(documentId, strangerId, "rename"),
    ).rejects.toThrow("NOT_FOUND");

    await prisma.document.update({
      where: { id: documentId },
      data: { title: "Renamed by owner" },
    });
    const renamed = await getDocumentSnapshot(documentId, ownerId);
    expect(renamed?.title).toBe("Renamed by owner");
  });
});
