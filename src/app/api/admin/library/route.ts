import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { displayUserName } from "@/lib/portal-data";
import { isLibraryLevel, levelLabel, slugify, syncBuiltInBooks } from "@/lib/library";
import { prisma } from "@/lib/prisma";
import { saveUploadedFile } from "@/lib/upload-document";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await requireSuperAdmin();
  if ("error" in result) return result.error;
  await syncBuiltInBooks();
  const [books, requests] = await Promise.all([
    prisma.libraryBook.findMany({
      orderBy: [{ position: "asc" }, { createdAt: "desc" }],
      include: { _count: { select: { chapters: true, requests: true } } },
    }),
    prisma.libraryDownloadRequest.findMany({
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 200,
      include: {
        book: { select: { title: true, slug: true } },
        requester: { select: { id: true, email: true, name: true, firstName: true, lastName: true, role: true } },
      },
    }),
  ]);
  return NextResponse.json(
    {
      books: books.map((book) => ({
        id: book.id,
        slug: book.slug,
        title: book.title,
        subject: book.subject,
        category: book.category,
        level: book.level,
        levelLabel: levelLabel(book.level),
        kind: book.kind,
        builtIn: book.builtIn,
        published: book.published,
        chapters: book._count.chapters,
        requests: book._count.requests,
        fileSizeBytes: book.fileSizeBytes,
      })),
      requests: requests.map((row) => ({
        id: row.id,
        status: row.status,
        reason: row.reason,
        intendedUse: row.intendedUse,
        reviewNote: row.reviewNote,
        createdAt: row.createdAt.toISOString(),
        reviewedAt: row.reviewedAt?.toISOString() ?? null,
        expiresAt: row.expiresAt?.toISOString() ?? null,
        downloadCount: row.downloadCount,
        book: row.book,
        requester: {
          name: displayUserName(row.requester),
          email: row.requester.email,
          role: row.requester.role,
        },
      })),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

const meta = z.object({
  title: z.string().trim().min(2).max(160),
  subtitle: z.string().trim().max(200).optional().default(""),
  description: z.string().trim().min(10).max(2000),
  author: z.string().trim().max(120).optional().default(""),
  level: z.string().refine(isLibraryLevel, "Choose a level"),
  subject: z.string().trim().min(2).max(80),
  category: z.string().trim().min(2).max(80),
  published: z.boolean().optional().default(false),
});

function cloudinaryLibraryUrl(value: unknown) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    const cloud = process.env.CLOUDINARY_CLOUD_NAME;
    if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com") return null;
    if (cloud && !url.pathname.startsWith(`/${cloud}/`)) return null;
    if (!url.pathname.includes("/ztl/library/")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

async function uniqueSlug(title: string) {
  const base = slugify(title);
  let slug = base;
  for (let n = 2; await prisma.libraryBook.findUnique({ where: { slug }, select: { id: true } }); n++) {
    slug = `${base}-${n}`;
  }
  return slug;
}

/**
 * Add a PDF book. With storage configured the browser uploads the file first and
 * sends its address (JSON); without it (local setups) the file comes as form data.
 */
export async function POST(request: Request) {
  const result = await requireSuperAdmin();
  if ("error" in result) return result.error;
  const adminId = result.session.user?.id ?? null;

  let fields: Record<string, unknown>;
  let fileUrl: string | null = null;
  let fileName = "book.pdf";
  let fileSizeBytes = 0;
  try {
    if ((request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return NextResponse.json({ error: "Choose a PDF" }, { status: 400 });
      if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
        return NextResponse.json({ error: "Books must be PDF files" }, { status: 400 });
      }
      fileUrl = await saveUploadedFile(file, "library", 10);
      fileName = file.name || fileName;
      fileSizeBytes = file.size;
      fields = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string"));
      fields.published = fields.published === "true";
    } else {
      const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
      if (!body) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
      fileUrl = cloudinaryLibraryUrl(body.fileUrl);
      if (!fileUrl) return NextResponse.json({ error: "Upload the PDF first" }, { status: 400 });
      fileName = typeof body.fileName === "string" ? body.fileName.slice(0, 200) : fileName;
      fileSizeBytes = typeof body.fileSizeBytes === "number" ? Math.max(0, Math.round(body.fileSizeBytes)) : 0;
      fields = body;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not upload the book";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const parsed = meta.safeParse(fields);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the book details" }, { status: 400 });
  }
  const data = parsed.data;
  const book = await prisma.libraryBook.create({
    data: {
      slug: await uniqueSlug(data.title),
      title: data.title,
      subtitle: data.subtitle || null,
      description: data.description,
      author: data.author || null,
      level: data.level as never,
      subject: data.subject,
      category: data.category,
      kind: "PDF",
      fileUrl,
      fileName,
      fileSizeBytes,
      published: data.published,
      createdById: adminId,
    },
    select: { id: true, slug: true },
  });
  return NextResponse.json({ book });
}
