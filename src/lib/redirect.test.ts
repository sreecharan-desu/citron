import { describe, expect, it } from "vitest";
import { safeInternalPath } from "@/lib/redirect";

describe("safeInternalPath", () => {
  it("allows same-origin relative paths", () => {
    expect(safeInternalPath("/documents/abc")).toBe("/documents/abc");
  });

  it("rejects protocol-relative and absolute URLs", () => {
    expect(safeInternalPath("//evil.example")).toBe("/");
    expect(safeInternalPath("https://evil.example")).toBe("/");
    expect(safeInternalPath("/\\evil")).toBe("/");
  });

  it("rejects paths with control characters that browsers strip", () => {
    expect(safeInternalPath("/\t/evil.example")).toBe("/");
    expect(safeInternalPath("/\n/evil.example")).toBe("/");
  });

  it("falls back for empty or non-string values", () => {
    expect(safeInternalPath("")).toBe("/");
    expect(safeInternalPath(null)).toBe("/");
  });
});
