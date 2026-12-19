/**
 * A small Markdown reader for ZTL Library chapters. It understands only what
 * the books use: ### and #### headings, paragraphs, - and 1. lists, - [ ]
 * checklists, pipe tables, > tip boxes, **bold**, *italic* and https links.
 * It returns plain data, so nothing from a book is ever injected as HTML.
 */

export type Inline =
  | { type: "text"; text: string }
  | { type: "bold"; children: Inline[] }
  | { type: "italic"; children: Inline[] }
  | { type: "link"; href: string; children: Inline[] };

export type Block =
  | { type: "heading"; level: 3 | 4; text: Inline[]; id: string }
  | { type: "paragraph"; text: Inline[] }
  | { type: "list"; ordered: boolean; items: Inline[][] }
  | { type: "checklist"; items: Inline[][] }
  | { type: "table"; header: Inline[][]; rows: Inline[][][] }
  | { type: "tip"; text: Inline[] };

export function parseInline(source: string): Inline[] {
  const out: Inline[] = [];
  let buffer = "";
  const flush = () => {
    if (buffer) out.push({ type: "text", text: buffer });
    buffer = "";
  };
  let i = 0;
  while (i < source.length) {
    const rest = source.slice(i);
    if (rest.startsWith("**")) {
      const end = source.indexOf("**", i + 2);
      if (end > i + 2) {
        flush();
        out.push({ type: "bold", children: parseInline(source.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }
    if (rest[0] === "*" && rest[1] !== " " && rest[1] !== "*") {
      const end = source.indexOf("*", i + 1);
      if (end > i + 1 && source[end - 1] !== " ") {
        flush();
        out.push({ type: "italic", children: parseInline(source.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }
    if (rest[0] === "[") {
      const match = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/.exec(rest);
      if (match) {
        flush();
        out.push({ type: "link", href: match[2], children: parseInline(match[1]) });
        i += match[0].length;
        continue;
      }
    }
    buffer += source[i];
    i += 1;
  }
  flush();
  return out;
}

export function plainText(inline: Inline[]): string {
  return inline
    .map((node) => (node.type === "text" ? node.text : plainText(node.children)))
    .join("");
}

function headingId(text: string, used: Set<string>) {
  const base =
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50) || "section";
  let id = base;
  let n = 2;
  while (used.has(id)) id = `${base}-${n++}`;
  used.add(id);
  return id;
}

function splitRow(line: string) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => parseInline(cell.trim()));
}

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  const used = new Set<string>();
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i += 1;
      continue;
    }
    const heading = /^(#{2,4})\s+(.*)$/.exec(trimmed);
    if (heading) {
      const level = heading[1].length <= 3 ? 3 : 4;
      blocks.push({ type: "heading", level, text: parseInline(heading[2]), id: headingId(heading[2], used) });
      i += 1;
      continue;
    }
    if (trimmed.startsWith("|")) {
      const rows: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) rows.push(lines[i++]);
      const body = rows.filter((row) => !/^\|?\s*:?-{2,}/.test(row.trim()));
      const [head, ...rest] = body;
      blocks.push({ type: "table", header: head ? splitRow(head) : [], rows: rest.map(splitRow) });
      continue;
    }
    if (trimmed.startsWith(">")) {
      const parts: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        parts.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "tip", text: parseInline(parts.join(" ").trim()) });
      continue;
    }
    if (/^- \[[ xX]\]\s+/.test(trimmed)) {
      const items: Inline[][] = [];
      while (i < lines.length && /^- \[[ xX]\]\s+/.test(lines[i].trim())) {
        items.push(parseInline(lines[i].trim().replace(/^- \[[ xX]\]\s+/, "")));
        i += 1;
      }
      blocks.push({ type: "checklist", items });
      continue;
    }
    if (/^[-*]\s+/.test(trimmed) || /^\d+[.)]\s+/.test(trimmed)) {
      const ordered = /^\d+[.)]\s+/.test(trimmed);
      const pattern = ordered ? /^\d+[.)]\s+/ : /^[-*]\s+(?!\[[ xX]\])/;
      const items: Inline[][] = [];
      while (i < lines.length && pattern.test(lines[i].trim())) {
        let text = lines[i].trim().replace(pattern, "");
        i += 1;
        // Lines that continue an item without a marker belong to it.
        while (
          i < lines.length &&
          lines[i].trim() &&
          /^\s{2,}/.test(lines[i]) &&
          !/^\s*([-*]|\d+[.)])\s+/.test(lines[i])
        ) {
          text += " " + lines[i].trim();
          i += 1;
        }
        items.push(parseInline(text));
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{2,4}\s|\||>|[-*]\s|\d+[.)]\s)/.test(lines[i].trim())
    ) {
      para.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: "paragraph", text: parseInline(para.join(" ")) });
  }
  return blocks;
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

export function inlineHtml(nodes: Inline[]): string {
  return nodes
    .map((node) => {
      if (node.type === "text") return escapeHtml(node.text);
      if (node.type === "bold") return `<strong>${inlineHtml(node.children)}</strong>`;
      if (node.type === "italic") return `<em>${inlineHtml(node.children)}</em>`;
      return `<a href="${escapeHtml(node.href)}" rel="noopener noreferrer">${inlineHtml(node.children)}</a>`;
    })
    .join("");
}

export function blocksHtml(blocks: Block[]): string {
  return blocks
    .map((block) => {
      switch (block.type) {
        case "heading":
          return `<h${block.level}>${inlineHtml(block.text)}</h${block.level}>`;
        case "paragraph":
          return `<p>${inlineHtml(block.text)}</p>`;
        case "tip":
          return `<aside>${inlineHtml(block.text)}</aside>`;
        case "list": {
          const tag = block.ordered ? "ol" : "ul";
          return `<${tag}>${block.items.map((item) => `<li>${inlineHtml(item)}</li>`).join("")}</${tag}>`;
        }
        case "checklist":
          return `<ul class="check">${block.items.map((item) => `<li>☐ ${inlineHtml(item)}</li>`).join("")}</ul>`;
        case "table":
          return `<table><thead><tr>${block.header.map((cell) => `<th>${inlineHtml(cell)}</th>`).join("")}</tr></thead><tbody>${block.rows
            .map((row) => `<tr>${row.map((cell) => `<td>${inlineHtml(cell)}</td>`).join("")}</tr>`)
            .join("")}</tbody></table>`;
      }
    })
    .join("\n");
}
