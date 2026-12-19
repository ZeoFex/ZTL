"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Hourglass,
  ListOrdered,
  Loader2,
  Lock,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { LibraryMarkdown } from "@/components/library/markdown";
import { PdfBook } from "@/components/library/pdf-book";
import { ProtectedView } from "@/components/library/protected-view";
import { parseMarkdown } from "@/lib/library-markdown";
import { cn } from "@/lib/utils";

type ChapterInfo = { slug: string; title: string; part: string | null; words: number; position: number };
type RequestView = {
  id: string;
  status: "PENDING" | "APPROVED" | "DECLINED";
  reviewNote: string | null;
  expiresAt: string | null;
  downloadsLeft: number;
  createdAt: string;
};
type BookView = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string;
  author: string | null;
  levelLabel: string;
  subject: string;
  category: string;
  kind: "CHAPTERS" | "PDF";
  coverColor: string | null;
  published: boolean;
  chapters: ChapterInfo[];
};
type BookResponse = {
  book: BookView;
  viewer: { name: string; email: string; role: string };
  request: RequestView | null;
  canDownload: boolean;
};

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

const progressKey = (slug: string) => `ztl-library:${slug}`;

export function BookReader({ slug, basePath }: { slug: string; basePath: string }) {
  const [data, setData] = useState<BookResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chapterSlug, setChapterSlug] = useState<string | null>(null);
  const [chapter, setChapter] = useState<{ slug: string; title: string; body: string } | null>(null);
  const [chapterLoading, setChapterLoading] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/library/books/${encodeURIComponent(slug)}`, { cache: "no-store" });
    const json = (await res.json().catch(() => ({}))) as BookResponse & { error?: string };
    if (!res.ok) throw new Error(json.error || "Could not open this book");
    setData(json);
    return json;
  }, [slug]);

  useEffect(() => {
    load()
      .then((json) => {
        const fromUrl = new URLSearchParams(window.location.search).get("c");
        let saved: string | null = null;
        try {
          saved = window.localStorage.getItem(progressKey(slug));
        } catch {
          /* private browsing */
        }
        const slugs = json.book.chapters.map((c) => c.slug);
        const pick = [fromUrl, saved].find((s) => s && slugs.includes(s)) ?? slugs[0] ?? null;
        setChapterSlug(pick);
      })
      .catch((e: unknown) => setError(errorText(e, "Could not open this book")));
  }, [load, slug]);

  useEffect(() => {
    if (!chapterSlug || data?.book.kind !== "CHAPTERS") return;
    let cancelled = false;
    setChapterLoading(true);
    fetch(`/api/library/books/${encodeURIComponent(slug)}/chapters/${encodeURIComponent(chapterSlug)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as {
          chapter?: { slug: string; title: string; body: string };
          error?: string;
        };
        if (!res.ok || !json.chapter) throw new Error(json.error || "Could not open this chapter");
        if (cancelled) return;
        setChapter(json.chapter);
        try {
          window.localStorage.setItem(progressKey(slug), chapterSlug);
        } catch {
          /* private browsing */
        }
        const url = new URL(window.location.href);
        url.searchParams.set("c", chapterSlug);
        window.history.replaceState(null, "", url.toString());
      })
      .catch((e: unknown) => {
        if (!cancelled) toast.error(errorText(e, "Could not open this chapter"));
      })
      .finally(() => {
        if (!cancelled) setChapterLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [chapterSlug, data?.book.kind, slug]);

  const blocks = useMemo(() => (chapter ? parseMarkdown(chapter.body) : []), [chapter]);
  const chapters = data?.book.chapters ?? [];
  const index = chapters.findIndex((c) => c.slug === chapterSlug);
  const prev = index > 0 ? chapters[index - 1] : null;
  const next = index >= 0 && index < chapters.length - 1 ? chapters[index + 1] : null;
  const part = index >= 0 ? chapters[index].part : null;

  const go = (target: string) => {
    setChapterSlug(target);
    setTocOpen(false);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  if (error) {
    return (
      <div className="space-y-4">
        <BackLink basePath={basePath} />
        <p className="rounded-2xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">{error}</p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-sky-500" />
      </div>
    );
  }

  const { book, viewer } = data;
  const toc = (
    <nav aria-label="Chapters" className="space-y-3 text-sm">
      {groupByPart(chapters).map((group, g) => (
        <div key={g}>
          {group.part && (
            <p className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{group.part}</p>
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => (
              <li key={item.slug}>
                <button
                  type="button"
                  onClick={() => go(item.slug)}
                  className={cn(
                    "w-full rounded-lg px-2 py-1.5 text-left leading-snug",
                    item.slug === chapterSlug ? "bg-sky-50 font-semibold text-sky-800" : "text-slate-600 hover:bg-slate-50"
                  )}
                  aria-current={item.slug === chapterSlug ? "page" : undefined}
                >
                  {item.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="space-y-5" ref={topRef}>
      <BackLink basePath={basePath} />

      <header className="flex flex-col gap-4 overflow-hidden rounded-3xl border border-slate-200 bg-white sm:flex-row">
        <div className="h-3 shrink-0 sm:h-auto sm:w-3" style={{ background: book.coverColor ?? "#0f172a" }} />
        <div className="flex-1 space-y-2 p-4 sm:py-5 sm:pr-5">
          <p className="text-xs font-medium text-sky-700">
            {book.category} · {book.subject} · {book.levelLabel}
          </p>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{book.title}</h1>
          {book.subtitle && <p className="text-sm text-slate-500">{book.subtitle}</p>}
          <p className="text-sm text-slate-600">{book.description}</p>
          {!book.published && (
            <p className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
              Hidden from students and tutors
            </p>
          )}
        </div>
        <div className="flex flex-col justify-center gap-2 border-t border-slate-100 p-4 sm:w-64 sm:border-l sm:border-t-0">
          <DownloadPanel data={data} onAsk={() => setRequestOpen(true)} onDownloaded={() => void load()} />
        </div>
      </header>

      {book.kind === "PDF" ? (
        <ProtectedView reader={viewer}>
          <PdfBook slug={book.slug} />
        </ProtectedView>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="hidden lg:block">
            <div className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3">
              {toc}
            </div>
          </aside>

          <div className="min-w-0 space-y-4">
            <div className="lg:hidden">
              <Button type="button" variant="outline" className="w-full justify-start" onClick={() => setTocOpen(true)}>
                <ListOrdered className="mr-2 h-4 w-4" />
                Chapters ({index + 1} of {chapters.length})
              </Button>
            </div>

            <article className="rounded-2xl border border-slate-200 bg-white px-4 py-6 sm:px-8 sm:py-8">
              <ProtectedView reader={viewer}>
                {part && <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{part}</p>}
                <h2 className="mb-5 mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
                  {chapter?.title ?? chapters[index]?.title}
                </h2>
                {chapterLoading && !chapter ? (
                  <div className="flex justify-center py-16">
                    <Loader2 className="h-6 w-6 animate-spin text-sky-500" />
                  </div>
                ) : (
                  <div className={chapterLoading ? "opacity-50" : undefined}>
                    <LibraryMarkdown blocks={blocks} />
                  </div>
                )}
              </ProtectedView>
            </article>

            <div className="flex items-center justify-between gap-3">
              {prev ? (
                <Button type="button" variant="outline" onClick={() => go(prev.slug)} className="max-w-[48%]">
                  <ChevronLeft className="mr-1 h-4 w-4 shrink-0" />
                  <span className="truncate">{prev.title}</span>
                </Button>
              ) : (
                <span />
              )}
              {next && (
                <Button type="button" onClick={() => go(next.slug)} className="max-w-[48%]">
                  <span className="truncate">{next.title}</span>
                  <ChevronRight className="ml-1 h-4 w-4 shrink-0" />
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      <Dialog open={tocOpen} onOpenChange={setTocOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Chapters</DialogTitle>
            <DialogDescription>{book.title}</DialogDescription>
          </DialogHeader>
          {toc}
        </DialogContent>
      </Dialog>

      <RequestDialog
        slug={book.slug}
        title={book.title}
        open={requestOpen}
        onOpenChange={setRequestOpen}
        onSent={() => void load()}
      />
    </div>
  );
}

function BackLink({ basePath }: { basePath: string }) {
  return (
    <Link href={basePath} className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900">
      <ArrowLeft className="h-4 w-4" /> Back to the library
    </Link>
  );
}

function groupByPart(chapters: ChapterInfo[]) {
  const groups: Array<{ part: string | null; items: ChapterInfo[] }> = [];
  for (const chapter of chapters) {
    const last = groups[groups.length - 1];
    if (last && last.part === chapter.part) last.items.push(chapter);
    else groups.push({ part: chapter.part, items: [chapter] });
  }
  return groups;
}

function DownloadPanel({
  data,
  onAsk,
  onDownloaded,
}: {
  data: BookResponse;
  onAsk: () => void;
  onDownloaded: () => void;
}) {
  const { request, canDownload, book, viewer } = data;
  const download = () => {
    const link = document.createElement("a");
    link.href = `/api/library/books/${encodeURIComponent(book.slug)}/download`;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(onDownloaded, 1500);
  };

  if (canDownload) {
    return (
      <>
        <Button type="button" onClick={download}>
          <Download className="mr-2 h-4 w-4" /> Download
        </Button>
        <p className="text-xs text-slate-500">
          {viewer.role === "ADMIN"
            ? "Admins can download any book."
            : `Approved${request?.expiresAt ? ` until ${new Date(request.expiresAt).toLocaleDateString()}` : ""}. ${request?.downloadsLeft ?? 0} download${request?.downloadsLeft === 1 ? "" : "s"} left. Your name is printed on every copy.`}
        </p>
      </>
    );
  }
  if (request?.status === "PENDING") {
    return (
      <p className="flex items-start gap-2 text-sm text-slate-600">
        <Hourglass className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
        Download requested. An admin will review it.
      </p>
    );
  }
  return (
    <>
      {request?.status === "DECLINED" && (
        <p className="flex items-start gap-2 text-xs text-slate-600">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
          Your last request was declined{request.reviewNote ? `: ${request.reviewNote}` : "."}
        </p>
      )}
      {request?.status === "APPROVED" && (
        <p className="text-xs text-slate-500">Your last download permission has ended.</p>
      )}
      <Button type="button" variant="outline" onClick={onAsk}>
        <Lock className="mr-2 h-4 w-4" /> Ask to download
      </Button>
      <p className="text-xs text-slate-500">Read here any time. Downloads need permission.</p>
    </>
  );
}

function RequestDialog({
  slug,
  title,
  open,
  onOpenChange,
  onSent,
}: {
  slug: string;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSent: () => void;
}) {
  const [reason, setReason] = useState("");
  const [use, setUse] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = reason.trim().length >= 10 && use.trim().length >= 10;

  const send = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/library/books/${encodeURIComponent(slug)}/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, intendedUse: use }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Could not send your request");
      toast.success("Request sent. We'll let you know when it is reviewed.");
      setReason("");
      setUse("");
      onOpenChange(false);
      onSent();
    } catch (e) {
      toast.error(errorText(e, "Could not send your request"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Ask to download</DialogTitle>
          <DialogDescription>
            {title}. An admin reviews every request. If approved, your copy carries your name and the use you give
            here.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="lib-reason">Why do you need a copy?</Label>
            <Textarea
              id="lib-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="For example: I have no data at home and want to revise offline."
              maxLength={1000}
              rows={3}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lib-use">How will you use it?</Label>
            <Textarea
              id="lib-use"
              value={use}
              onChange={(event) => setUse(event.target.value)}
              placeholder="For example: personal revision for WASSCE 2027, not shared with anyone."
              maxLength={1000}
              rows={3}
            />
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={() => void send()} disabled={!ready || busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Send request
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
