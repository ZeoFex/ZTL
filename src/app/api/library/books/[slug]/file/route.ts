import { NextResponse } from "next/server";
import { requireReader, visibleWhere } from "@/lib/library-auth";
import { loadLibraryFile } from "@/lib/library-file";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** The PDF of an uploaded book, for reading inside ZTL only (drawn page by page, never offered as a file). */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const result = await requireReader();
  if ("error" in result) return result.error;
  const { slug } = await params;
  const book = await prisma.libraryBook.findFirst({
    where: { slug, kind: "PDF", ...visibleWhere(result.reader) },
    select: { fileUrl: true },
  });
  if (!book?.fileUrl) return NextResponse.json({ error: "Book not found" }, { status: 404 });
  const body = await loadLibraryFile(book.fileUrl);
  if (!body) return NextResponse.json({ error: "Could not open this book" }, { status: 502 });
  return new Response(body as BodyInit, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": "inline",
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
