"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, Check, Eye, EyeOff, Loader2, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { AdminPageHeader } from "@/components/layout/admin-page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type AdminBook = {
  id: string;
  slug: string;
  title: string;
  subject: string;
  category: string;
  levelLabel: string;
  kind: "CHAPTERS" | "PDF";
  builtIn: boolean;
  published: boolean;
  chapters: number;
  requests: number;
};

type AdminRequest = {
  id: string;
  status: "PENDING" | "APPROVED" | "DECLINED";
  reason: string;
  intendedUse: string;
  reviewNote: string | null;
  createdAt: string;
  expiresAt: string | null;
  downloadCount: number;
  book: { title: string; slug: string };
  requester: { name: string; email: string; role: string };
};

const LEVELS = [
  { value: "ALL", label: "All levels" },
  { value: "PRIMARY", label: "Primary" },
  { value: "JHS", label: "JHS / BECE" },
  { value: "SHS", label: "SHS / WASSCE" },
  { value: "TERTIARY", label: "Tertiary" },
];

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export default function AdminLibraryPage() {
  const [books, setBooks] = useState<AdminBook[] | null>(null);
  const [requests, setRequests] = useState<AdminRequest[]>([]);
  const [tab, setTab] = useState<"requests" | "books" | "upload">("requests");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/library", { cache: "no-store" });
    const json = (await res.json().catch(() => ({}))) as {
      books?: AdminBook[];
      requests?: AdminRequest[];
      error?: string;
    };
    if (!res.ok) throw new Error(json.error || "Could not load the library");
    setBooks(json.books ?? []);
    setRequests(json.requests ?? []);
  }, []);

  useEffect(() => {
    void load().catch((e: unknown) => toast.error(errorText(e, "Could not load the library")));
  }, [load]);

  const pending = requests.filter((r) => r.status === "PENDING").length;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="ZTL Library"
        description="Books students and tutors read on ZTL. Nothing downloads unless you approve a request here."
      />

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["requests", `Download requests${pending ? ` (${pending})` : ""}`],
            ["books", "Books"],
            ["upload", "Add a book"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm font-medium",
              tab === key ? "border-sky-600 bg-sky-600 text-white" : "border-slate-200 bg-white text-slate-600"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {books === null ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-sky-500" />
        </div>
      ) : tab === "requests" ? (
        <RequestList requests={requests} onChange={() => void load()} />
      ) : tab === "books" ? (
        <BookList books={books} onChange={() => void load()} />
      ) : (
        <UploadForm
          onDone={() => {
            setTab("books");
            void load();
          }}
        />
      )}
    </div>
  );
}

