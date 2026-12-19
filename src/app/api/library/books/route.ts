import { NextResponse } from "next/server";
import { requireReader, visibleWhere } from "@/lib/library-auth";
import { levelLabel } from "@/lib/library";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await requireReader();
  if ("error" in result) return result.error;
  const { reader } = result;
  const books = await prisma.libraryBook.findMany({
    where: visibleWhere(reader),
    orderBy: [{ position: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      subtitle: true,
      description: true,
      author: true,
      level: true,
      subject: true,
      category: true,
      kind: true,
      coverColor: true,
      pageCount: true,
      published: true,
      updatedAt: true,
      chapters: { select: { words: true } },
    },
  });
  return NextResponse.json(
    {
      books: books.map(({ chapters, ...book }) => ({
        ...book,
        levelLabel: levelLabel(book.level),
        chapterCount: chapters.length,
        minutes: Math.max(1, Math.round(chapters.reduce((sum, c) => sum + c.words, 0) / 200)),
        updatedAt: book.updatedAt.toISOString(),
      })),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
