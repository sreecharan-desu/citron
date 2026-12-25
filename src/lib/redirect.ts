export function safeInternalPath(next: unknown, fallback = "/"): string {
  if (typeof next !== "string" || next.length === 0) return fallback;
  if (!next.startsWith("/")) return fallback;
  if (next.startsWith("//") || next.includes("\\") || next.includes("://")) {
    return fallback;
  }
  // Browsers drop tabs and newlines from URLs, so "/\t/evil.example" would
  // become "//evil.example" after the redirect.
  if (
    Array.from(next).some(
      (ch) => ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f,
    )
  ) {
    return fallback;
  }
  return next;
}
