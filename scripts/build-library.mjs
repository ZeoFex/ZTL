// Turns the built-in ZTL Library books in content/library/<slug>/ into one JSON
// file the app imports. Each chapter file starts with "part: <name>", a blank
// line, then "## <Chapter title>". Run: node scripts/build-library.mjs
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const root = path.join(process.cwd(), "content", "library");
const out = path.join(process.cwd(), "src", "content", "library-books.json");

const books = [];
for (const slug of readdirSync(root).sort()) {
  const dir = path.join(root, slug);
  let meta;
  try {
    meta = JSON.parse(readFileSync(path.join(dir, "book.json"), "utf8"));
  } catch {
    continue;
  }
  const chapters = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".md")).sort()) {
    const raw = readFileSync(path.join(dir, file), "utf8").replace(/\r\n/g, "\n");
    const lines = raw.split("\n");
    let part = null;
    if (/^part:\s*/i.test(lines[0] ?? "")) {
      part = lines.shift().replace(/^part:\s*/i, "").trim();
    }
    while (lines.length && !lines[0].trim()) lines.shift();
    const head = lines[0] ?? "";
    if (!head.startsWith("## ")) throw new Error(`${slug}/${file}: first heading must be "## Title"`);
    const title = head.slice(3).trim();
    const body = lines.slice(1).join("\n").trim();
    chapters.push({
      slug: file.replace(/^\d+-/, "").replace(/\.md$/, ""),
      title,
      part,
      body,
      words: body.split(/\s+/).filter(Boolean).length,
    });
  }
  const hash = createHash("sha256").update(JSON.stringify({ meta, chapters })).digest("hex").slice(0, 16);
  books.push({ slug, ...meta, chapters, hash });
}
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(books) + "\n");
console.log(`library: ${books.length} books, ${books.reduce((n, b) => n + b.chapters.length, 0)} chapters`);
