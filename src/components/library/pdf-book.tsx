"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";

type PdfDoc = {
  numPages: number;
  getPage: (n: number) => Promise<{
    getViewport: (opts: { scale: number }) => { width: number; height: number };
    render: (opts: {
      canvasContext: CanvasRenderingContext2D;
      viewport: { width: number; height: number };
    }) => { promise: Promise<void>; cancel: () => void };
  }>;
  destroy: () => Promise<void>;
};

const pageKey = (slug: string) => `ztl-library-page:${slug}`;

/** An uploaded PDF book, drawn page by page onto a canvas (no file is offered to save). */
export function PdfBook({ slug }: { slug: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let loaded: PdfDoc | null = null;
    (async () => {
      const res = await fetch(`/api/library/books/${encodeURIComponent(slug)}/file`, { cache: "no-store" });
      if (!res.ok) throw new Error("Could not open this book");
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      loaded = (await pdfjs.getDocument({ data: new Uint8Array(await res.arrayBuffer()) }).promise) as unknown as PdfDoc;
      if (cancelled) return;
      let saved = 1;
      try {
        saved = Number(window.localStorage.getItem(pageKey(slug))) || 1;
      } catch {
        /* private browsing */
      }
      setPage(Math.min(Math.max(1, saved), loaded.numPages));
      setDoc(loaded);
    })().catch((e: unknown) => {
      if (!cancelled) setError(e instanceof Error ? e.message : "Could not open this book");
    });
    return () => {
      cancelled = true;
      if (loaded) void loaded.destroy().catch(() => undefined);
    };
  }, [slug]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!doc || !canvas || width < 50) return;
    let cancelled = false;
    let task: { cancel: () => void } | null = null;
    (async () => {
      const pdfPage = await doc.getPage(page);
      if (cancelled) return;
      const base = pdfPage.getViewport({ scale: 1 });
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const fit = (Math.min(width, 900) / base.width) * zoom;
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
    })().catch(() => undefined);
    try {
      window.localStorage.setItem(pageKey(slug), String(page));
    } catch {
      /* private browsing */
    }
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, page, slug, width, zoom]);

  const go = useCallback(
    (delta: number) => setPage((p) => Math.min(Math.max(1, p + delta), doc?.numPages ?? 1)),
    [doc]
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2">
        <div className="flex items-center gap-1">
          <Button type="button" size="icon" variant="ghost" onClick={() => go(-1)} disabled={page <= 1} aria-label="Previous page">
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <span className="min-w-24 text-center text-sm tabular-nums text-slate-600">
            {doc ? `Page ${page} of ${doc.numPages}` : "Loading"}
          </span>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            onClick={() => go(1)}
            disabled={!doc || page >= doc.numPages}
            aria-label="Next page"
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
        <div className="flex items-center gap-1">
          <Button type="button" size="icon" variant="ghost" onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))} aria-label="Smaller">
            <ZoomOut className="h-5 w-5" />
          </Button>
          <Button type="button" size="icon" variant="ghost" onClick={() => setZoom((z) => Math.min(2.4, z + 0.2))} aria-label="Bigger">
            <ZoomIn className="h-5 w-5" />
          </Button>
        </div>
      </div>
      <div ref={boxRef} className="flex min-h-[60dvh] justify-center overflow-x-auto rounded-2xl border border-slate-200 bg-slate-100 p-3">
        {error ? (
          <p className="self-center text-sm text-slate-500">{error}</p>
        ) : !doc ? (
          <Loader2 className="h-6 w-6 animate-spin self-center text-sky-500" />
        ) : (
          <canvas ref={canvasRef} className="h-fit rounded bg-white shadow" />
        )}
      </div>
    </div>
  );
}
