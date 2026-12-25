import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";

const getSessionUser = vi.fn();

vi.mock("@/lib/auth", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");
  return {
    ...actual,
    getSessionUser: () => getSessionUser(),
  };
});

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDatabase)("document API auth and persistence", () => {
  const suffix = `${Date.now()}-api`;
  let owner: { id: string; email: string; name: string };
  let viewer: { id: string; email: string; name: string };
  let stranger: { id: string; email: string; name: string };
  let documentId = "";

  beforeAll(async () => {
    const passwordHash = await bcrypt.hash("password123", 4);
    owner = await prisma.user.create({
      data: {
        email: `api-owner-${suffix}@test.local`,
        name: "API Owner",
        passwordHash,
      },
    });
    viewer = await prisma.user.create({
      data: {
        email: `api-viewer-${suffix}@test.local`,
        name: "API Viewer",
        passwordHash,
      },
    });
    stranger = await prisma.user.create({
      data: {
        email: `api-stranger-${suffix}@test.local`,
        name: "API Stranger",
        passwordHash,
      },
    });
    const doc = await prisma.document.create({
      data: {
        title: "API doc",
        ownerId: owner.id,
        content: { type: "doc", content: [{ type: "paragraph" }] },
        shares: { create: [{ userId: viewer.id, role: "VIEWER" }] },
      },
    });
    documentId = doc.id;
  });

  afterAll(async () => {
    await prisma.document.deleteMany({ where: { id: documentId } });
    await prisma.user.deleteMany({
      where: { id: { in: [owner.id, viewer.id, stranger.id] } },
    });
  });

  it("returns 401 when the session is missing", async () => {
    getSessionUser.mockResolvedValue(null);
    const { GET } = await import("@/app/api/documents/[id]/route");
    const res = await GET(new Request("http://localhost/api/documents/x"), {
      params: Promise.resolve({ id: documentId }),
    });
    expect(res.status).toBe(401);
  });

  it("returns the snapshot for a signed-in viewer", async () => {
    getSessionUser.mockResolvedValue(viewer);
    const { GET } = await import("@/app/api/documents/[id]/route");
    const res = await GET(new Request("http://localhost/api/documents/x"), {
      params: Promise.resolve({ id: documentId }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      document: { title: string; accessRole: string };
    };
    expect(body.document.title).toBe("API doc");
    expect(body.document.accessRole).toBe("viewer");
  });

  it("persists an owner patch and forbids a viewer patch", async () => {
    const { PATCH } = await import("@/app/api/documents/[id]/route");

    getSessionUser.mockResolvedValue(owner);
    const before = await prisma.document.findUnique({
      where: { id: documentId },
    });
    const saveRes = await PATCH(
      new Request("http://localhost/api/documents/x", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Saved from API",
          expectedUpdatedAt: before!.updatedAt.toISOString(),
          content: {
            type: "doc",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "persisted" }],
              },
            ],
          },
        }),
      }),
      { params: Promise.resolve({ id: documentId }) },
    );
    expect(saveRes.status).toBe(200);

    const stored = await prisma.document.findUnique({
      where: { id: documentId },
    });
    expect(stored?.title).toBe("Saved from API");
    expect(JSON.stringify(stored?.content)).toContain("persisted");

    getSessionUser.mockResolvedValue(viewer);
    const storedAfterOwner = await prisma.document.findUnique({
      where: { id: documentId },
    });
    const forbidden = await PATCH(
      new Request("http://localhost/api/documents/x", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedUpdatedAt: storedAfterOwner!.updatedAt.toISOString(),
          content: { type: "doc", content: [] },
        }),
      }),
      { params: Promise.resolve({ id: documentId }) },
    );
    expect(forbidden.status).toBe(403);
  });

  it("hides unshared documents from strangers", async () => {
    getSessionUser.mockResolvedValue(stranger);
    const { GET } = await import("@/app/api/documents/[id]/route");
    const res = await GET(new Request("http://localhost/api/documents/x"), {
      params: Promise.resolve({ id: documentId }),
    });
    expect(res.status).toBe(404);
  });

  it("rejects invalid TipTap JSON and requires a save version", async () => {
    const { PATCH } = await import("@/app/api/documents/[id]/route");
    getSessionUser.mockResolvedValue(owner);
    const current = await prisma.document.findUnique({
      where: { id: documentId },
    });
    const expectedUpdatedAt = current!.updatedAt.toISOString();

    const unknown = await PATCH(
      new Request("http://localhost/api/documents/x", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedUpdatedAt,
          content: { type: "doc", content: [{ type: "unknownWidget" }] },
        }),
      }),
      { params: Promise.resolve({ id: documentId }) },
    );
    expect(unknown.status).toBe(400);

    let nested: Record<string, unknown> = {
      type: "paragraph",
      content: [{ type: "text", text: "leaf" }],
    };
    for (let i = 0; i < 40; i += 1) {
      nested = { type: "blockquote", content: [nested] };
    }
    const deep = await PATCH(
      new Request("http://localhost/api/documents/x", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedUpdatedAt,
          content: { type: "doc", content: [nested] },
        }),
      }),
      { params: Promise.resolve({ id: documentId }) },
    );
    expect(deep.status).toBe(400);

    const missingVersion = await PATCH(
      new Request("http://localhost/api/documents/x", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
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
      }),
      { params: Promise.resolve({ id: documentId }) },
    );
    expect(missingVersion.status).toBe(409);

    const [first, second] = await Promise.all([
      PATCH(
        new Request("http://localhost/api/documents/x", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            expectedUpdatedAt,
            content: {
              type: "doc",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "first" }],
                },
              ],
            },
          }),
        }),
        { params: Promise.resolve({ id: documentId }) },
      ),
      PATCH(
        new Request("http://localhost/api/documents/x", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            expectedUpdatedAt,
            content: {
              type: "doc",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "second" }],
                },
              ],
            },
          }),
        }),
        { params: Promise.resolve({ id: documentId }) },
      ),
    ]);
    expect([first.status, second.status].sort()).toEqual([200, 409]);
  });
});
