import { describe, expect, it } from "vitest";
import {
  loginSchema,
  registerSchema,
  saveDocumentSchema,
  shareSchema,
} from "@/lib/validations";

describe("auth schemas", () => {
  it("requires a valid login email", () => {
    expect(
      loginSchema.safeParse({ email: "not-an-email", password: "x" }).success,
    ).toBe(false);
    expect(
      loginSchema.safeParse({ email: "alice@demo.com", password: "demo1234" })
        .success,
    ).toBe(true);
  });

  it("requires a stronger register password", () => {
    expect(
      registerSchema.safeParse({
        name: "Alice",
        email: "alice@demo.com",
        password: "short",
      }).success,
    ).toBe(false);
  });
});

describe("shareSchema", () => {
  it("accepts viewer and editor roles only", () => {
    expect(
      shareSchema.safeParse({ email: "bob@demo.com", role: "VIEWER" }).success,
    ).toBe(true);
    expect(
      shareSchema.safeParse({ email: "bob@demo.com", role: "OWNER" }).success,
    ).toBe(false);
  });
});

describe("saveDocumentSchema", () => {
  it("requires TipTap document JSON", () => {
    expect(
      saveDocumentSchema.safeParse({
        documentId: "doc_1",
        content: { type: "paragraph" },
      }).success,
    ).toBe(false);

    expect(
      saveDocumentSchema.safeParse({
        documentId: "doc_1",
        content: { type: "doc", content: [] },
        expectedUpdatedAt: "2026-01-01T00:00:00.000Z",
      }).success,
    ).toBe(true);
  });

  it("rejects unknown child nodes and deeply nested documents", () => {
    expect(
      saveDocumentSchema.safeParse({
        documentId: "doc_1",
        content: { type: "doc", content: [{ type: "unknownWidget" }] },
      }).success,
    ).toBe(false);

    let nested: Record<string, unknown> = { type: "paragraph" };
    for (let i = 0; i < 40; i += 1) {
      nested = { type: "blockquote", content: [nested] };
    }
    expect(
      saveDocumentSchema.safeParse({
        documentId: "doc_1",
        content: { type: "doc", content: [nested] },
      }).success,
    ).toBe(false);
  });
});

describe("validation hardening", () => {
  it("rejects an expectedUpdatedAt that is not a date", () => {
    const r = saveDocumentSchema.safeParse({
      documentId: "d",
      content: { type: "doc" },
      expectedUpdatedAt: "not-a-date",
    });
    expect(r.success).toBe(false);
  });

  it("rejects a whitespace-only title and trims valid ones", () => {
    expect(
      saveDocumentSchema.safeParse({
        documentId: "d",
        content: { type: "doc" },
        title: "   ",
      }).success,
    ).toBe(false);
    const ok = saveDocumentSchema.parse({
      documentId: "d",
      content: { type: "doc" },
      title: " Hi ",
    });
    expect(ok.title).toBe("Hi");
  });

  it("rejects passwords longer than bcrypt's 72 bytes", () => {
    const base = { name: "Ada", email: "a@b.co" };
    expect(
      registerSchema.safeParse({ ...base, password: "a".repeat(73) }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({ ...base, password: "a".repeat(72) }).success,
    ).toBe(true);
  });
});
