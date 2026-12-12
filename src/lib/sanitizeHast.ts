interface HastNode {
  type?: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

const BLOCKED_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "frame",
  "frameset",
  "object",
  "embed",
  "applet",
  "base",
  "link",
  "meta",
  "form",
  "input",
  "button",
  "textarea",
  "select",
  "option",
  "svg",
  "template",
]);

function isUnsafeUrl(val: string): boolean {
  const normalized = val.replace(/[\u0000-\u0020\u007F]+/g, "").trim().toLowerCase();
  return (
    normalized.startsWith("javascript:") ||
    normalized.startsWith("vbscript:") ||
    normalized.startsWith("data:")
  );
}

function sanitizeNode(node: HastNode): HastNode | null {
  if (!node || typeof node !== "object") return null;

  if (node.type === "element" && node.tagName) {
    const tag = node.tagName.toLowerCase();

    // Preserve GFM task-list disabled checkboxes while blocking all other <input> elements
    if (tag === "input") {
      const props = node.properties || {};
      if (props.type === "checkbox") {
        node.properties = {
          type: "checkbox",
          checked: Boolean(props.checked),
          disabled: true,
        };
        return node;
      }
      return null;
    }

    if (BLOCKED_TAGS.has(tag)) {
      return null;
    }

    if (node.properties && typeof node.properties === "object") {
      const cleanProps: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(node.properties)) {
        const lowerKey = key.toLowerCase();
        if (lowerKey.startsWith("on") || lowerKey === "srcdoc") continue;
        if (
          (lowerKey === "href" ||
            lowerKey === "src" ||
            lowerKey === "action" ||
            lowerKey === "formaction" ||
            lowerKey === "xlinkhref") &&
          typeof value === "string" &&
          isUnsafeUrl(value)
        ) {
          continue;
        }
        cleanProps[key] = value;
      }
      node.properties = cleanProps;
    }
  }

  if (Array.isArray(node.children)) {
    const cleanChildren: HastNode[] = [];
    for (const child of node.children) {
      const sanitized = sanitizeNode(child);
      if (sanitized) cleanChildren.push(sanitized);
    }
    node.children = cleanChildren;
  }

  return node;
}

/**
 * Rehype plugin placed right after rehypeRaw (and before rehypeKatex) to keep
 * harmless formatting HTML (<br>, <sup>, <sub>) while stripping active XSS tags/handlers.
 */
export function rehypeSanitizeRawHtml() {
  return (tree: HastNode) => {
    sanitizeNode(tree);
  };
}
