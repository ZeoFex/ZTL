"use client";

import { useParticipants } from "@livekit/components-react";
import {
  ArrowUpRight,
  Circle,
  ClipboardPaste,
  Copy,
  Download,
  Eraser,
  Grid3x3,
  Highlighter,
  Maximize2,
  Minimize2,
  Minus,
  Monitor,
  Moon,
  MousePointer2,
  Palette,
  PenLine,
  Plus,
  Rainbow,
  Sticker,
  Sun,
  Scissors,
  Square,
  Trash2,
  Undo2,
  X,
  type LucideIcon,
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
import { useWhiteboard } from "@/hooks/useWhiteboard";
import { useFloor } from "@/components/livekit/floor-control";
import { CelebrateButton, useOptionalActivity } from "@/components/livekit/class-activity";
import { parseParticipantRole } from "@/lib/classroom-participant";
import type { ClassroomRole } from "@/lib/livekit";
import {
  BOARD_SURFACES,
  boardSurface,
  boundsOf,
  clampShift,
  inkFor,
  isBoardTheme,
  STAMP_SIZES,
  STAMPS,
  type BoardTheme,
  type StampId,
  isShapeTool,
  limitPoints,
  MAX_BATCH,
  normalizeBox,
  shiftedCopies,
  strokesInBox,
  type BoardBox,
  MAX_WHITEBOARD_PAGES,
  WHITEBOARD_COLORS,
  type BoardBackground,
  type WhiteboardPoint,
  type WhiteboardStroke,
  type WhiteboardTool,
} from "@/lib/whiteboard";
import { paintBoard, renderWhiteboardJpeg, renderWhiteboardPagePng } from "@/lib/whiteboard-image";
import { cn } from "@/lib/utils";

/** Pen sizes as a share of the board's width. The finest is a third of the old thinnest. */
const WIDTHS = [
  { id: "fine", value: 0.001, label: "Fine", dot: 2 },
  { id: "thin", value: 0.002, label: "Thin", dot: 4 },
  { id: "medium", value: 0.004, label: "Medium", dot: 6 },
  { id: "thick", value: 0.007, label: "Thick", dot: 9 },
  { id: "bold", value: 0.012, label: "Bold", dot: 12 },
] as const;

type ToolChoice = WhiteboardTool | "select";

/** Something the local user did that Undo can take back. */
type UndoStep =
  | { kind: "stroke"; page: number; id: string }
  | { kind: "batch"; page: number; removed: WhiteboardStroke[]; addedIds: string[] };

type SelectDrag =
  | { kind: "box"; start: WhiteboardPoint; end: WhiteboardPoint }
  | { kind: "move"; start: WhiteboardPoint; dx: number; dy: number };

const PASTE_OFFSET = 0.03;

const TOOLS: { id: ToolChoice; label: string; key: string; icon: LucideIcon }[] = [
  { id: "select", label: "Select, move, copy and paste", key: "v", icon: MousePointer2 },
  { id: "pen", label: "Pen", key: "p", icon: PenLine },
  { id: "highlighter", label: "Highlighter", key: "h", icon: Highlighter },
  { id: "rainbow", label: "Rainbow pen", key: "b", icon: Rainbow },
  { id: "stamp", label: "Stickers", key: "s", icon: Sticker },
  { id: "eraser", label: "Eraser", key: "e", icon: Eraser },
  { id: "line", label: "Line", key: "l", icon: Minus },
  { id: "arrow", label: "Arrow", key: "a", icon: ArrowUpRight },
  { id: "rect", label: "Rectangle", key: "r", icon: Square },
  { id: "ellipse", label: "Circle", key: "o", icon: Circle },
];

const BACKGROUNDS: { id: BoardBackground; label: string }[] = [
  { id: "plain", label: "Plain" },
  { id: "lines", label: "Lined" },
  { id: "grid", label: "Grid" },
  { id: "dots", label: "Dots" },
];

const BACKGROUND_KEY = "ztl-whiteboard-background";
const THEME_KEY = "ztl-whiteboard-theme";

function readSavedTheme(): BoardTheme {
  if (typeof window === "undefined") return "system";
  const saved = window.localStorage.getItem(THEME_KEY);
  return isBoardTheme(saved) ? saved : "system";
}

function useSystemDark() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setDark(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return dark;
}

function readSavedBackground(): BoardBackground {
  if (typeof window === "undefined") return "plain";
  const saved = window.localStorage.getItem(BACKGROUND_KEY);
  return BACKGROUNDS.some((option) => option.id === saved) ? (saved as BoardBackground) : "plain";
}

export function Whiteboard({
  roomId,
  role,
  className,
  onBindSave,
}: {
  roomId: string;
  role: ClassroomRole;
  className?: string;
  onBindSave?: (save: (() => Promise<void>) | null) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const floor = useFloor();
  const grantedDraw = role === "student" && floor.board?.identity === floor.identity;
  const canDraw = role === "tutor" || grantedDraw;
  const canManageBoard = role === "tutor";
  const drawRequestPending = role === "student" && floor.pending("board");
  const { pages, activePage, selectPage, commit, authorId } = useWhiteboard(roomId, {
    writable: canDraw,
    drawIdentity: floor.board?.identity ?? null,
  });
  const participants = useParticipants();
  const [tool, setTool] = useState<ToolChoice>("pen");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectDrag, setSelectDrag] = useState<SelectDrag | null>(null);
  const [hasClipboard, setHasClipboard] = useState(false);
  const clipboardRef = useRef<WhiteboardStroke[]>([]);
  const pasteCountRef = useRef(0);
  const historyRef = useRef<UndoStep[]>([]);
  const selectDragRef = useRef<SelectDrag | null>(null);
  const [background, setBackground] = useState<BoardBackground>(readSavedBackground);
  const [color, setColor] = useState<string>(WHITEBOARD_COLORS[0]);
  const [width, setWidth] = useState<number>(WIDTHS[2].value);
  const [stamp, setStamp] = useState<StampId>("star");
  const [stampSize, setStampSize] = useState<number>(STAMP_SIZES[1].value);
  const [ownTheme, setOwnTheme] = useState<BoardTheme>(readSavedTheme);
  const [lookOpen, setLookOpen] = useState(false);
  const lookRef = useRef<HTMLDivElement>(null);
  const systemDark = useSystemDark();
  const activity = useOptionalActivity();
  const classTheme = activity?.view.boardTheme;
  const tutorTheme = classTheme && isBoardTheme(classTheme) ? classTheme : null;
  const theme: BoardTheme = tutorTheme ?? ownTheme;
  const surface = boardSurface(theme, systemDark);
  const [live, setLive] = useState<WhiteboardStroke | null>(null);
  const [large, setLarge] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [pageHeight, setPageHeight] = useState(960);
  const canDrawRef = useRef(canDraw);
  const drawingRef = useRef<WhiteboardStroke | null>(null);
  const pagesRef = useRef(pages);
  const savingRef = useRef(false);
  const undoRef = useRef<() => void>(() => undefined);
  const keyActionRef = useRef<(key: string) => boolean>(() => false);
  const strokes = pages[activePage] ?? [];
  const selectedSet = new Set(selectedIds);
  const selected = strokes.filter((stroke) => selectedSet.has(stroke.id));
  const selectionBox = boundsOf(selected);

  useEffect(() => {
    canDrawRef.current = canDraw;
    if (canDraw) return;
    drawingRef.current = null;
    setLive(null);
  }, [canDraw]);

  useEffect(() => {
    pagesRef.current = pages;
  }, [pages]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pageStrokes = pages[activePage] ?? [];
    const chosen = new Set(selectedIds);
    const moving = selectDrag?.kind === "move" ? selectDrag : null;
    const shown = moving
      ? pageStrokes.map((stroke) =>
          chosen.has(stroke.id)
            ? {
                ...stroke,
                points: stroke.points.map((point) => ({ x: point.x + moving.dx, y: point.y + moving.dy })),
              }
            : stroke
        )
      : pageStrokes;
    const render = () => {
      paintBoard(canvas, shown, drawingRef.current, background, surface);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const rect = canvas.getBoundingClientRect();
      const outline = (box: BoardBox, fill: boolean) => {
        const pad = 6;
        const x = box.x0 * rect.width - pad;
        const y = box.y0 * rect.height - pad;
        const w = (box.x1 - box.x0) * rect.width + pad * 2;
        const h = (box.y1 - box.y0) * rect.height + pad * 2;
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "#0071E3";
        if (fill) {
          ctx.fillStyle = "rgba(0, 113, 227, 0.06)";
          ctx.fillRect(x, y, w, h);
        }
        ctx.strokeRect(x, y, w, h);
        ctx.restore();
      };
      if (selectDrag?.kind === "box") outline(normalizeBox(selectDrag.start, selectDrag.end), true);
      const picked = pageStrokes.filter((stroke) => chosen.has(stroke.id));
      const box = boundsOf(picked);
      if (box) {
        outline(moving ? { x0: box.x0 + moving.dx, y0: box.y0 + moving.dy, x1: box.x1 + moving.dx, y1: box.y1 + moving.dy } : box, false);
      }
    };
    render();
    const observer = new ResizeObserver(render);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [activePage, background, live, pages, selectDrag, selectedIds, surface]);

  // A selection belongs to one page and to the select tool.
  useEffect(() => {
    setSelectedIds([]);
  }, [activePage]);
  useEffect(() => {
    if (tool !== "select") setSelectedIds([]);
  }, [tool]);
  useEffect(() => {
    if (!canDraw) {
      setSelectedIds([]);
      setSelectDrag(null);
      selectDragRef.current = null;
    }
  }, [canDraw]);

  const chooseBackground = (next: BoardBackground) => {
    setBackground(next);
    try {
      window.localStorage.setItem(BACKGROUND_KEY, next);
    } catch {
      /* Private browsing can block storage. The choice still applies now. */
    }
  };

  useEffect(() => {
    if (!lookOpen) return;
    const onDown = (event: PointerEvent) => {
      if (lookRef.current && !lookRef.current.contains(event.target as Node)) setLookOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [lookOpen]);

  /** Tutors set the board colour for the whole class; students choose their own unless the tutor has. */
  const chooseTheme = (next: BoardTheme) => {
    setOwnTheme(next);
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      /* Storage can be blocked; the choice still applies now. */
    }
    if (role === "tutor" && activity) {
      void activity.act({ action: "board-theme", theme: next }).catch(() => {
        toast.error("Could not change the board for everyone");
      });
    }
  };

  const releaseTheme = () => {
    if (role !== "tutor" || !activity) return;
    void activity.act({ action: "board-theme", theme: null }).catch(() => {
      toast.error("Could not change the board for everyone");
    });
  };

  const downloadPage = async () => {
    const file = await renderWhiteboardPagePng(pages[activePage] ?? [], background, activePage + 1, surface);
    if (!file) return;
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const measure = () => {
      setPageHeight(Math.max(720, Math.round(scroller.clientHeight * 2.4)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [large]);

  useEffect(() => {
    scrollerRef.current?.scrollTo({ top: 0 });
  }, [activePage]);

  const studentIds = participants
    .filter((participant) => parseParticipantRole(participant.metadata) === "student")
    .map((participant) => participant.identity)
    .sort()
    .join(",");

  const saveNow = useCallback(async () => {
    if (role !== "tutor" || savingRef.current) return;
    const current = pagesRef.current;
    if (!current.some((page) => page.length > 0)) return;
    savingRef.current = true;
    try {
      const file = await renderWhiteboardJpeg(current);
      if (!file) return;
      const body = new FormData();
      body.set("file", file);
      body.set("studentIds", JSON.stringify(studentIds ? studentIds.split(",") : []));
      const res = await fetch(`/api/classroom/${roomId}/whiteboard/save`, {
        method: "POST",
        credentials: "same-origin",
        body,
        keepalive: true,
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(typeof json.error === "string" ? json.error : "Could not save the whiteboard");
      }
      toast.success("Whiteboard saved to this class");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "The whiteboard could not be added to the student's materials."
      );
    } finally {
      savingRef.current = false;
    }
  }, [role, roomId, studentIds]);

  useEffect(() => {
    onBindSave?.(saveNow);
    return () => onBindSave?.(null);
  }, [onBindSave, saveNow]);

  useEffect(() => {
    if (!canDraw) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        undoRef.current();
        return;
      }
      const combo = `${event.ctrlKey || event.metaKey ? "mod+" : ""}${event.key.toLowerCase()}`;
      if (keyActionRef.current(combo)) {
        event.preventDefault();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const match = TOOLS.find((option) => option.key === event.key.toLowerCase());
      if (match) setTool(match.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canDraw]);

  const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>): WhiteboardPoint => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.width === 0 ? 0 : (event.clientX - rect.left) / rect.width;
    const y = rect.height === 0 ? 0 : (event.clientY - rect.top) / rect.height;
    return {
      x: Math.min(1, Math.max(0, x)),
      y: Math.min(1, Math.max(0, y)),
    };
  };

  /** Strokes the local user may pick up: tutors any, students only their own. */
  const selectable = (list: WhiteboardStroke[]) =>
    role === "tutor" ? list : list.filter((stroke) => stroke.authorId === authorId);

  const commitBatch = (remove: WhiteboardStroke[], add: WhiteboardStroke[]) => {
    if (remove.length === 0 && add.length === 0) return;
    historyRef.current.push({ kind: "batch", page: activePage, removed: remove, addedIds: add.map((stroke) => stroke.id) });
    if (historyRef.current.length > 50) historyRef.current.shift();
    void commit({ type: "batch", page: activePage, remove: remove.map((stroke) => stroke.id), add });
  };

  const copySelection = () => {
    if (selected.length === 0) return false;
    clipboardRef.current = selected.map((stroke) => ({ ...stroke, points: stroke.points.map((point) => ({ ...point })) }));
    pasteCountRef.current = 0;
    setHasClipboard(true);
    toast.success(`Copied ${selected.length} ${selected.length === 1 ? "mark" : "marks"}. Paste with Ctrl+V, on any page.`);
    return true;
  };

  const deleteSelection = () => {
    if (selected.length === 0) return false;
    commitBatch(selected, []);
    setSelectedIds([]);
    return true;
  };

  const pasteClipboard = () => {
    const source = clipboardRef.current;
    if (source.length === 0) return false;
    pasteCountRef.current += 1;
    const shift = PASTE_OFFSET * pasteCountRef.current;
    const copies = shiftedCopies(source.slice(0, MAX_BATCH), shift, shift, authorId, () => crypto.randomUUID());
    commitBatch([], copies);
    setTool("select");
    setSelectedIds(copies.map((stroke) => stroke.id));
    return true;
  };

  const duplicateSelection = () => {
    if (selected.length === 0) return false;
    const copies = shiftedCopies(selected, PASTE_OFFSET, PASTE_OFFSET, authorId, () => crypto.randomUUID());
    commitBatch([], copies);
    setSelectedIds(copies.map((stroke) => stroke.id));
    return true;
  };

  useEffect(() => {
    keyActionRef.current = (combo: string) => {
      if (combo === "mod+v") return pasteClipboard();
      if (tool !== "select") return false;
      if (combo === "mod+c") return copySelection();
      if (combo === "mod+x") return copySelection() && deleteSelection();
      if (combo === "mod+d") return duplicateSelection();
      if (combo === "mod+a") {
        setSelectedIds(selectable(strokes).filter((stroke) => stroke.tool !== "eraser").map((stroke) => stroke.id));
        return true;
      }
      if (combo === "delete" || combo === "backspace") return deleteSelection();
      if (combo === "escape") {
        setSelectedIds([]);
        return true;
      }
      return false;
    };
  });

  const onSelectDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = pointFromEvent(event);
    const pad = 0.01;
    const inside =
      selectionBox &&
      point.x >= selectionBox.x0 - pad &&
      point.x <= selectionBox.x1 + pad &&
      point.y >= selectionBox.y0 - pad &&
      point.y <= selectionBox.y1 + pad;
    const next: SelectDrag = inside ? { kind: "move", start: point, dx: 0, dy: 0 } : { kind: "box", start: point, end: point };
    if (!inside) setSelectedIds([]);
    selectDragRef.current = next;
    setSelectDrag(next);
  };

  const onSelectMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const current = selectDragRef.current;
    if (!current) return;
    const point = pointFromEvent(event);
    const next: SelectDrag =
      current.kind === "box"
        ? { ...current, end: point }
        : (() => {
            const shift = selectionBox
              ? clampShift(selectionBox, point.x - current.start.x, point.y - current.start.y)
              : { dx: 0, dy: 0 };
            return { ...current, ...shift };
          })();
    selectDragRef.current = next;
    setSelectDrag(next);
  };

  const onSelectUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const current = selectDragRef.current;
    if (!current) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    selectDragRef.current = null;
    setSelectDrag(null);
    if (!canDrawRef.current) return;
    if (current.kind === "box") {
      const box = normalizeBox(current.start, current.end);
      const picked = selectable(strokesInBox(strokes, box)).slice(-MAX_BATCH);
      setSelectedIds(picked.map((stroke) => stroke.id));
      return;
    }
    if (Math.abs(current.dx) < 0.001 && Math.abs(current.dy) < 0.001) return;
    // A move keeps each stroke's author, so a student can still undo their own writing.
    const moved = shiftedCopies(selected, current.dx, current.dy, authorId, () => crypto.randomUUID()).map(
      (stroke, index) => ({ ...stroke, authorId: selected[index].authorId })
    );
    commitBatch(selected, moved);
    setSelectedIds(moved.map((stroke) => stroke.id));
  };

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canDraw || event.button !== 0) return;
    if (!large && role === "tutor") {
      setLarge(true);
      return;
    }
    if (tool === "select") {
      onSelectDown(event);
      return;
    }
    if (tool === "stamp") {
      const placed: WhiteboardStroke = {
        id: crypto.randomUUID(),
        authorId,
        tool: "stamp",
        color: "#111827",
        width: stampSize,
        stamp,
        points: [pointFromEvent(event)],
      };
      historyRef.current.push({ kind: "stroke", page: activePage, id: placed.id });
      if (historyRef.current.length > 50) historyRef.current.shift();
      void commit({ type: "stroke", page: activePage, stroke: placed });
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    const stroke: WhiteboardStroke = {
      id: crypto.randomUUID(),
      authorId,
      tool,
      color,
      width: tool === "eraser" ? 0.03 : width,
      points: [pointFromEvent(event)],
    };
    drawingRef.current = stroke;
    setLive(stroke);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (selectDragRef.current) {
      onSelectMove(event);
      return;
    }
    const current = drawingRef.current;
    if (!current) return;
    const point = pointFromEvent(event);
    if (isShapeTool(current.tool)) {
      current.points = [current.points[0], point];
      setLive({ ...current, points: current.points });
      return;
    }
    const last = current.points[current.points.length - 1];
    const dx = point.x - last.x;
    const dy = point.y - last.y;
    if (dx * dx + dy * dy < 0.000004) return;
    current.points.push(point);
    setLive({ ...current, points: current.points });
  };

  const finishStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (selectDragRef.current) {
      onSelectUp(event);
      return;
    }
    const current = drawingRef.current;
    if (!current) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    drawingRef.current = null;
    setLive(null);
    if (!canDrawRef.current) return;
    if (isShapeTool(current.tool) && current.points.length < 2) return;
    const stroke = { ...current, points: limitPoints(current.points) };
    historyRef.current.push({ kind: "stroke", page: activePage, id: stroke.id });
    if (historyRef.current.length > 50) historyRef.current.shift();
    void commit({ type: "stroke", page: activePage, stroke });
  };

  const undo = () => {
    // Take back this user's latest step on this page: a stroke, or a move, paste or delete.
    const history = historyRef.current;
    for (let i = history.length - 1; i >= 0; i -= 1) {
      const step = history[i];
      if (step.page !== activePage) continue;
      const current = pages[activePage] ?? [];
      if (step.kind === "stroke") {
        history.splice(i, 1);
        if (!current.some((stroke) => stroke.id === step.id)) continue;
        void commit({ type: "undo", page: activePage, id: step.id });
        return;
      }
      history.splice(i, 1);
      const present = new Set(current.map((stroke) => stroke.id));
      const remove = step.addedIds.filter((id) => present.has(id));
      const add = step.removed.filter((stroke) => !present.has(stroke.id));
      if (remove.length === 0 && add.length === 0) continue;
      setSelectedIds([]);
      void commit({ type: "batch", page: activePage, remove, add });
      return;
    }
    const page = pages[activePage] ?? [];
    for (let i = page.length - 1; i >= 0; i -= 1) {
      if (page[i].authorId === authorId) {
        void commit({ type: "undo", page: activePage, id: page[i].id });
        return;
      }
    }
  };

  useEffect(() => {
    undoRef.current = undo;
  });

  const clear = () => {
    if ((pages[activePage] ?? []).length === 0) return;
    setClearOpen(true);
  };

  const confirmClear = () => {
    void commit({ type: "clear", page: activePage });
    setClearOpen(false);
  };

  const addPage = () => {
    if (pages.length >= MAX_WHITEBOARD_PAGES) return;
    void commit({ type: "add-page" });
  };

  return (
    <section
      className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-white shadow-sm",
        large && "fixed inset-x-0 top-0 bottom-[4.75rem] z-40 rounded-none border-x-0",
        className
      )}
      aria-label="Shared whiteboard"
    >
      <div className="relative z-30 flex flex-wrap items-center gap-2 border-b border-stone-200 bg-stone-50/90 px-2 py-2 backdrop-blur">
        <div className="mr-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-stone-500">
          <PenLine className="h-3.5 w-3.5" />
          Whiteboard
        </div>
        {grantedDraw && (
          <p className="text-xs font-medium normal-case tracking-normal text-emerald-700">
            You can draw. Everyone in this class can see it.
          </p>
        )}

        {canDraw ? (
          <>
            <div className="flex items-center gap-0.5 rounded-full border border-stone-200 bg-white p-0.5 shadow-sm">
              {TOOLS.map((option) => {
                const Icon = option.icon;
                const active = tool === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-full text-stone-600 transition-colors hover:bg-stone-100",
                      active && "bg-primary text-primary-foreground hover:bg-primary"
                    )}
                    onClick={() => setTool(option.id)}
                    aria-label={option.label}
                    aria-pressed={active}
                    title={`${option.label} (${option.key.toUpperCase()})`}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                );
              })}
            </div>

            {tool === "select" && (
              <div className="flex items-center gap-0.5 rounded-full border border-stone-200 bg-white p-0.5 shadow-sm">
                {[
                  { combo: "mod+c", label: "Copy (Ctrl+C)", icon: Copy, enabled: selected.length > 0 },
                  { combo: "mod+x", label: "Cut (Ctrl+X)", icon: Scissors, enabled: selected.length > 0 },
                  { combo: "mod+v", label: "Paste (Ctrl+V)", icon: ClipboardPaste, enabled: hasClipboard },
                  { combo: "delete", label: "Delete selection (Del)", icon: Trash2, enabled: selected.length > 0 },
                ].map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.label}
                      type="button"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-stone-600 hover:bg-stone-100 disabled:opacity-35 disabled:hover:bg-transparent"
                      disabled={!action.enabled}
                      onClick={() => keyActionRef.current(action.combo)}
                      aria-label={action.label}
                      title={action.label}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  );
                })}
                <span className="px-2 text-xs text-stone-500">
                  {selected.length > 0
                    ? `${selected.length} selected · drag to move`
                    : "Drag a box around writing"}
                </span>
              </div>
            )}

            {tool === "stamp" && (
              <div className="flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-stone-200 bg-white px-1.5 py-0.5 shadow-sm">
                {STAMPS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg transition-transform hover:scale-110",
                      stamp === option.id && "bg-primary/15 ring-2 ring-primary"
                    )}
                    onClick={() => setStamp(option.id)}
                    aria-label={`${option.label} sticker`}
                    aria-pressed={stamp === option.id}
                    title={option.label}
                  >
                    <span aria-hidden>{option.emoji}</span>
                  </button>
                ))}
                <span className="mx-1 h-5 w-px shrink-0 bg-stone-200" aria-hidden />
                {STAMP_SIZES.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={cn(
                      "h-7 shrink-0 rounded-full px-2 text-xs font-semibold text-stone-600 hover:bg-stone-100",
                      stampSize === option.value && "bg-stone-200"
                    )}
                    onClick={() => setStampSize(option.value)}
                    aria-pressed={stampSize === option.value}
                  >
                    {option.id.toUpperCase()}
                  </button>
                ))}
              </div>
            )}

            {tool !== "eraser" && tool !== "select" && tool !== "stamp" && tool !== "rainbow" && (
              <div className="flex items-center gap-1 rounded-full border border-stone-200 bg-white px-1.5 py-1 shadow-sm">
                {WHITEBOARD_COLORS.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    className={cn(
                      "h-5 w-5 rounded-full border border-black/10 transition-transform hover:scale-110",
                      color === swatch && "ring-2 ring-primary ring-offset-1"
                    )}
                    style={{ backgroundColor: inkFor(swatch, surface) }}
                    onClick={() => setColor(swatch)}
                    aria-label={`Ink color ${swatch}`}
                    aria-pressed={color === swatch}
                  />
                ))}
              </div>
            )}

            {tool !== "eraser" && tool !== "select" && tool !== "stamp" && (
              <div className="flex items-center gap-0.5 rounded-full border border-stone-200 bg-white p-0.5 shadow-sm">
                {WIDTHS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full hover:bg-stone-100",
                      width === option.value && "bg-stone-200 hover:bg-stone-200"
                    )}
                    onClick={() => setWidth(option.value)}
                    aria-label={`${option.label} stroke`}
                    aria-pressed={width === option.value}
                    title={option.label}
                  >
                    <span
                      className="rounded-full"
                      style={{
                        background:
                          tool === "rainbow"
                            ? "linear-gradient(90deg,#ef4444,#f59e0b,#22c55e,#3b82f6,#a855f7)"
                            : color === WHITEBOARD_COLORS[0]
                              ? "#111827"
                              : color,
                        width: option.dot,
                        height: option.dot,
                      }}
                    />
                  </button>
                ))}
              </div>
            )}
          </>
        ) : role === "student" ? (
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <p className="text-xs text-stone-500">
              {drawRequestPending
                ? "Waiting for your tutor to let you draw"
                : floor.board
                  ? `${floor.board.name} is drawing. You can watch.`
                  : "Ask to draw if you want to show a question"}
            </p>
            <Button
              type="button"
              size="sm"
              variant={drawRequestPending ? "outline" : "default"}
              className="h-8 rounded-full"
              disabled={floor.busy}
              onClick={() => {
                const task = drawRequestPending ? floor.cancel("board") : floor.request("board");
                void task.catch((error: unknown) => {
                  toast.error(error instanceof Error ? error.message : "Could not ask to draw");
                });
              }}
            >
              {drawRequestPending ? "Cancel" : "Ask to draw"}
            </Button>
          </div>
        ) : (
          <p className="text-xs text-stone-500">View only</p>
        )}

        <div className="ml-auto flex items-center gap-1">
          {canManageBoard && <CelebrateButton compact className="h-8 w-8 rounded-full p-0 text-base" />}
          <div className="relative" ref={lookRef}>
            <button
              type="button"
              className="flex h-8 items-center gap-1.5 rounded-full border border-stone-200 bg-white pl-2 pr-2.5 text-xs text-stone-600 shadow-sm hover:bg-stone-50"
              onClick={() => setLookOpen((open) => !open)}
              aria-expanded={lookOpen}
              aria-label="Board colour"
              title="Board colour"
            >
              <Palette className="h-3.5 w-3.5" aria-hidden />
              <span
                className="h-4 w-4 rounded-full border border-black/15"
                style={{ backgroundColor: surface.paper }}
                aria-hidden
              />
            </button>
            {lookOpen && (
              <div className="absolute right-0 top-10 z-50 w-72 rounded-2xl border border-stone-200 bg-white p-3 text-stone-700 shadow-xl">
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Board colour</p>
                {role === "student" && tutorTheme ? (
                  <p className="mt-2 text-sm text-stone-500">Your tutor picked the board colour for the class.</p>
                ) : (
                  <>
                    <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1">
                      {[
                        { id: "system" as const, label: "System", icon: Monitor },
                        { id: "white" as const, label: "Light", icon: Sun },
                        { id: "dark" as const, label: "Dark", icon: Moon },
                      ].map((option) => {
                        const Icon = option.icon;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            className={cn(
                              "flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium text-stone-600",
                              theme === option.id && "bg-white text-stone-900 shadow-sm"
                            )}
                            onClick={() => chooseTheme(option.id)}
                            aria-pressed={theme === option.id}
                          >
                            <Icon className="h-3.5 w-3.5" aria-hidden />
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-3 grid grid-cols-5 gap-2">
                      {BOARD_SURFACES.map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          className={cn(
                            "flex flex-col items-center gap-1 rounded-lg p-1 text-[10px] text-stone-500 hover:bg-stone-50",
                            theme === option.id && "text-stone-900"
                          )}
                          onClick={() => chooseTheme(option.id)}
                          aria-pressed={theme === option.id}
                          title={option.label}
                        >
                          <span
                            className={cn(
                              "h-8 w-8 rounded-lg border border-black/10 shadow-inner",
                              theme === option.id && "ring-2 ring-primary ring-offset-1"
                            )}
                            style={{ backgroundColor: option.paper }}
                          />
                          {option.label}
                        </button>
                      ))}
                    </div>
                    <p className="mt-3 text-xs text-stone-500">
                      {role === "tutor"
                        ? "Everyone in the class sees the colour you pick."
                        : "Only you see this colour."}
                    </p>
                    {role === "tutor" && tutorTheme && (
                      <button
                        type="button"
                        className="mt-1 text-xs font-medium text-primary hover:underline"
                        onClick={releaseTheme}
                      >
                        Let students choose their own
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
          <label className="flex h-8 items-center gap-1 rounded-full border border-stone-200 bg-white pl-2 pr-1 text-xs text-stone-600 shadow-sm">
            <Grid3x3 className="h-3.5 w-3.5" aria-hidden />
            <span className="sr-only">Board background</span>
            <select
              className="h-7 cursor-pointer bg-transparent pr-1 text-xs outline-none"
              value={background}
              onChange={(event) => chooseBackground(event.target.value as BoardBackground)}
              aria-label="Board background"
            >
              {BACKGROUNDS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="h-8 w-8 rounded-full"
            onClick={() => void downloadPage()}
            aria-label="Download this page"
            title="Download this page"
          >
            <Download className="h-4 w-4" />
          </Button>
          {canManageBoard && floor.board && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 rounded-full px-2"
              disabled={floor.busy}
              onClick={() => {
                void floor.revoke("board", floor.board?.identity ?? "").catch((error: unknown) => {
                  toast.error(error instanceof Error ? error.message : "Could not take back the pen");
                });
              }}
            >
              Take back {floor.board.name}&apos;s pen
            </Button>
          )}
          <Button
            type="button"
            size="icon"
            variant="outline"
            className="h-8 w-8"
            onClick={() => setLarge((value) => !value)}
            aria-label={large ? "Shrink whiteboard" : "Enlarge whiteboard"}
          >
            {large ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
          {canDraw && (
            <Button type="button" size="icon" variant="outline" className="h-8 w-8" onClick={undo} aria-label="Undo my last stroke" title="Undo (Ctrl+Z)">
              <Undo2 className="h-4 w-4" />
            </Button>
          )}
          {canManageBoard && (
            <Button type="button" size="icon" variant="outline" className="h-8 w-8" onClick={clear} aria-label="Clear this page">
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          {canManageBoard && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 gap-1 rounded-full px-2.5"
              disabled={floor.busy}
              onClick={() => {
                setLarge(false);
                void floor.setBoardOpen(false).catch((error: unknown) => {
                  toast.error(error instanceof Error ? error.message : "Could not close the whiteboard");
                });
              }}
              aria-label="Close the whiteboard for everyone"
              title="Close the whiteboard (your writing stays for later)"
            >
              <X className="h-4 w-4" />
              Close
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 overflow-x-auto border-b border-stone-200 bg-white px-2 py-1.5">
        {pages.map((_, index) => (
          <button
            key={`page-${index}`}
            type="button"
            className={cn(
              "shrink-0 rounded-full px-3 py-1 text-xs font-medium",
              index === activePage
                ? "bg-primary text-primary-foreground"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            )}
            onClick={() => selectPage(index)}
            aria-pressed={index === activePage}
          >
            Page {index + 1}
          </button>
        ))}
        {canManageBoard && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 shrink-0 rounded-full px-2"
            onClick={addPage}
            disabled={pages.length >= MAX_WHITEBOARD_PAGES}
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            Page
          </Button>
        )}
      </div>

      <div
        ref={scrollerRef}
        className="relative min-h-0 flex-1 overflow-y-auto"
        style={{ backgroundColor: surface.paper }}
      >
        <canvas
          ref={canvasRef}
          style={{ height: pageHeight }}
          className={cn(
            "block w-full",
            canDraw && "touch-none",
            canDraw && role === "tutor" && !large && "cursor-zoom-in",
            canDraw &&
              (role !== "tutor" || large) &&
              (tool === "eraser" ? "cursor-cell" : tool === "stamp" ? "cursor-copy" : tool === "select" ? (selectDrag?.kind === "move" ? "cursor-grabbing" : "cursor-default") : "cursor-crosshair"),
            !canDraw && "cursor-default"
          )}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
        />
        <Dialog open={clearOpen} onOpenChange={setClearOpen}>
          <DialogContent className="z-[60] max-w-md gap-0 overflow-hidden p-0">
            <div className="bg-gradient-to-b from-amber-50 to-white px-6 pb-2 pt-6 dark:from-amber-950/40 dark:to-background">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                <Eraser className="h-7 w-7" />
              </div>
              <DialogHeader className="space-y-2 text-center sm:text-center">
                <DialogTitle className="text-xl">Clear this page?</DialogTitle>
                <DialogDescription className="text-sm leading-relaxed">
                  Page {activePage + 1} will be erased for everyone in this session. Other pages stay as they are.
                </DialogDescription>
              </DialogHeader>
            </div>
            <div className="flex flex-col-reverse gap-2 border-t bg-muted/40 px-6 py-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" className="rounded-xl" onClick={() => setClearOpen(false)}>
                Keep writing
              </Button>
              <Button type="button" variant="destructive" className="rounded-xl" onClick={confirmClear}>
                <Eraser className="mr-2 h-4 w-4" />
                Clear page
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        {strokes.length === 0 && !live && (
          <p
            className={cn(
              "pointer-events-none absolute inset-x-0 top-6 px-4 text-center text-sm",
              surface.dark ? "text-slate-400" : "text-stone-400"
            )}
          >
            {canDraw
              ? grantedDraw
                ? "Draw or write your question. Everyone in this class can see it."
                : large
                  ? "Scroll for more room on this page. Add a page when you want a fresh board, and switch back anytime."
                  : "Tap the whiteboard to enlarge it for teaching. Scroll for more writing room."
              : floor.board
                ? `${floor.board.name} is drawing. Everyone else can watch.`
                : "Follow along here. Ask to draw if you want to show a question on the board."}
          </p>
        )}
      </div>
    </section>
  );
}
