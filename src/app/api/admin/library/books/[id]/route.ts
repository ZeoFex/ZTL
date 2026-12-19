import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { isLibraryLevel } from "@/lib/library";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  published: z.boolean().optional(),
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  subject: z.string().trim().min(2).max(80).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  level: z.string().refine(isLibraryLevel).optional(),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const result = await requireSuperAdmin();
  if ("error" in result) return result.error;
  const { id } = await params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const book = await prisma.libraryBook.findUnique({ where: { id }, select: { builtIn: true } });
  if (!book) return NextResponse.json({ error: "Book not found" }, { status: 404 });
  // Built-in books take their text from the code; only publishing is changed here.
  const data = book.builtIn ? { published: parsed.data.published } : { ...parsed.data, level: parsed.data.level as never };
  await prisma.libraryBook.update({ where: { id }, data });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const result = await requireSuperAdmin();
  if ("error" in result) return result.error;
  const { id } = await params;
  const book = await prisma.libraryBook.findUnique({ where: { id }, select: { builtIn: true } });
  if (!book) return NextResponse.json({ error: "Book not found" }, { status: 404 });
  if (book.builtIn) {
    return NextResponse.json({ error: "Built-in books can be hidden but not deleted" }, { status: 400 });
  }
  await prisma.libraryBook.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
