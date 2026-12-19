import { NextResponse } from "next/server";
import { requireReader, visibleWhere } from "@/lib/library-auth";
import { latestRequest, levelLabel, requestUsable } from "@/lib/library";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const result = await requireReader();
  if ("error" in result) return result.error;
  const { reader } = result;
  const { slug } = await params;
  const book = await prisma.libraryBook.findFirst({
    where: { slug, ...visibleWhere(reader) },
    include: {
      chapters: {
        orderBy: { position: "asc" },
        select: { slug: true, title: true, part: true, words: true, position: true },
      },
    },
  });
  if (!book) return NextResponse.json({ error: "Book not found" }, { status: 404 });
  const request = reader.role === "ADMIN" ? null : await latestRequest(book.id, reader.id);
  return NextResponse.json(
    {
      book: {
        id: book.id,
        slug: book.slug,
        title: book.title,
        subtitle: book.subtitle,
        description: book.description,
        author: book.author,
        level: book.level,
        levelLabel: levelLabel(book.level),
        subject: book.subject,
        category: book.category,
        kind: book.kind,
        coverColor: book.coverColor,
        published: book.published,
        chapters: book.chapters,
      },
      viewer: { name: reader.name, email: reader.email, role: reader.role },
      request,
      canDownload: reader.role === "ADMIN" || requestUsable(request),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
