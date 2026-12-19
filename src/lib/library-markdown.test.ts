import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { blocksHtml, parseInline, parseMarkdown, plainText } from "./library-markdown";

test("inline: bold, italic, links; unsafe links stay text", () => {
  const nodes = parseInline("Read **past questions** and *the report* at [WAEC](https://waecgh.org) or [x](javascript:alert(1))");
  assert.equal(nodes[1].type, "bold");
  assert.equal(nodes[3].type, "italic");
  assert.equal(nodes[5].type, "link");
  assert.match(plainText(nodes), /\[x\]\(javascript:alert\(1\)\)$/);
});

test("blocks: headings, lists, checklists, tables, tips, paragraphs", () => {
  const blocks = parseMarkdown(
    [
      "### Topics",
      "- one",
      "- two",
      "",
      "- [ ] fractions",
      "- [ ] indices",
      "",
      "1. first",
      "2. second",
      "",
      "| Paper | Time |",
      "|---|---|",
      "| 1 | 1 h |",
      "",
      "> **Tip:** read the question",
      "",
      "A paragraph",
      "that wraps.",
    ].join("\n")
  );
  assert.deepEqual(
    blocks.map((b) => b.type),
    ["heading", "list", "checklist", "list", "table", "tip", "paragraph"]
  );
  const table = blocks[4];
  assert.ok(table.type === "table" && table.rows.length === 1 && table.header.length === 2);
  const para = blocks[6];
  assert.ok(para.type === "paragraph" && plainText(para.text) === "A paragraph that wraps.");
});

test("html export escapes book text", () => {
  const html = blocksHtml(parseMarkdown("Use <script>alert(1)</script> & \"quotes\""));
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;"));
});

test("every built-in chapter parses into blocks", () => {
  const books = JSON.parse(readFileSync("src/content/library-books.json", "utf8")) as Array<{
    slug: string;
    chapters: Array<{ slug: string; body: string }>;
  }>;
  assert.ok(books.length >= 3);
  for (const book of books) {
    for (const chapter of book.chapters) {
      const blocks = parseMarkdown(chapter.body);
      assert.ok(blocks.length > 3, `${book.slug}/${chapter.slug} is nearly empty`);
    }
  }
});