function RequestList({ requests, onChange }: { requests: AdminRequest[]; onChange: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [days, setDays] = useState<Record<string, string>>({});

  const review = async (id: string, action: "approve" | "decline") => {
    setBusy(id);
    try {
      const res = await fetch(`/api/admin/library/requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          note: notes[id] || undefined,
          days: action === "approve" ? Number(days[id] || 7) : undefined,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Could not save");
      toast.success(action === "approve" ? "Approved" : "Declined");
      onChange();
    } catch (e) {
      toast.error(errorText(e, "Could not save"));
    } finally {
      setBusy(null);
    }
  };

  if (requests.length === 0) {
    return (
      <p className="rounded-2xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
        No download requests yet.
      </p>
    );
  }
  return (
    <div className="space-y-3">
      {requests.map((row) => (
        <div key={row.id} className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-slate-900">{row.book.title}</p>
              <p className="text-sm text-slate-500">
                {row.requester.name} · {row.requester.email} · {row.requester.role.toLowerCase()} ·{" "}
                {new Date(row.createdAt).toLocaleString()}
              </p>
            </div>
            <Badge
              variant="outline"
              className={cn(
                row.status === "PENDING" && "border-amber-300 bg-amber-50 text-amber-800",
                row.status === "APPROVED" && "border-emerald-300 bg-emerald-50 text-emerald-800",
                row.status === "DECLINED" && "border-red-200 bg-red-50 text-red-700"
              )}
            >
              {row.status.toLowerCase()}
            </Badge>
          </div>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-medium text-slate-700">Reason</dt>
              <dd className="whitespace-pre-wrap text-slate-600">{row.reason}</dd>
            </div>
            <div>
              <dt className="font-medium text-slate-700">Intended use</dt>
              <dd className="whitespace-pre-wrap text-slate-600">{row.intendedUse}</dd>
            </div>
          </dl>
          {row.status === "PENDING" ? (
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1">
                <Label className="text-xs" htmlFor={`note-${row.id}`}>
                  Note to the reader (optional)
                </Label>
                <Input
                  id={`note-${row.id}`}
                  value={notes[row.id] ?? ""}
                  onChange={(e) => setNotes((n) => ({ ...n, [row.id]: e.target.value }))}
                  maxLength={500}
                />
              </div>
              <div className="w-28 space-y-1">
                <Label className="text-xs" htmlFor={`days-${row.id}`}>
                  Days allowed
                </Label>
                <Input
                  id={`days-${row.id}`}
                  type="number"
                  min={1}
                  max={90}
                  value={days[row.id] ?? "7"}
                  onChange={(e) => setDays((d) => ({ ...d, [row.id]: e.target.value }))}
                  data-no-emoji
                />
              </div>
              <Button type="button" disabled={busy === row.id} onClick={() => void review(row.id, "approve")}>
                <Check className="mr-1 h-4 w-4" /> Approve
              </Button>
              <Button type="button" variant="outline" disabled={busy === row.id} onClick={() => void review(row.id, "decline")}>
                <X className="mr-1 h-4 w-4" /> Decline
              </Button>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">
              {row.status === "APPROVED"
                ? `Open until ${row.expiresAt ? new Date(row.expiresAt).toLocaleDateString() : "no end date"} · downloaded ${row.downloadCount} of 3 times`
                : "Declined"}
              {row.reviewNote ? ` · Note: ${row.reviewNote}` : ""}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

function BookList({ books, onChange }: { books: AdminBook[]; onChange: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);

  const update = async (id: string, init: RequestInit, done: string) => {
    setBusy(id);
    try {
      const res = await fetch(`/api/admin/library/books/${id}`, init);
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Could not save");
      toast.success(done);
      onChange();
    } catch (e) {
      toast.error(errorText(e, "Could not save"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <ul className="divide-y divide-slate-100">
        {books.map((book) => (
          <li key={book.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <BookOpen className="hidden h-5 w-5 shrink-0 text-sky-600 sm:block" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-slate-900">{book.title}</p>
              <p className="text-sm text-slate-500">
                {book.levelLabel} · {book.category} · {book.subject} ·{" "}
                {book.kind === "PDF" ? "PDF" : `${book.chapters} chapters`}
                {book.builtIn ? " · written by ZTL" : ""} · {book.requests} requests
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href={`/admin/library/${book.slug}`}>Read</Link>
              </Button>
              <Button
                type="button"
                size="sm"
                variant={book.published ? "outline" : "default"}
                disabled={busy === book.id}
                onClick={() =>
                  void update(
                    book.id,
                    {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ published: !book.published }),
                    },
                    book.published ? "Hidden" : "Published"
                  )
                }
              >
                {book.published ? <EyeOff className="mr-1 h-4 w-4" /> : <Eye className="mr-1 h-4 w-4" />}
                {book.published ? "Hide" : "Publish"}
              </Button>
              {!book.builtIn && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy === book.id}
                  onClick={() => {
                    if (window.confirm(`Delete "${book.title}"? This cannot be undone.`)) {
                      void update(book.id, { method: "DELETE" }, "Deleted");
                    }
                  }}
                  aria-label={`Delete ${book.title}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function UploadForm({ onDone }: { onDone: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    title: "",
    subtitle: "",
    description: "",
    author: "",
    level: "SHS",
    subject: "",
    category: "Textbook",
    published: true,
  });
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string | boolean) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async () => {
    if (!file) {
      toast.error("Choose a PDF");
      return;
    }
    setBusy(true);
    try {
      const sigRes = await fetch("/api/admin/library/upload-signature", { cache: "no-store" });
      const sig = (await sigRes.json().catch(() => ({}))) as {
        direct?: boolean;
        cloudName?: string;
        apiKey?: string;
        timestamp?: number;
        signature?: string;
        folder?: string;
        error?: string;
      };
      if (!sigRes.ok) throw new Error(sig.error || "Could not start the upload");
      let res: Response;
      if (sig.direct && sig.cloudName && sig.apiKey && sig.signature && sig.timestamp && sig.folder) {
        const upload = new FormData();
        upload.append("file", file);
        upload.append("api_key", sig.apiKey);
        upload.append("timestamp", String(sig.timestamp));
        upload.append("signature", sig.signature);
        upload.append("folder", sig.folder);
        const up = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/raw/upload`, {
          method: "POST",
          body: upload,
        });
        const upJson = (await up.json().catch(() => ({}))) as { secure_url?: string; error?: { message?: string } };
        if (!up.ok || !upJson.secure_url) throw new Error(upJson.error?.message || "Upload failed");
        res = await fetch("/api/admin/library", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...form, fileUrl: upJson.secure_url, fileName: file.name, fileSizeBytes: file.size }),
        });
      } else {
        const body = new FormData();
        body.append("file", file);
        for (const [key, value] of Object.entries(form)) body.append(key, String(value));
        res = await fetch("/api/admin/library", { method: "POST", body });
      }
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Could not add the book");
      toast.success("Book added");
      onDone();
    } catch (e) {
      toast.error(errorText(e, "Could not add the book"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-sm text-slate-600">
        Add a PDF book. Readers see it page by page inside ZTL with their name watermarked on it, and can only
        download it if you approve a request. Only upload books ZTL has the right to share.
      </p>
      <div className="space-y-1.5">
        <Label>PDF file</Label>
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,.pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="block w-full text-sm"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" value={form.title} onChange={set("title")} />
        <Field label="Subtitle (optional)" value={form.subtitle} onChange={set("subtitle")} />
        <Field label="Subject" value={form.subject} onChange={set("subject")} placeholder="e.g. Core Mathematics" />
        <Field label="Category" value={form.category} onChange={set("category")} placeholder="e.g. Textbook, Past questions" />
        <Field label="Author (optional)" value={form.author} onChange={set("author")} />
        <div className="space-y-1.5">
          <Label htmlFor="lib-level">Level</Label>
          <select
            id="lib-level"
            value={form.level}
            onChange={(e) => set("level")(e.target.value)}
            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
          >
            {LEVELS.map((level) => (
              <option key={level.value} value={level.value}>
                {level.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="lib-desc">Description</Label>
        <Textarea id="lib-desc" value={form.description} onChange={(e) => set("description")(e.target.value)} rows={3} />
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={form.published} onChange={(e) => set("published")(e.target.checked)} />
        Show it to students and tutors now
      </label>
      <Button type="button" onClick={() => void submit()} disabled={busy}>
        {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
        Add book
      </Button>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const id = `lib-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}
