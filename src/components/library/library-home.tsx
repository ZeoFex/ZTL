"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, Clock, FileText, Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type BookCard = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string;
  author: string | null;
  level: string;
  levelLabel: string;
  subject: string;
  category: string;
  kind: "CHAPTERS" | "PDF";
  coverColor: string | null;
  published: boolean;
  chapterCount: number;
  minutes: number;
};

const LEVEL_FILTERS = [
  { value: "", label: "All" },
  { value: "JHS", label: "JHS / BECE" },
  { value: "SHS", label: "SHS / WASSCE" },
  { value: "PRIMARY", label: "Primary" },
  { value: "TERTIARY", label: "Tertiary" },
];

export function LibraryHome({ basePath }: { basePath: string }) {
  const [books, setBooks] = useState<BookCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [level, setLevel] = useState("");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/library/books", { cache: "no-store" })
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as { books?: BookCard[]; error?: string };
        if (!res.ok) throw new Error(json.error || "Could not load the library");
        if (!cancelled) setBooks(json.books ?? []);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the library");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const categories = useMemo(
    () => [...new Set((books ?? []).map((book) => book.category))].sort(),
    [books]
  );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (books ?? []).filter(
      (book) =>
        (!level || book.level === level || book.level === "ALL") &&
        (!category || book.category === category) &&
        (!q ||
          [book.title, book.subtitle, book.description, book.subject, book.category]
            .join(" ")
            .toLowerCase()
            .includes(q))
    );
  }, [books, category, level, query]);

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-sky-600 via-sky-700 to-indigo-800 px-5 py-6 text-white sm:px-8 sm:py-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-100">ZTL Library</p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Read, revise and get exam-ready</h1>
        <p className="mt-2 max-w-2xl text-sm text-sky-50 sm:text-base">
          Study guides built from WAEC examiners&apos; reports, proven study methods, and more books by level and
          subject. Read anytime here. Downloads need permission.
        </p>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {LEVEL_FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setLevel(item.value)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm font-medium",
                level === item.value
                  ? "border-sky-600 bg-sky-600 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              )}
              aria-pressed={level === item.value}
            >
              {item.label}
            </button>
          ))}
          {categories.length > 1 && (
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-600"
              aria-label="Category"
            >
              <option value="">All categories</option>
              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search books"
            className="pl-9"
            data-no-emoji
          />
        </div>
      </div>

      {error ? (
        <p className="rounded-2xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">{error}</p>
      ) : books === null ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-sky-500" />
        </div>
      ) : shown.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
          No books match. Try another level or search.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((book) => (
            <Link
              key={book.id}
              href={`${basePath}/${book.slug}`}
              className="group flex overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div
                className="relative flex w-24 shrink-0 flex-col justify-between p-3 text-white sm:w-28"
                style={{ background: book.coverColor ?? "#0f172a" }}
              >
                <BookOpen className="h-5 w-5 opacity-80" />
                <p className="text-[11px] font-semibold uppercase leading-tight tracking-wide opacity-90">
                  {book.levelLabel}
                </p>
                <span className="absolute inset-y-0 left-1.5 w-px bg-white/30" aria-hidden />
              </div>
              <div className="flex min-w-0 flex-1 flex-col p-4">
                <p className="text-xs font-medium text-sky-700">
                  {book.category} · {book.subject}
                </p>
                <h3 className="mt-1 line-clamp-2 font-bold text-slate-900 group-hover:text-sky-800">{book.title}</h3>
                <p className="mt-1 line-clamp-3 text-sm text-slate-500">{book.description}</p>
                <div className="mt-auto flex items-center gap-3 pt-3 text-xs text-slate-500">
                  {book.kind === "PDF" ? (
                    <span className="flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5" /> PDF book
                    </span>
                  ) : (
                    <>
                      <span>{book.chapterCount} chapters</span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> about {Math.max(1, Math.round(book.minutes / 60))} h read
                      </span>
                    </>
                  )}
                  {!book.published && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800">Hidden</span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
