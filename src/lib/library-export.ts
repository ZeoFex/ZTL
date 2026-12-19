import { blocksHtml, escapeHtml, parseMarkdown } from "@/lib/library-markdown";

type ExportBook = {
  title: string;
  subtitle: string | null;
  author: string | null;
  chapters: Array<{ title: string; part: string | null; body: string }>;
};

/**
 * One self-contained HTML file for an approved download. Every page carries
 * the reader's name, the date and the approved use, so copies can be traced.
 */
export function bookHtml(book: ExportBook, stamp: { name: string; email: string; use: string; date: string }) {
  const mark = `${stamp.name} · ${stamp.email} · ${stamp.date}`;
  let lastPart: string | null = null;
  const toc: string[] = [];
  const sections = book.chapters.map((chapter, index) => {
    const id = `ch-${index + 1}`;
    toc.push(`<li><a href="#${id}">${escapeHtml(chapter.title)}</a></li>`);
    const part =
      chapter.part && chapter.part !== lastPart ? `<p class="part">${escapeHtml(chapter.part)}</p>` : "";
    lastPart = chapter.part;
    return `<section id="${id}">${part}<h2>${escapeHtml(chapter.title)}</h2>${blocksHtml(parseMarkdown(chapter.body))}</section>`;
  });
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(book.title)}</title>
<style>
body{font-family:Arial,Helvetica,sans-serif;color:#1e293b;max-width:760px;margin:0 auto;padding:32px 20px;line-height:1.6}
h1{color:#161616;margin:0 0 4px}h2{color:#0071E3;border-bottom:1px solid #cbd5e1;padding-bottom:4px;margin-top:48px}
h3{color:#161616;margin-top:28px}h4{margin-top:20px}.sub{color:#64748b;margin:0 0 16px}
.part{text-transform:uppercase;letter-spacing:.08em;font-size:12px;color:#64748b;margin-top:56px}
aside{background:#eef6ff;border-left:4px solid #0071E3;padding:10px 14px;margin:16px 0;border-radius:6px}
table{border-collapse:collapse;width:100%;margin:16px 0;font-size:14px}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f5f5f7}
ul.check{list-style:none;padding-left:4px}a{color:#0071E3}
.licence{border:1px solid #cbd5e1;background:#f8fafc;padding:12px 14px;border-radius:8px;font-size:13px;color:#475569}
.mark{position:fixed;bottom:8px;right:12px;font-size:11px;color:#94a3b8}
@media print{.mark{position:fixed;bottom:0}}
</style></head><body>
<div class="mark">ZTL Library · ${escapeHtml(mark)}</div>
<h1>${escapeHtml(book.title)}</h1>
${book.subtitle ? `<p class="sub">${escapeHtml(book.subtitle)}</p>` : ""}
<p class="sub">${escapeHtml(book.author ?? "ZTL")} · ZTL Library</p>
<p class="licence">Downloaded with permission by <strong>${escapeHtml(stamp.name)}</strong> (${escapeHtml(stamp.email)}) on ${escapeHtml(stamp.date)}, for: ${escapeHtml(stamp.use)}. For this use only. Do not share, sell or republish.</p>
<h2>Contents</h2><ol>${toc.join("")}</ol>
${sections.join("\n")}
</body></html>
`;
}
