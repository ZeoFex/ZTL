import {
  BOARD_SURFACES,
  inkFor,
  isShapeTool,
  stampEmoji,
  type BoardBackground,
  type BoardSurface,
  type WhiteboardStroke,
} from "@/lib/whiteboard";

const WHITE_BOARD: BoardSurface = BOARD_SURFACES[0];
const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Twemoji Mozilla", sans-serif';

function lineWidthFor(stroke: WhiteboardStroke, width: number) {
  if (stroke.tool === "eraser") return Math.max(10, stroke.width * width);
  if (stroke.tool === "highlighter") return Math.max(10, stroke.width * width * 3);
  return Math.max(0.75, stroke.width * width);
}

function drawStamp(ctx: CanvasRenderingContext2D, width: number, height: number, stroke: WhiteboardStroke) {
  const point = stroke.points[0];
  const size = Math.max(16, stroke.width * width);
  ctx.save();
  ctx.font = `${Math.round(size)}px ${EMOJI_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(stampEmoji(stroke.stamp), point.x * width, point.y * height);
  ctx.restore();
}

/** Each segment gets the next colour of the rainbow. */
function drawRainbow(ctx: CanvasRenderingContext2D, width: number, height: number, stroke: WhiteboardStroke) {
  const points = stroke.points;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = lineWidthFor(stroke, width);
  if (points.length === 1) {
    ctx.fillStyle = "hsl(0 85% 55%)";
    ctx.beginPath();
    ctx.arc(points[0].x * width, points[0].y * height, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 1; i < points.length; i += 1) {
    ctx.strokeStyle = `hsl(${(i * 14) % 360} 85% 55%)`;
    ctx.beginPath();
    ctx.moveTo(points[i - 1].x * width, points[i - 1].y * height);
    ctx.lineTo(points[i].x * width, points[i].y * height);
    ctx.stroke();
  }
  ctx.restore();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  size: number
) {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - size * Math.cos(angle - Math.PI / 7), toY - size * Math.sin(angle - Math.PI / 7));
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - size * Math.cos(angle + Math.PI / 7), toY - size * Math.sin(angle + Math.PI / 7));
  ctx.stroke();
}

export function drawStroke(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  stroke: WhiteboardStroke,
  surface: BoardSurface = WHITE_BOARD
) {
  const points = stroke.points;
  if (points.length === 0) return;
  if (stroke.tool === "stamp") return drawStamp(ctx, width, height, stroke);
  if (stroke.tool === "rainbow") return drawRainbow(ctx, width, height, stroke);

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = lineWidthFor(stroke, width);
  ctx.strokeStyle = inkFor(stroke.color, surface);
  ctx.globalCompositeOperation = stroke.tool === "eraser" ? "destination-out" : "source-over";
  if (stroke.tool === "eraser") ctx.strokeStyle = "#000000";
  if (stroke.tool === "highlighter") {
    ctx.globalAlpha = 0.32;
    ctx.lineCap = "butt";
  }

  if (isShapeTool(stroke.tool)) {
    const start = points[0];
    const end = points[points.length - 1];
    const x1 = start.x * width;
    const y1 = start.y * height;
    const x2 = end.x * width;
    const y2 = end.y * height;
    ctx.beginPath();
    if (stroke.tool === "rect") {
      ctx.rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
    } else if (stroke.tool === "ellipse") {
      ctx.ellipse(
        (x1 + x2) / 2,
        (y1 + y2) / 2,
        Math.max(1, Math.abs(x2 - x1) / 2),
        Math.max(1, Math.abs(y2 - y1) / 2),
        0,
        0,
        Math.PI * 2
      );
    } else {
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
    if (stroke.tool === "arrow") {
      drawArrowHead(ctx, x1, y1, x2, y2, Math.max(12, ctx.lineWidth * 4));
    }
    ctx.restore();
    return;
  }

  ctx.beginPath();
  const px = (i: number) => points[i].x * width;
  const py = (i: number) => points[i].y * height;
  ctx.moveTo(px(0), py(0));
  if (points.length === 1) {
    ctx.lineTo(px(0) + 0.01, py(0) + 0.01);
  } else if (points.length === 2) {
    ctx.lineTo(px(1), py(1));
  } else {
    // Curve through the midpoints for smooth handwriting instead of jagged segments.
    for (let i = 1; i < points.length - 1; i += 1) {
      const midX = (px(i) + px(i + 1)) / 2;
      const midY = (py(i) + py(i + 1)) / 2;
      ctx.quadraticCurveTo(px(i), py(i), midX, midY);
    }
    const last = points.length - 1;
    ctx.lineTo(px(last), py(last));
  }
  ctx.stroke();
  ctx.restore();
}

/** Paper and an optional pattern, drawn behind ink that is already on the canvas. */
function paintPaperBehind(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  background: BoardBackground,
  surface: BoardSurface
) {
  ctx.save();
  ctx.globalCompositeOperation = "destination-over";
  if (background === "lines" || background === "grid") {
    ctx.strokeStyle = surface.dark ? "rgba(255,255,255,0.14)" : "rgba(15,23,42,0.11)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    const step = background === "lines" ? 36 : 32;
    for (let y = step; y < height; y += step) {
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(width, Math.round(y) + 0.5);
    }
    if (background === "grid") {
      for (let x = step; x < width; x += step) {
        ctx.moveTo(Math.round(x) + 0.5, 0);
        ctx.lineTo(Math.round(x) + 0.5, height);
      }
    }
    ctx.stroke();
  } else if (background === "dots") {
    ctx.fillStyle = surface.dark ? "rgba(255,255,255,0.26)" : "rgba(15,23,42,0.22)";
    const step = 28;
    for (let y = step; y < height; y += step) {
      for (let x = step; x < width; x += step) {
        ctx.fillRect(x - 1, y - 1, 2, 2);
      }
    }
  }
  ctx.fillStyle = surface.paper;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function paintPage(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  strokes: WhiteboardStroke[],
  pageLabel: string | null,
  background: BoardBackground,
  surface: BoardSurface = WHITE_BOARD
) {
  // Ink first, so the eraser removes ink only; the paper goes in behind it.
  ctx.clearRect(0, 0, width, height);
  for (const stroke of strokes) drawStroke(ctx, width, height, stroke, surface);
  paintPaperBehind(ctx, width, height, background, surface);

  if (pageLabel) {
    ctx.fillStyle = surface.dark ? "#cbd5e1" : "#94a3b8";
    ctx.font = "20px sans-serif";
    ctx.fillText(pageLabel, 24, 32);
  }
}

export function paintBoard(
  canvas: HTMLCanvasElement,
  strokes: WhiteboardStroke[],
  live: WhiteboardStroke | null,
  background: BoardBackground = "plain",
  surface: BoardSurface = WHITE_BOARD
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  const pixelWidth = Math.round(width * dpr);
  const pixelHeight = Math.round(height * dpr);

  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  paintPage(ctx, width, height, live ? [...strokes, live] : strokes, null, background, surface);
}

async function canvasFile(canvas: HTMLCanvasElement, name: string, type: string, quality?: number) {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), type, quality);
  });
  return blob ? new File([blob], name, { type }) : null;
}

export async function renderWhiteboardJpeg(pages: WhiteboardStroke[][]): Promise<File | null> {
  if (!pages.some((page) => page.length > 0)) return null;

  const width = 1000;
  const height = 1400;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height * pages.length;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Each page is painted on its own canvas so the eraser cannot reach other pages.
  const page = document.createElement("canvas");
  page.width = width;
  page.height = height;
  const pageCtx = page.getContext("2d");
  if (!pageCtx) return null;
  pages.forEach((strokes, index) => {
    paintPage(pageCtx, width, height, strokes, `Page ${index + 1}`, "plain");
    ctx.drawImage(page, 0, index * height);
  });

  return canvasFile(canvas, "whiteboard.jpg", "image/jpeg", 0.86);
}

/** One page as a PNG, for "Download page". */
export async function renderWhiteboardPagePng(
  strokes: WhiteboardStroke[],
  background: BoardBackground,
  pageNumber: number,
  surface: BoardSurface = WHITE_BOARD
): Promise<File | null> {
  const width = 1400;
  const height = 1960;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  paintPage(ctx, width, height, strokes, null, background, surface);
  return canvasFile(canvas, `whiteboard-page-${pageNumber}.png`, "image/png");
}
