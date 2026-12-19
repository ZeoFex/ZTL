"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  ImageIcon,
  Loader2,
  Presentation,
  Upload,
  X,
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
import { useActivity } from "@/components/livekit/class-activity";
import type { ActivityPresent } from "@/lib/class-activity";
import { cn } from "@/lib/utils";

type PresentFile = {
  id: string;
  title: string;
  fileName: string;
  size: string;
  createdAt: string;
  thisClass: boolean;
  kind: "pdf" | "image" | null;
};

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.ppt,.pptx,.txt";

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

/** Tutor: choose a file (or upload one) to show the class. */
export function PresentPicker({
  roomId,
  open,
  onOpenChange,
  onPresented,
}: {
  roomId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPresented?: () => void;
}) {
  const { act } = useActivity();
  const [files, setFiles] = useState<PresentFile[] | null>(null);
  const [uploading, setUploading] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/classroom/${roomId}/present`, { cache: "no-store" });
    const json = (await res.json().catch(() => ({}))) as { files?: PresentFile[]; error?: string };
    if (!res.ok) throw new Error(json.error || "Could not load your files");
    setFiles(json.files ?? []);
  }, [roomId]);

  useEffect(() => {
    if (!open) return;
    void load().catch((error: unknown) => toast.error(errorText(error, "Could not load your files")));
  }, [load, open]);

  const present = async (id: string) => {
    setOpening(id);
    try {
      await act({ action: "present-open", materialId: id });
      onOpenChange(false);
      onPresented?.();
    } catch (error) {
      toast.error(errorText(error, "Could not present this file"));
    } finally {
      setOpening(null);
    }
  };

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/classroom/${roomId}/present`, { method: "POST", body: form });
      const json = (await res.json().catch(() => ({}))) as {
        file?: { id: string; kind: PresentFile["kind"] };
        error?: string;
      };
      if (!res.ok || !json.file) throw new Error(json.error || "Could not upload this file");
      if (json.file.kind) {
        await present(json.file.id);
      } else {
        toast.message("Saved and shared with the class. Save it as PDF to present it.");
        await load();
      }
    } catch (error) {
      toast.error(errorText(error, "Could not upload this file"));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const classFiles = files?.filter((file) => file.thisClass) ?? [];
  const library = files?.filter((file) => !file.thisClass) ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Present a file</DialogTitle>
          <DialogDescription>
            Everyone sees the page you show, without screen sharing. PDFs and pictures can be
            presented. Save PowerPoint or Word files as PDF first.
          </DialogDescription>
        </DialogHeader>

        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(file);
          }}
        />
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
          {uploading ? "Uploading..." : "Upload a file (up to 10 MB)"}
        </Button>

        {files === null ? (
          <div className="flex justify-center py-6 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : files.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            No files yet. Upload one here, or add files to your Materials before class.
          </p>
        ) : (
          <div className="space-y-4">
            {classFiles.length > 0 && (
              <FileList title="This class" files={classFiles} opening={opening} onPick={present} />
            )}
            {library.length > 0 && (
              <FileList title="Your materials" files={library} opening={opening} onPick={present} />
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function FileList({
  title,
  files,
  opening,
  onPick,
}: {
  title: string;
  files: PresentFile[];
  opening: string | null;
  onPick: (id: string) => void;
}) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
      <ul className="divide-y divide-border rounded-xl border border-border">
        {files.map((file) => (
          <li key={file.id}>
            <button
              type="button"
              disabled={!file.kind || opening !== null}
              onClick={() => onPick(file.id)}
              className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent"
              title={file.kind ? "Present to the class" : "Save it as PDF to present it"}
            >
              {file.kind === "image" ? (
                <ImageIcon className="h-5 w-5 shrink-0 text-primary" />
              ) : (
                <FileText className={cn("h-5 w-5 shrink-0", file.kind ? "text-primary" : "text-muted-foreground")} />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{file.title}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {file.kind ? file.size : `${file.size} · save as PDF to present`}
                </span>
              </span>
              {opening === file.id && <Loader2 className="h-4 w-4 animate-spin" />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

type PdfDoc = {
  numPages: number;
  getPage: (n: number) => Promise<PdfPage>;
  destroy: () => Promise<void>;
};
type PdfPage = {
  getViewport: (opts: { scale: number }) => { width: number; height: number };
  render: (opts: {
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
  }) => { promise: Promise<void>; cancel: () => void };
};

async function loadPdf(data: ArrayBuffer): Promise<PdfDoc> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const doc = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise;
  return doc as unknown as PdfDoc;
}

function useBoxSize(ref: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((prev) =>
        Math.abs(prev.width - width) < 1 && Math.abs(prev.height - height) < 1
          ? prev
          : { width, height }
      );
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/** The shared Present space: everyone sees the page the tutor shows. */
export function PresentStage({ roomId, present }: { roomId: string; present: ActivityPresent }) {
  const { role, act } = useActivity();
  const tutor = role === "tutor";
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const box = useBoxSize(boxRef);
  const [pdf, setPdf] = useState<PdfDoc | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [closing, setClosing] = useState(false);

  const { materialId, kind } = present;
  const pages = present.pages ?? pdf?.numPages ?? null;
  const page = Math.min(present.page, pages ?? present.page);

  // Load the file. The stage is keyed by file, so a new file starts fresh.
  useEffect(() => {
    let cancelled = false;
    let doc: PdfDoc | null = null;
    let objectUrl: string | null = null;
    (async () => {
      const res = await fetch(
        `/api/classroom/${roomId}/present/file?id=${encodeURIComponent(materialId)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(json.error || "Could not open this file");
      }
      if (kind === "image") {
        objectUrl = URL.createObjectURL(await res.blob());
        if (!cancelled) setImageUrl(objectUrl);
        return;
      }
      doc = await loadPdf(await res.arrayBuffer());
      if (cancelled) return;
      setPdf(doc);
    })()
      .catch((e: unknown) => {
        if (!cancelled) setError(errorText(e, "Could not open this file"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (doc) void doc.destroy().catch(() => undefined);
    };
  }, [kind, materialId, roomId]);

  // The tutor tells the class how many pages there are, so everyone can follow.
  useEffect(() => {
    if (!tutor || !pdf || present.pages === pdf.numPages) return;
    void act({ action: "present-pages", materialId, pages: pdf.numPages }).catch(() => undefined);
  }, [act, materialId, pdf, present.pages, tutor]);

  // Draw the current page to fit the space.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!pdf || !canvas || box.width < 10 || box.height < 10) return;
    let cancelled = false;
    let task: { cancel: () => void } | null = null;
    (async () => {
      const pdfPage = await pdf.getPage(Math.max(1, Math.min(page, pdf.numPages)));
      if (cancelled) return;
      const base = pdfPage.getViewport({ scale: 1 });
      const fit = Math.min(box.width / base.width, box.height / base.height);
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = pdfPage.getViewport({ scale: fit * ratio });
      const context = canvas.getContext("2d");
      if (!context) return;
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(viewport.width / ratio)}px`;
      canvas.style.height = `${Math.floor(viewport.height / ratio)}px`;
      const render = pdfPage.render({ canvasContext: context, viewport });
      task = render;
      await render.promise;
    })().catch((e: unknown) => {
      const name = e && typeof e === "object" && "name" in e ? String(e.name) : "";
      if (!cancelled && name !== "RenderingCancelledException") {
        setError("Could not show this page");
      }
    });
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [box.height, box.width, page, pdf]);

  const go = useCallback(
    (delta: number) => {
      if (!tutor || !pages) return;
      const next = Math.max(1, Math.min(pages, page + delta));
      if (next === page) return;
      void act({ action: "present-page", page: next }).catch((e: unknown) =>
        toast.error(errorText(e, "Could not change the page"))
      );
    },
    [act, page, pages, tutor]
  );

  useEffect(() => {
    if (!tutor) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault();
        go(1);
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        go(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, tutor]);

  const stop = async () => {
    setClosing(true);
    try {
      await act({ action: "present-close" });
    } catch (e) {
      toast.error(errorText(e, "Could not stop presenting"));
    } finally {
      setClosing(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-muted/40">
      <div className="relative z-10 flex items-center gap-2 border-b border-border bg-background/90 px-3 py-2">
        <Presentation className="h-4 w-4 shrink-0 text-primary" />
        <span className="min-w-0 flex-1 truncate text-sm font-medium" title={present.name}>
          {present.name}
        </span>
        {kind === "pdf" && pages !== null && (
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground" aria-live="polite">
            Page {page} of {pages}
          </span>
        )}
        {tutor && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-8 shrink-0 rounded-full"
            onClick={() => void stop()}
            disabled={closing}
          >
            <X className="mr-1 h-4 w-4" />
            Stop presenting
          </Button>
        )}
      </div>

      <div ref={boxRef} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-2">
        {error ? (
          <p className="px-4 text-center text-sm text-muted-foreground">{error}</p>
        ) : kind === "image" ? (
          imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt={present.name}
              className="max-h-full max-w-full rounded-md object-contain shadow-sm"
            />
          )
        ) : (
          <canvas ref={canvasRef} className="rounded-md bg-white shadow-sm" />
        )}
        {loading && !error && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}
        {tutor && kind === "pdf" && pages !== null && pages > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={page <= 1}
              className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 shadow-md hover:bg-background disabled:opacity-30"
              aria-label="Previous page"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              disabled={page >= pages}
              className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-background/90 shadow-md hover:bg-background disabled:opacity-30"
              aria-label="Next page"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
