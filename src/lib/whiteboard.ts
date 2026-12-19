export const WHITEBOARD_TOPIC = "whiteboard";

export const WHITEBOARD_COLORS = [
  "#111827",
  "#2563eb",
  "#dc2626",
  "#16a34a",
  "#9333ea",
  "#ea580c",
  "#0891b2",
  "#db2777",
  "#facc15",
] as const;

/** Freehand tools draw a path; shape tools use the first and last point. */
export const FREEHAND_TOOLS = ["pen", "highlighter", "eraser", "rainbow"] as const;
export const SHAPE_TOOLS = ["line", "arrow", "rect", "ellipse"] as const;
/** A sticker placed with one tap. */
export const STAMP_TOOL = "stamp" as const;
export type WhiteboardTool =
  | (typeof FREEHAND_TOOLS)[number]
  | (typeof SHAPE_TOOLS)[number]
  | typeof STAMP_TOOL;

/** Stickers for the board. Kept as ids so old and new clients agree. */
export const STAMPS = [
  { id: "star", emoji: "⭐", label: "Star" },
  { id: "heart", emoji: "❤️", label: "Heart" },
  { id: "smile", emoji: "😊", label: "Smile" },
  { id: "thumb", emoji: "👍", label: "Thumbs up" },
  { id: "check", emoji: "✅", label: "Tick" },
  { id: "trophy", emoji: "🏆", label: "Trophy" },
  { id: "rocket", emoji: "🚀", label: "Rocket" },
  { id: "party", emoji: "🎉", label: "Party" },
  { id: "bulb", emoji: "💡", label: "Idea" },
  { id: "flower", emoji: "🌸", label: "Flower" },
  { id: "sun", emoji: "☀️", label: "Sun" },
  { id: "apple", emoji: "🍎", label: "Apple" },
  { id: "cat", emoji: "🐱", label: "Cat" },
  { id: "dog", emoji: "🐶", label: "Dog" },
  { id: "question", emoji: "❓", label: "Question" },
  { id: "hundred", emoji: "💯", label: "100" },
] as const;
export type StampId = (typeof STAMPS)[number]["id"];
const STAMP_IDS: readonly string[] = STAMPS.map((stamp) => stamp.id);

export function stampEmoji(id: string | undefined) {
  return STAMPS.find((stamp) => stamp.id === id)?.emoji ?? "⭐";
}

/** Sticker sizes, as a share of the board's width. */
export const STAMP_SIZES = [
  { id: "s", value: 0.035, label: "Small" },
  { id: "m", value: 0.055, label: "Medium" },
  { id: "l", value: 0.08, label: "Large" },
] as const;

export function isShapeTool(tool: WhiteboardTool): tool is (typeof SHAPE_TOOLS)[number] {
  return (SHAPE_TOOLS as readonly string[]).includes(tool);
}

const ALL_TOOLS: readonly string[] = [...FREEHAND_TOOLS, ...SHAPE_TOOLS, STAMP_TOOL];

/** How the board looks behind the ink. Each viewer picks their own. */
export type BoardBackground = "plain" | "lines" | "grid" | "dots";

/** The board's colour. On dark boards black ink is shown as white. */
export const BOARD_SURFACES = [
  { id: "white", label: "White", paper: "#ffffff", dark: false },
  { id: "cream", label: "Cream", paper: "#fdf6e3", dark: false },
  { id: "sky", label: "Sky", paper: "#e0f2fe", dark: false },
  { id: "mint", label: "Mint", paper: "#dcfce7", dark: false },
  { id: "lemon", label: "Lemon", paper: "#fef9c3", dark: false },
  { id: "pink", label: "Pink", paper: "#fce7f3", dark: false },
  { id: "lavender", label: "Lavender", paper: "#ede9fe", dark: false },
  { id: "dark", label: "Dark", paper: "#111827", dark: true },
  { id: "chalk", label: "Chalkboard", paper: "#1e3a2f", dark: true },
  { id: "night", label: "Night blue", paper: "#0f1e3d", dark: true },
] as const;
export type BoardSurfaceId = (typeof BOARD_SURFACES)[number]["id"];
export type BoardSurface = (typeof BOARD_SURFACES)[number];
/** "system" follows the device's light or dark setting. */
export type BoardTheme = BoardSurfaceId | "system";

