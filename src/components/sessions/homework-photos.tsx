"use client";

import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Eraser,
  ImagePlus,
  Pen,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type Photo = { url: string; name: string };
export type MarkedPhoto = { index: number; url: string };

const MAX_SIDE = 2000;
const MARK_RED = "#dc2626";

/** Upload one file through the homework upload. Images are made smaller first. */
export async function uploadHomeworkFile(file: File) {
  const body = new FormData();
  body.set("file", file);
  const response = await fetch("/api/homework/upload", {
    method: "POST",
    credentials: "same-origin",
    body,
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json.error ?? "Could not upload the file");
  return { url: json.url as string, name: (json.name as string) || file.name };
}

function canvasBlob(canvas: HTMLCanvasElement, quality = 0.82) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not prepare the photo"))),
      "image/jpeg",
      quality
    )
  );
}

/** Phone photos are often 4–12 MB. Turn them upright and shrink to a sharp, light JPEG. */
async function shrinkPhoto(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || typeof createImageBitmap !== "function") return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1.5 * 1024 * 1024) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await canvasBlob(canvas);
    const base = file.name.replace(/\.[^.]+$/, "") || "page";
    return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

/* ------------------------------------------------------------------ */
/* Student: take or pick photos of handwritten pages                   */
/* ------------------------------------------------------------------ */

