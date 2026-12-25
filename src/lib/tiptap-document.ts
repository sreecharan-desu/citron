const MAX_TIPTAP_DEPTH = 32;
const MAX_TIPTAP_NODES = 20_000;

const BLOCK_NODES = new Set([
  "paragraph",
  "heading",
  "bulletList",
  "orderedList",
  "blockquote",
  "codeBlock",
  "horizontalRule",
]);

const INLINE_NODES = new Set(["text", "hardBreak"]);
const MARK_TYPES = new Set([
  "bold",
  "italic",
  "strike",
  "code",
  "underline",
  "link",
]);

const CHILD_KIND: Record<string, "block" | "inline" | "listItem" | "none"> = {
  doc: "block",
  paragraph: "inline",
  heading: "inline",
  blockquote: "block",
  bulletList: "listItem",
  orderedList: "listItem",
  listItem: "block",
  codeBlock: "inline",
  horizontalRule: "none",
  hardBreak: "none",
  text: "none",
};

export type TipTapValidationResult =
  | { ok: true }
  | { ok: false; error: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function allowedChild(parentType: string, childType: string): boolean {
  const kind = CHILD_KIND[parentType];
  if (kind === "block") return BLOCK_NODES.has(childType);
  if (kind === "inline") {
    if (parentType === "codeBlock") return childType === "text";
    return INLINE_NODES.has(childType);
  }
  if (kind === "listItem") return childType === "listItem";
  return false;
}

function validateMarks(marks: unknown): string | null {
  if (marks === undefined) return null;
  if (!Array.isArray(marks)) return "Text marks must be an array";
  for (const mark of marks) {
    if (!isPlainObject(mark) || typeof mark.type !== "string") {
      return "Each mark must be an object with a type";
    }
    if (!MARK_TYPES.has(mark.type)) {
      return `Unknown mark type: ${mark.type}`;
    }
    if (mark.attrs !== undefined && !isPlainObject(mark.attrs)) {
      return "Mark attrs must be an object";
    }
    if (mark.type === "link") {
      const href =
        mark.attrs && isPlainObject(mark.attrs) ? mark.attrs.href : undefined;
      if (typeof href !== "string" || href.length === 0) {
        return "Link marks require an href";
      }
    }
  }
  return null;
}

function validateNodeShape(node: Record<string, unknown>): string | null {
  if (typeof node.type !== "string" || node.type.length === 0) {
    return "Each document node must have a type";
  }

  if (!(node.type in CHILD_KIND)) {
    return `Unknown node type: ${node.type}`;
  }

  if (node.attrs !== undefined && !isPlainObject(node.attrs)) {
    return "Node attrs must be an object";
  }

  if (node.type === "heading") {
    const level =
      node.attrs && isPlainObject(node.attrs) ? node.attrs.level : undefined;
    if (level !== 1 && level !== 2 && level !== 3) {
      return "Heading level must be 1, 2, or 3";
    }
  }

  if (node.type === "text") {
    if (typeof node.text !== "string") {
      return "Text nodes must include a text string";
    }
    if (node.content !== undefined) {
      return "Text nodes cannot have child content";
    }
    return validateMarks(node.marks);
  }

  if (node.marks !== undefined) {
    return "Only text nodes can have marks";
  }

  if (node.text !== undefined) {
    return "Only text nodes can include text";
  }

  const childKind = CHILD_KIND[node.type];
  if (childKind === "none") {
    if (node.content !== undefined) {
      if (!Array.isArray(node.content) || node.content.length > 0) {
        return `${node.type} nodes cannot have child content`;
      }
    }
    return null;
  }

  if (node.content === undefined) return null;
  if (!Array.isArray(node.content)) {
    return "Node content must be an array";
  }

  return null;
}

export function validateTipTapDocument(value: unknown): TipTapValidationResult {
  if (!isPlainObject(value) || value.type !== "doc") {
    return { ok: false, error: "Document content must be a TipTap document" };
  }

  const stack: Array<{
    node: unknown;
    depth: number;
    parentType: string | null;
  }> = [{ node: value, depth: 1, parentType: null }];
  let nodes = 0;

  while (stack.length) {
    const current = stack.pop()!;
    nodes += 1;
    if (nodes > MAX_TIPTAP_NODES) {
      return { ok: false, error: "Document JSON is too large" };
    }
    if (current.depth > MAX_TIPTAP_DEPTH) {
      return { ok: false, error: "Document JSON is nested too deeply" };
    }
    if (!isPlainObject(current.node)) {
      return { ok: false, error: "Each document node must be an object" };
    }

    const shapeError = validateNodeShape(current.node);
    if (shapeError) return { ok: false, error: shapeError };

    const type = current.node.type as string;
    if (current.parentType && !allowedChild(current.parentType, type)) {
      return {
        ok: false,
        error: `Node type ${type} is not allowed inside ${current.parentType}`,
      };
    }

    const content = current.node.content;
    if (!Array.isArray(content)) continue;

    for (let i = content.length - 1; i >= 0; i -= 1) {
      stack.push({
        node: content[i],
        depth: current.depth + 1,
        parentType: type,
      });
    }
  }

  return { ok: true };
}

export function isTipTapDocument(
  value: unknown,
): value is Record<string, unknown> {
  return validateTipTapDocument(value).ok;
}

export { MAX_TIPTAP_DEPTH };