export function isBoardTheme(value: unknown): value is BoardTheme {
  return value === "system" || BOARD_SURFACES.some((surface) => surface.id === value);
}

export function boardSurface(theme: BoardTheme | null | undefined, systemDark = false): BoardSurface {
  const id = !theme || theme === "system" ? (systemDark ? "dark" : "white") : theme;
  return BOARD_SURFACES.find((surface) => surface.id === id) ?? BOARD_SURFACES[0];
}

/** Black ink is unreadable on a dark board, so it is drawn white there (and the reverse). */
export function inkFor(color: string, surface: BoardSurface) {
  if (surface.dark && color.toLowerCase() === WHITEBOARD_COLORS[0]) return "#f8fafc";
  return color;
}

export const MAX_WHITEBOARD_PAGES = 8;

export type WhiteboardPoint = { x: number; y: number };

export type WhiteboardStroke = {
  id: string;
  authorId: string;
  tool: WhiteboardTool;
  color: string;
  width: number;
  points: WhiteboardPoint[];
  /** Sticker id, for the stamp tool. */
  stamp?: string;
};

export type BoardDocument = {
  pages: WhiteboardStroke[][];
  activePage: number;
};

export type BoardOp =
  | { type: "stroke"; page: number; stroke: WhiteboardStroke }
  | { type: "undo"; page: number; id: string }
  | { type: "clear"; page: number }
  | { type: "add-page" }
  /** Remove some strokes and add others in one step: move, paste, cut and delete. */
  | { type: "batch"; page: number; remove: string[]; add: WhiteboardStroke[] };

export const MAX_BATCH = 120;

const MAX_POINTS = 280;
const MAX_STROKES = 240;

export function blankDocument(): BoardDocument {
  return { pages: [[]], activePage: 0 };
}

function copyPages(pages: WhiteboardStroke[][]): WhiteboardStroke[][] {
  return pages.length > 0 ? pages.map((page) => [...page]) : [[]];
}

export function applyBoardOp(doc: BoardDocument, op: BoardOp): BoardDocument {
  const pages = copyPages(doc.pages);

  if (op.type === "add-page") {
    if (pages.length >= MAX_WHITEBOARD_PAGES) {
      return { pages, activePage: Math.min(doc.activePage, pages.length - 1) };
    }
    pages.push([]);
    return { pages, activePage: pages.length - 1 };
  }

  if (!Number.isInteger(op.page) || op.page < 0 || op.page >= pages.length) {
    return doc;
  }

  if (op.type === "clear") {
    pages[op.page] = [];
    return { pages, activePage: doc.activePage };
  }

  if (op.type === "undo") {
    pages[op.page] = pages[op.page].filter((stroke) => stroke.id !== op.id);
    return { pages, activePage: doc.activePage };
  }

  if (op.type === "batch") {
    const removed = new Set(op.remove);
    const kept = pages[op.page].filter((stroke) => !removed.has(stroke.id));
    const ids = new Set(kept.map((stroke) => stroke.id));
    for (const stroke of op.add) {
      if (ids.has(stroke.id)) continue;
      ids.add(stroke.id);
      kept.push(stroke);
    }
    pages[op.page] = kept.length > MAX_STROKES ? kept.slice(kept.length - MAX_STROKES) : kept;
    return { pages, activePage: doc.activePage };
  }

  if (pages[op.page].some((stroke) => stroke.id === op.stroke.id)) {
    return { pages, activePage: doc.activePage };
  }

  const strokes = [...pages[op.page], op.stroke];
  pages[op.page] =
    strokes.length > MAX_STROKES ? strokes.slice(strokes.length - MAX_STROKES) : strokes;
  return { pages, activePage: doc.activePage };
}

