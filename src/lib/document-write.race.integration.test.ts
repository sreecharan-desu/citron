import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { saveDocumentSnapshot } from "@/lib/document-write";

const hasDatabase = Boolean(process.env.DATABASE_URL);
const paragraph = { type: "doc", content: [{ type: "paragraph" }] };

describe.skipIf(!hasDatabase)("revoking access during a save", () => {
  const suffix = `${Date.now()}-race`;
  let ownerId = "";
  let editorId = "";

  beforeAll(async () => {
    const [owner, editor] = await Promise.all(
      ["owner", "editor"].map((name) =>
        prisma.user.create({
          data: {
            email: `${name}-${suffix}@test.local`,
            name,
            passwordHash: "unused",
          },
        }),
      ),
    );
    ownerId = owner!.id;
    editorId = editor!.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { id: { in: [ownerId, editorId] } },
    });
  });

  it("rejects a write whose share is removed after the permission check", async () => {
    const doc = await prisma.document.create({
      data: {
        title: "Race",
        ownerId,
        content: paragraph,
        shares: { create: { userId: editorId, role: "EDITOR" } },
      },
    });

    let commitRevoke!: () => void;
    const hold = new Promise<void>((resolve) => (commitRevoke = resolve));
    let revoked!: () => void;
    const deleted = new Promise<void>((resolve) => (revoked = resolve));
    const revoke = prisma.$transaction(async (tx) => {
      await tx.documentShare.deleteMany({ where: { documentId: doc.id } });
      revoked();
      await hold;
    });
    await deleted;

    // The uncommitted delete is invisible to the first permission check.
    const save = saveDocumentSnapshot({
      documentId: doc.id,
      userId: editorId,
      title: "Written after revoke",
      content: paragraph,
      expectedUpdatedAt: doc.updatedAt.toISOString(),
    });
    const outcome = expect(save).rejects.toMatchObject({ code: "NOT_FOUND" });
    await new Promise((resolve) => setTimeout(resolve, 300));
    commitRevoke();
    await revoke;
    await outcome;

    const after = await prisma.document.findUniqueOrThrow({
      where: { id: doc.id },
    });
    expect(after.title).toBe("Race");
  });
});
