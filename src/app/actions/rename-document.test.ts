import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";

const requireSessionUser = vi.fn();

vi.mock("@/lib/auth", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");
  return {
    ...actual,
    requireSessionUser: () => requireSessionUser(),
  };
});

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
}));

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("renameDocumentAction", () => {
  const suffix = `${Date.now()}-rename`;
  let owner: { id: string; email: string; name: string };
  let editor: { id: string; email: string; name: string };
  let viewer: { id: string; email: string; name: string };
  let stranger: { id: string; email: string; name: string };
  let documentId = "";

  beforeAll(async () => {
    const passwordHash = await bcrypt.hash("password123", 4);
    const [createdOwner, createdEditor, createdViewer, createdStranger] =
      await Promise.all([
        prisma.user.create({
          data: {
            email: `rename-owner-${suffix}@test.local`,
            name: "Owner",
            passwordHash,
          },
        }),
        prisma.user.create({
          data: {
            email: `rename-editor-${suffix}@test.local`,
            name: "Editor",
            passwordHash,
          },
        }),
        prisma.user.create({
          data: {
            email: `rename-viewer-${suffix}@test.local`,
            name: "Viewer",
            passwordHash,
          },
        }),
        prisma.user.create({
          data: {
            email: `rename-stranger-${suffix}@test.local`,
            name: "Stranger",
            passwordHash,
          },
        }),
      ]);
    owner = createdOwner;
    editor = createdEditor;
    viewer = createdViewer;
    stranger = createdStranger;

    const doc = await prisma.document.create({
      data: {
        title: "Original title",
        ownerId: owner.id,
        content: { type: "doc", content: [{ type: "paragraph" }] },
        shares: {
          create: [
            { userId: editor.id, role: "EDITOR" },
            { userId: viewer.id, role: "VIEWER" },
          ],
        },
      },
    });
    documentId = doc.id;
  });

  afterAll(async () => {
    await prisma.document.deleteMany({ where: { id: documentId } });
    await prisma.user.deleteMany({
      where: { id: { in: [owner.id, editor.id, viewer.id, stranger.id] } },
    });
  });

  it("returns Forbidden for a viewer and leaves the title unchanged", async () => {
    requireSessionUser.mockResolvedValue(viewer);
    const { renameDocumentAction } = await import("@/app/actions/documents");
    const before = await prisma.document.findUnique({
      where: { id: documentId },
    });

    await expect(
      renameDocumentAction(documentId, "Viewer rename"),
    ).resolves.toEqual({
      error: "Forbidden",
    });

    const stored = await prisma.document.findUnique({
      where: { id: documentId },
    });
    expect(stored?.title).toBe(before?.title);
  });

  it("lets the owner rename the document", async () => {
    requireSessionUser.mockResolvedValue(owner);
    const { renameDocumentAction } = await import("@/app/actions/documents");

    await expect(
      renameDocumentAction(documentId, "Renamed by owner"),
    ).resolves.toEqual({
      ok: true,
    });

    const stored = await prisma.document.findUnique({
      where: { id: documentId },
    });
    expect(stored?.title).toBe("Renamed by owner");
  });

  it("lets an editor rename the document", async () => {
    requireSessionUser.mockResolvedValue(editor);
    const { renameDocumentAction } = await import("@/app/actions/documents");

    await expect(
      renameDocumentAction(documentId, "Renamed by editor"),
    ).resolves.toEqual({
      ok: true,
    });

    const stored = await prisma.document.findUnique({
      where: { id: documentId },
    });
    expect(stored?.title).toBe("Renamed by editor");
  });

  it("hides the document from a stranger without changing the title", async () => {
    requireSessionUser.mockResolvedValue(stranger);
    const { renameDocumentAction } = await import("@/app/actions/documents");
    const before = await prisma.document.findUnique({
      where: { id: documentId },
    });

    await expect(
      renameDocumentAction(documentId, "Stranger rename"),
    ).resolves.toEqual({
      error: "Document not found",
    });

    const stored = await prisma.document.findUnique({
      where: { id: documentId },
    });
    expect(stored?.title).toBe(before?.title);
  });
});