export function PhotoPicker({
  photos,
  onChange,
  max,
}: {
  photos: Photo[];
  onChange: (photos: Photo[]) => void;
  max: number;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const left = max - photos.length;

  const add = async (files: File[]) => {
    const chosen = files.filter((file) => file.type.startsWith("image/") || /\.(jpe?g|png|webp)$/i.test(file.name));
    if (chosen.length === 0) {
      toast.error("Choose photos (JPG, PNG or WebP)");
      return;
    }
    if (chosen.length > left) toast.message(`Only ${max} pages per answer. The first ${left} were added.`);
    const next = [...photos];
    try {
      for (const [index, file] of chosen.slice(0, left).entries()) {
        setBusy(`Uploading page ${next.length + 1}…`);
        const small = await shrinkPhoto(file);
        const uploaded = await uploadHomeworkFile(small);
        next.push({ url: uploaded.url, name: `Page ${photos.length + index + 1}` });
        onChange([...next]);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload the photo");
    } finally {
      setBusy(null);
    }
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= photos.length) return;
    const next = [...photos];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next.map((photo, index) => ({ ...photo, name: `Page ${index + 1}` })));
  };

  return (
    <div className="space-y-2">
      {photos.length > 0 && (
        <ol className="flex flex-wrap gap-2">
          {photos.map((photo, index) => (
            <li key={photo.url} className="relative w-24 overflow-hidden rounded-lg border border-slate-200 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt={`Page ${index + 1}`} className="h-28 w-full object-cover" />
              <div className="flex items-center justify-between bg-slate-50 px-1 py-0.5 text-[11px] text-slate-600">
                <button type="button" aria-label="Move earlier" disabled={index === 0} onClick={() => move(index, index - 1)} className="disabled:opacity-30">
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <span>Page {index + 1}</span>
                <button type="button" aria-label="Move later" disabled={index === photos.length - 1} onClick={() => move(index, index + 1)} className="disabled:opacity-30">
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <button
                type="button"
                aria-label={`Remove page ${index + 1}`}
                onClick={() => onChange(photos.filter((_item, i) => i !== index).map((item, i) => ({ ...item, name: `Page ${i + 1}` })))}
                className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ol>
      )}
      {left > 0 && (
        <div className="flex flex-wrap gap-2">
          <label className={cn("inline-flex cursor-pointer items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100", busy && "pointer-events-none opacity-60")}>
            <Camera className="h-4 w-4" />
            {busy ?? (photos.length === 0 ? "Take photos of your work" : "Add another page")}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              disabled={Boolean(busy)}
              onChange={(event) => {
                const files = [...(event.target.files ?? [])];
                event.target.value = "";
                if (files.length) void add(files);
              }}
            />
          </label>
          <label className={cn("inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50", busy && "pointer-events-none opacity-60")}>
            <ImagePlus className="h-4 w-4" />
            From gallery
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              disabled={Boolean(busy)}
              onChange={(event) => {
                const files = [...(event.target.files ?? [])];
                event.target.value = "";
                if (files.length) void add(files);
              }}
            />
          </label>
        </div>
      )}
      <p className="text-xs text-slate-500">
        Write on paper as you would in the exam: start each answer on a new page and number it. Take each page flat, in good light. Up to {max} pages.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Everyone: look through the pages; tutor can mark them up            */
/* ------------------------------------------------------------------ */

export function PhotoStrip({
  photos,
  marked,
  onMark,
  className,
}: {
  photos: Photo[];
  marked?: MarkedPhoto[];
  /** Tutor only: called with the page index and the marked copy's URL. */
  onMark?: (index: number, url: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState<number | null>(null);
  if (photos.length === 0) return null;
  const markedUrl = (index: number) => marked?.find((item) => item.index === index)?.url ?? null;
  return (
    <>
      <ol className={cn("flex flex-wrap gap-2", className)}>
        {photos.map((photo, index) => {
          const done = markedUrl(index);
          return (
            <li key={`${photo.url}-${index}`}>
              <button
                type="button"
                onClick={() => setOpen(index)}
                className="relative block w-20 overflow-hidden rounded-lg border border-slate-200 bg-white text-left hover:border-blue-400"
                aria-label={`Open page ${index + 1}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={done ?? photo.url} alt="" className="h-24 w-full object-cover" />
                <span className="block bg-slate-50 px-1 py-0.5 text-center text-[11px] text-slate-600">
                  Page {index + 1}
                </span>
                {done && (
                  <span className="absolute right-1 top-1 rounded-full bg-red-600 px-1.5 text-[10px] font-semibold text-white">
                    Marked
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      {open !== null && (
        <PhotoViewer
          photos={photos}
          index={open}
          markedUrl={markedUrl}
          onIndex={setOpen}
          onClose={() => setOpen(null)}
          onMark={onMark}
        />
      )}
    </>
  );
}

function PhotoViewer({
  photos,
  index,
  markedUrl,
  onIndex,
  onClose,
  onMark,
}: {
  photos: Photo[];
  index: number;
  markedUrl: (index: number) => string | null;
  onIndex: (index: number) => void;
  onClose: () => void;
  onMark?: (index: number, url: string) => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [showOriginal, setShowOriginal] = useState(false);
  const [marking, setMarking] = useState(false);
  const marked = markedUrl(index);
  const src = marked && !showOriginal ? marked : photos[index].url;

  return (
    <Dialog open onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="max-h-[96dvh] w-[calc(100vw-1rem)] max-w-4xl overflow-hidden p-3 sm:p-4">
        <DialogHeader>
          <DialogTitle>
            Page {index + 1} of {photos.length}
          </DialogTitle>
          <DialogDescription>
            {marking ? "Tap to tick or cross, or draw with the red pen. Save when you're done." : marked ? "Marked by the tutor." : "Handwritten answer."}
          </DialogDescription>
        </DialogHeader>
        {marking && onMark ? (
          <PhotoMarker
            src={marked ?? photos[index].url}
            page={index + 1}
            onCancel={() => setMarking(false)}
            onSaved={(url) => {
              onMark(index, url);
              setMarking(false);
            }}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button size="sm" variant="outline" className="h-8 rounded-full" disabled={index === 0} onClick={() => onIndex(index - 1)}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="h-8 rounded-full" disabled={index === photos.length - 1} onClick={() => onIndex(index + 1)}>
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="h-8 rounded-full" aria-label="Zoom out" onClick={() => setZoom((value) => Math.max(1, value - 0.5))}>
                <ZoomOut className="h-4 w-4" />
              </Button>
              <Button size="sm" variant="outline" className="h-8 rounded-full" aria-label="Zoom in" onClick={() => setZoom((value) => Math.min(4, value + 0.5))}>
                <ZoomIn className="h-4 w-4" />
              </Button>
              {marked && (
                <Button size="sm" variant="ghost" className="h-8 rounded-full text-xs" onClick={() => setShowOriginal((value) => !value)}>
                  {showOriginal ? "Show marked copy" : "Show original"}
                </Button>
              )}
              {onMark && (
                <Button size="sm" className="ml-auto h-8 rounded-full bg-red-600 hover:bg-red-700" onClick={() => setMarking(true)}>
                  <Pen className="mr-1.5 h-4 w-4" />
                  {marked ? "Mark more" : "Mark this page"}
                </Button>
              )}
            </div>
            <div className="max-h-[72dvh] overflow-auto rounded-lg bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Page ${index + 1}`} style={{ width: `${zoom * 100}%` }} className="block max-w-none" />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Tutor: red pen, ticks and crosses on a photo                        */
/* ------------------------------------------------------------------ */

type MarkTool = "tick" | "cross" | "pen";
type MarkOp =
  | { type: "tick" | "cross"; x: number; y: number }
  | { type: "pen"; points: Array<[number, number]> };

function drawOp(context: CanvasRenderingContext2D, op: MarkOp, width: number) {
  const line = Math.max(3, width / 220);
  context.strokeStyle = MARK_RED;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.lineWidth = line;
  context.beginPath();
  if (op.type === "pen") {
    const [first, ...rest] = op.points;
    if (!first) return;
    context.moveTo(first[0], first[1]);
    if (rest.length === 0) context.lineTo(first[0] + 0.1, first[1]);
    for (const [x, y] of rest) context.lineTo(x, y);
  } else {
    const size = width / 22;
    context.lineWidth = line * 1.6;
    if (op.type === "tick") {
      context.moveTo(op.x - size * 0.5, op.y);
      context.lineTo(op.x - size * 0.1, op.y + size * 0.45);
      context.lineTo(op.x + size * 0.6, op.y - size * 0.55);
    } else {
      context.moveTo(op.x - size * 0.45, op.y - size * 0.45);
      context.lineTo(op.x + size * 0.45, op.y + size * 0.45);
      context.moveTo(op.x + size * 0.45, op.y - size * 0.45);
      context.lineTo(op.x - size * 0.45, op.y + size * 0.45);
    }
  }
  context.stroke();
}

function PhotoMarker({
  src,
  page,
  onCancel,
  onSaved,
}: {
  src: string;
  page: number;
  onCancel: () => void;
  onSaved: (url: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const drawing = useRef<MarkOp | null>(null);
  const [ops, setOps] = useState<MarkOp[]>([]);
  const [tool, setTool] = useState<MarkTool>("tick");
  const [ready, setReady] = useState<"loading" | "ok" | "failed">("loading");
  const [saving, setSaving] = useState(false);

  const redraw = useCallback(
    (extra?: MarkOp | null) => {
      const canvas = canvasRef.current;
      const image = imageRef.current;
      const context = canvas?.getContext("2d");
      if (!canvas || !image || !context) return;
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const op of ops) drawOp(context, op, canvas.width);
      if (extra) drawOp(context, extra, canvas.width);
    },
    [ops]
  );

  useEffect(() => {
    const image = new Image();
    // Cloudinary sends CORS headers, so the marked copy can be saved from the canvas.
    if (/^https?:/i.test(src)) image.crossOrigin = "anonymous";
    image.onload = () => {
      imageRef.current = image;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.round(image.naturalWidth * scale);
      canvas.height = Math.round(image.naturalHeight * scale);
      setReady("ok");
    };
    image.onerror = () => setReady("failed");
    image.src = src;
  }, [src]);

  useEffect(() => {
    if (ready === "ok") redraw();
  }, [ready, redraw]);

  const point = (event: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return [
      ((event.clientX - rect.left) / rect.width) * canvas.width,
      ((event.clientY - rect.top) / rect.height) * canvas.height,
    ];
  };

  const save = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setSaving(true);
    try {
      redraw();
      const blob = await canvasBlob(canvas, 0.85);
      const uploaded = await uploadHomeworkFile(new File([blob], `marked-page-${page}.jpg`, { type: "image/jpeg" }));
      toast.success("Marked copy ready. Press Save mark to send it to the student.");
      onSaved(uploaded.url);
    } catch (error) {
      toast.error(
        error instanceof Error && !/tainted|insecure/i.test(error.message)
          ? error.message
          : "Could not save the marks on this photo"
      );
    } finally {
      setSaving(false);
    }
  };

  const tools: Array<{ key: MarkTool; label: string; icon: React.ReactNode }> = [
    { key: "tick", label: "Tick", icon: <Check className="h-4 w-4" /> },
    { key: "cross", label: "Cross", icon: <X className="h-4 w-4" /> },
    { key: "pen", label: "Red pen", icon: <Pen className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {tools.map((item) => (
          <Button
            key={item.key}
            size="sm"
            variant={tool === item.key ? "default" : "outline"}
            className={cn("h-8 rounded-full", tool === item.key && "bg-red-600 hover:bg-red-700")}
            onClick={() => setTool(item.key)}
            aria-pressed={tool === item.key}
          >
            {item.icon}
            <span className="ml-1">{item.label}</span>
          </Button>
        ))}
        <Button size="sm" variant="ghost" className="h-8 rounded-full" disabled={ops.length === 0} onClick={() => setOps(ops.slice(0, -1))}>
          <RotateCcw className="mr-1 h-4 w-4" />
          Undo
        </Button>
        <Button size="sm" variant="ghost" className="h-8 rounded-full" disabled={ops.length === 0} onClick={() => setOps([])}>
          <Eraser className="mr-1 h-4 w-4" />
          Clear
        </Button>
      </div>
      <div className="max-h-[66dvh] overflow-auto rounded-lg bg-slate-100">
        {ready === "failed" ? (
          <p className="p-6 text-sm text-slate-600">This photo could not be opened for marking.</p>
        ) : (
          <canvas
            ref={canvasRef}
            className={cn("block w-full touch-none", ready === "loading" && "h-64 animate-pulse")}
            style={{ cursor: tool === "pen" ? "crosshair" : "pointer" }}
            onPointerDown={(event) => {
              if (ready !== "ok") return;
              const [x, y] = point(event);
              if (tool === "pen") {
                event.currentTarget.setPointerCapture(event.pointerId);
                drawing.current = { type: "pen", points: [[x, y]] };
                redraw(drawing.current);
              } else {
                setOps([...ops, { type: tool, x, y }]);
              }
            }}
            onPointerMove={(event) => {
              const current = drawing.current;
              if (!current || current.type !== "pen") return;
              current.points.push(point(event));
              redraw(current);
            }}
            onPointerUp={() => {
              const current = drawing.current;
              drawing.current = null;
              if (current) setOps([...ops, current]);
            }}
            onPointerCancel={() => {
              drawing.current = null;
              redraw();
            }}
          />
        )}
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" className="rounded-full" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button className="rounded-full" onClick={() => void save()} disabled={saving || ready !== "ok" || ops.length === 0}>
          {saving ? "Saving…" : "Save marked page"}
        </Button>
      </div>
    </div>
  );
}
