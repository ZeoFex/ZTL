import { NextResponse } from "next/server";
import { requireReader, visibleWhere } from "@/lib/library-auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; chapter: string }> }
) {
  const result = await requireReader();
  if ("error" in result) return result.error;
  const { slug, chapter } = await params;
  const row = await prisma.libraryChapter.findFirst({
    where: { slug: chapter, book: { slug, ...visibleWhere(result.reader) } },
    select: { slug: true, title: true, part: true, body: true, position: true },
  });
  if (!row) return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
  return NextResponse.json({ chapter: row }, { headers: { "Cache-Control": "no-store, private" } });
}
