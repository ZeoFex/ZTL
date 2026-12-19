import { Prisma, type LibraryBookKind, type LibraryLevel } from "@/generated/prisma";
import builtInBooks from "@/content/library-books.json";
import { prisma } from "@/lib/prisma";

/** An approved download stays open this long, for this many downloads. */
export const DOWNLOAD_DAYS = 7;
export const MAX_DOWNLOADS = 3;
export const REQUEST_TEXT_MIN = 10;
export const REQUEST_TEXT_MAX = 1000;

export const LIBRARY_LEVELS: Array<{ value: LibraryLevel; label: string }> = [
  { value: "ALL", label: "All levels" },
  { value: "PRIMARY", label: "Primary" },
  { value: "JHS", label: "JHS / BECE" },
  { value: "SHS", label: "SHS / WASSCE" },
  { value: "TERTIARY", label: "Tertiary" },
];

export function levelLabel(level: LibraryLevel) {
  return LIBRARY_LEVELS.find((item) => item.value === level)?.label ?? level;
}

export function isLibraryLevel(value: unknown): value is LibraryLevel {
  return LIBRARY_LEVELS.some((item) => item.value === value);
}

type BuiltInBook = {
  slug: string;
  title: string;
  subtitle?: string;
  description: string;
  author?: string;
  level: LibraryLevel;
  subject: string;
  category: string;
  coverColor?: string;
  position?: number;
  hash: string;
  chapters: Array<{ slug: string; title: string; part: string | null; body: string; words: number }>;
};

function missingTable(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P2021" || error.code === "P2022")
  );
}

let syncing: Promise<void> | null = null;

/**
 * Keep the built-in books (content/library) in the database. Runs once per
 * server instance; a book is rewritten only when its content changed. A new
 * built-in book starts published; an admin can hide it later.
 */
export function syncBuiltInBooks(): Promise<void> {
  if (!syncing) {
    syncing = doSync().catch((error: unknown) => {
      syncing = null;
      if (missingTable(error)) return;
      console.error("[library] could not sync built-in books", error);
    });
  }
  return syncing;
}

async function doSync() {
  for (const book of builtInBooks as BuiltInBook[]) {
    const existing = await prisma.libraryBook.findUnique({
      where: { slug: book.slug },
      select: { id: true, contentHash: true },
    });
    if (existing?.contentHash === book.hash) continue;
    const data = {
      title: book.title,
      subtitle: book.subtitle ?? null,
      description: book.description,
      author: book.author ?? "ZTL",
      level: book.level,
      subject: book.subject,
      category: book.category,
      coverColor: book.coverColor ?? null,
      position: book.position ?? 100,
      kind: "CHAPTERS" as LibraryBookKind,
      builtIn: true,
      contentHash: book.hash,
    };
    await prisma.$transaction(async (tx) => {
      const row = existing
        ? await tx.libraryBook.update({ where: { id: existing.id }, data })
        : await tx.libraryBook.create({ data: { ...data, slug: book.slug, published: true } });
      await tx.libraryChapter.deleteMany({ where: { bookId: row.id } });
      await tx.libraryChapter.createMany({
        data: book.chapters.map((chapter, index) => ({
          bookId: row.id,
          position: index + 1,
          part: chapter.part,
          title: chapter.title,
          slug: chapter.slug,
          body: chapter.body,
          words: chapter.words,
        })),
      });
    });
  }
}

export type LibraryRequestView = {
  id: string;
  status: "PENDING" | "APPROVED" | "DECLINED";
  reviewNote: string | null;
  expiresAt: string | null;
  downloadsLeft: number;
  createdAt: string;
};

/** The viewer's latest request for a book, and whether it can be used now. */
export async function latestRequest(bookId: string, userId: string): Promise<LibraryRequestView | null> {
  const row = await prisma.libraryDownloadRequest.findFirst({
    where: { bookId, requesterId: userId },
    orderBy: { createdAt: "desc" },
  });
  if (!row) return null;
  return {
    id: row.id,
    status: row.status,
    reviewNote: row.reviewNote,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    downloadsLeft: Math.max(0, MAX_DOWNLOADS - row.downloadCount),
    createdAt: row.createdAt.toISOString(),
  };
}

export function requestUsable(view: LibraryRequestView | null, now = new Date()) {
  return Boolean(
    view &&
      view.status === "APPROVED" &&
      view.downloadsLeft > 0 &&
      (!view.expiresAt || new Date(view.expiresAt) > now)
  );
}

export function slugify(text: string) {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "book"
  );
}

export type LibraryReader = { id: string; role: string; name: string; email: string };

/** Students, tutors and admins can read. */
export function canRead(role: string | undefined | null) {
  return role === "STUDENT" || role === "TUTOR" || role === "ADMIN";
}
