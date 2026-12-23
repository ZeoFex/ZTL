import { NextResponse } from "next/server";
import { z } from "zod";
import { requireReader } from "@/lib/library-auth";
import { latestRequest, REQUEST_TEXT_MAX, REQUEST_TEXT_MIN, requestUsable } from "@/lib/library";
import { sendReceivedEmail } from "@/lib/email/received";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const schema = z.object({
  reason: z.string().trim().min(REQUEST_TEXT_MIN, "Tell us a little more about why you need it").max(REQUEST_TEXT_MAX),
  intendedUse: z
    .string()
    .trim()
    .min(REQUEST_TEXT_MIN, "Tell us a little more about how you will use it")
    .max(REQUEST_TEXT_MAX),
});

/** Ask an admin for permission to download a book, with a reason and the intended use. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const result = await requireReader();
  if ("error" in result) return result.error;
  const { reader } = result;
  if (reader.role === "ADMIN") {
    return NextResponse.json({ error: "Admins can download without a request" }, { status: 400 });
  }
  const { slug } = await params;
  const book = await prisma.libraryBook.findFirst({ where: { slug, published: true }, select: { id: true, title: true } });
  if (!book) return NextResponse.json({ error: "Book not found" }, { status: 404 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Fill in both boxes" }, { status: 400 });
  }
  const current = await latestRequest(book.id, reader.id);
  if (current?.status === "PENDING") {
    return NextResponse.json({ error: "Your request is already waiting for review" }, { status: 409 });
  }
  if (requestUsable(current)) {
    return NextResponse.json({ error: "You can already download this book" }, { status: 409 });
  }
  await prisma.libraryDownloadRequest.create({
    data: {
      bookId: book.id,
      requesterId: reader.id,
      reason: parsed.data.reason,
      intendedUse: parsed.data.intendedUse,
    },
  });
  await sendReceivedEmail({
    to: reader.email,
    name: reader.name,
    item: {
      kind: "library-download",
      bookTitle: book.title,
      reason: parsed.data.reason,
      intendedUse: parsed.data.intendedUse,
    },
  });
  return NextResponse.json({ request: await latestRequest(book.id, reader.id) });
}
