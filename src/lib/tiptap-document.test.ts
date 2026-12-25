import { describe, expect, it } from "vitest";
import { markdownToTipTapJson } from "@/lib/markdown-import";
import {
  MAX_TIPTAP_DEPTH,
  validateTipTapDocument,
} from "@/lib/tiptap-document";

describe("validateTipTapDocument", () => {
  it("accepts a normal TipTap document", () => {
    expect(
      validateTipTapDocument({
        type: "doc",
        content: [
          {
            type: "heading",
            attrs: { level: 1 },
            content: [{ type: "text", text: "Title" }],
          },
          {
            type: "bulletList",
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [{ type: "text", text: "one" }],
                  },
                  {
                    type: "bulletList",
                    content: [
                      {
                        type: "listItem",
                        content: [
                          {
                            type: "paragraph",
                            content: [{ type: "text", text: "nested" }],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }).ok,
    ).toBe(true);
  });

  it("rejects unknown child nodes", () => {
    const result = validateTipTapDocument({
      type: "doc",
      content: [{ type: "unknownWidget" }],
    });
    expect(result.ok).toBe(false);
  });

  it("rejects documents nested beyond the depth limit", () => {
    let nested: Record<string, unknown> = { type: "paragraph" };
    for (let i = 0; i < MAX_TIPTAP_DEPTH; i += 1) {
      nested = { type: "blockquote", content: [nested] };
    }
    const result = validateTipTapDocument({ type: "doc", content: [nested] });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/nested too deeply/);
    }
  });

  it("accepts markdown import output including nested lists", () => {
    const doc = markdownToTipTapJson("- parent\n  - child");
    expect(validateTipTapDocument(doc).ok).toBe(true);
    expect(JSON.stringify(doc)).toContain("child");
  });
});