export function limitPoints(points: WhiteboardPoint[], max = MAX_POINTS): WhiteboardPoint[] {
  if (points.length <= max) return points;
  const stride = Math.ceil(points.length / max);
  const next: WhiteboardPoint[] = [];
  for (let i = 0; i < points.length && next.length < max; i += stride) next.push(points[i]);
  const last = points[points.length - 1];
  const tail = next[next.length - 1];
  if (next.length < max && (!tail || tail.x !== last.x || tail.y !== last.y)) next.push(last);
  return next.slice(0, max);
}

function isPoint(value: unknown): value is WhiteboardPoint {
  if (!value || typeof value !== "object") return false;
  const point = value as WhiteboardPoint;
  return (
    typeof point.x === "number" &&
    typeof point.y === "number" &&
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    point.x >= -0.02 &&
    point.x <= 1.02 &&
    point.y >= -0.02 &&
    point.y <= 1.02
  );
}

function isStroke(value: unknown): value is WhiteboardStroke {
  if (!value || typeof value !== "object") return false;
  const stroke = value as WhiteboardStroke;
  if (typeof stroke.id !== "string" || stroke.id.length < 1 || stroke.id.length > 80) return false;
  if (typeof stroke.authorId !== "string" || stroke.authorId.length < 1 || stroke.authorId.length > 128) {
    return false;
  }
  if (typeof stroke.tool !== "string" || !ALL_TOOLS.includes(stroke.tool)) return false;
  if (typeof stroke.color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(stroke.color)) return false;
  if (typeof stroke.width !== "number" || stroke.width < 0.001 || stroke.width > 0.08) return false;
  if (stroke.tool === STAMP_TOOL && (typeof stroke.stamp !== "string" || !STAMP_IDS.includes(stroke.stamp))) {
    return false;
  }
  if (!Array.isArray(stroke.points) || stroke.points.length < 1 || stroke.points.length > MAX_POINTS) {
    return false;
  }
  return stroke.points.every(isPoint);
}

function readPage(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value)) return 0;
  if (value < 0 || value >= MAX_WHITEBOARD_PAGES) return -1;
  return value;
}

export function parseBoardOp(value: unknown): BoardOp | null {
  if (!value || typeof value !== "object") return null;
  const record = value as {
    type?: string;
    page?: unknown;
    id?: unknown;
    stroke?: unknown;
    remove?: unknown;
    add?: unknown;
  };
  if (record.type === "add-page") return { type: "add-page" };
  if (record.type === "clear") {
    const page = readPage(record.page);
    if (page < 0) return null;
    return { type: "clear", page };
  }
  if (record.type === "undo") {
    const page = readPage(record.page);
    if (page < 0) return null;
    if (typeof record.id !== "string" || record.id.length < 1 || record.id.length > 80) return null;
    return { type: "undo", page, id: record.id };
  }
  if (record.type === "batch") {
    const page = readPage(record.page);
    if (page < 0 || !Array.isArray(record.remove) || !Array.isArray(record.add)) return null;
    if (record.remove.length > MAX_BATCH || record.add.length > MAX_BATCH) return null;
    if (record.remove.length === 0 && record.add.length === 0) return null;
    const remove = record.remove;
    if (!remove.every((id) => typeof id === "string" && id.length > 0 && id.length <= 80)) return null;
    const add: WhiteboardStroke[] = [];
    for (const raw of record.add as WhiteboardStroke[]) {
      if (!raw || typeof raw !== "object" || !Array.isArray(raw.points)) return null;
      const stroke = { ...raw, points: limitPoints(raw.points) };
      if (!isStroke(stroke)) return null;
      add.push(stroke);
    }
    return { type: "batch", page, remove: remove as string[], add };
  }
  if (record.type === "stroke" && record.stroke && typeof record.stroke === "object") {
    const page = readPage(record.page);
    if (page < 0) return null;
    const raw = record.stroke as WhiteboardStroke;
    if (!Array.isArray(raw.points)) return null;
    const stroke = { ...raw, points: limitPoints(raw.points) };
    if (!isStroke(stroke)) return null;
    return { type: "stroke", page, stroke };
  }
  return null;
}

