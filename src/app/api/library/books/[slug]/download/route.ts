import { NextResponse } from "next/server";
import { requireReader, visibleWhere } from "@/lib/library-auth";
import { bookHtml } from "@/lib/library-export";
import { loadLibraryFile } from "@/lib/library-file";
import { MAX_DOWNLOADS, slugify } from "@/lib/library";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** Download a book. Only admins, or a reader whose request an admin approved (time and count limited). */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const result = await requireReader();
  if ("error" in result) return result.error;
  const { reader } = result;
  const { slug } = await params;
  const book = await prisma.libraryBook.findFirst({
    where: { slug, ...visibleWhere(reader) },
    include: { chapters: { orderBy: { position: "asc" }, select: { title: true, part: true, body: true } } },
  });
  if (!book) return NextResponse.json({ error: "Book not found" }, { status: 404 });

  let use = "Library administration";
  if (reader.role !== "ADMIN") {
    const now = new Date();
    const approved = await prisma.libraryDownloadRequest.findFirst({
      where: {
        bookId: book.id,
        requesterId: reader.id,
        status: "APPROVED",
        downloadCount: { lt: MAX_DOWNLOADS },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: { reviewedAt: "desc" },
    });
    if (!approved) {
      return NextResponse.json({ error: "Ask for permission to download this book" }, { status: 403 });
    }
    // Count the download before sending, so a failed claim cannot be replayed past the limit.
    const claimed = await prisma.libraryDownloadRequest.updateMany({
      where: { id: approved.id, downloadCount: { lt: MAX_DOWNLOADS } },
      data: { downloadCount: { increment: 1 }, lastDownload: now },
    });
    if (claimed.count === 0) {
      return NextResponse.json({ error: "You have used all your downloads for this book" }, { status: 403 });
    }
    use = approved.intendedUse;
  }

  const base = slugify(book.title);
  if (book.kind === "PDF") {
    const body = book.fileUrl ? await loadLibraryFile(book.fileUrl) : null;
    if (!body) return NextResponse.json({ error: "Could not open this book" }, { status: 502 });
    return new Response(body as BodyInit, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${base}.pdf"`,
        "Cache-Control": "no-store, private",
      },
    });
  }
  const date = new Date().toISOString().slice(0, 10);
  const html = bookHtml(book, { name: reader.name, email: reader.email, use, date });
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="${base}-ztl-library.html"`,
      "Cache-Control": "no-store, private",
    },
  });
}