export function samePages(a: WhiteboardStroke[][], b: WhiteboardStroke[][]): boolean {
  if (a.length !== b.length) return false;
  for (let page = 0; page < a.length; page += 1) {
    if (a[page].length !== b[page].length) return false;
    for (let i = 0; i < a[page].length; i += 1) {
      if (a[page][i].id !== b[page][i].id) return false;
    }
  }
  return true;
}

export function pagesFromSnapshot(value: {
  pages?: unknown;
  strokes?: unknown;
}): WhiteboardStroke[][] | null {
  if (Array.isArray(value.pages)) {
    const pages = value.pages.filter((page): page is WhiteboardStroke[] => Array.isArray(page));
    return pages.length > 0 ? pages.slice(0, MAX_WHITEBOARD_PAGES) : [[]];
  }
  if (Array.isArray(value.strokes)) {
    return [value.strokes as WhiteboardStroke[]];
  }
  return null;
}

export type BoardBox = { x0: number; y0: number; x1: number; y1: number };

/** Normalise a box drawn in any direction. */
export function normalizeBox(a: WhiteboardPoint, b: WhiteboardPoint): BoardBox {
  return {
    x0: Math.min(a.x, b.x),
    y0: Math.min(a.y, b.y),
    x1: Math.max(a.x, b.x),
    y1: Math.max(a.y, b.y),
  };
}

/** Strokes that the select box touches. Eraser marks are never picked up. */
export function strokesInBox(strokes: WhiteboardStroke[], box: BoardBox): WhiteboardStroke[] {
  return strokes.filter(
    (stroke) =>
      stroke.tool !== "eraser" &&
      stroke.points.some(
        (point) => point.x >= box.x0 && point.x <= box.x1 && point.y >= box.y0 && point.y <= box.y1
      )
  );
}

export function boundsOf(strokes: WhiteboardStroke[]): BoardBox | null {
  let box: BoardBox | null = null;
  for (const stroke of strokes) {
    for (const point of stroke.points) {
      if (!box) box = { x0: point.x, y0: point.y, x1: point.x, y1: point.y };
      else {
        box.x0 = Math.min(box.x0, point.x);
        box.y0 = Math.min(box.y0, point.y);
        box.x1 = Math.max(box.x1, point.x);
        box.y1 = Math.max(box.y1, point.y);
      }
    }
  }
  return box;
}

/** Limit a move so the strokes stay on the page. */
export function clampShift(box: BoardBox, dx: number, dy: number) {
  return {
    dx: Math.min(Math.max(dx, -box.x0), 1 - box.x1),
    dy: Math.min(Math.max(dy, -box.y0), 1 - box.y1),
  };
}

/** Copies of the strokes, shifted, with fresh ids and a new author. */
export function shiftedCopies(
  strokes: WhiteboardStroke[],
  dx: number,
  dy: number,
  authorId: string,
  newId: () => string
): WhiteboardStroke[] {
  const box = boundsOf(strokes);
  const shift = box ? clampShift(box, dx, dy) : { dx: 0, dy: 0 };
  const round = (value: number) => Math.round(value * 100000) / 100000;
  return strokes.map((stroke) => ({
    ...stroke,
    id: newId(),
    authorId,
    points: stroke.points.map((point) => ({ x: round(point.x + shift.dx), y: round(point.y + shift.dy) })),
  }));
}
