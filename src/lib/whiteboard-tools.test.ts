import assert from "node:assert/strict";
import test from "node:test";
import { parseBoardOp } from "./whiteboard";

function stroke(tool: string) {
  return {
    type: "stroke",
    page: 0,
    stroke: { id: "a", authorId: "t", tool, color: "#111827", width: 0.006, points: [{ x: 0.1, y: 0.1 }, { x: 0.4, y: 0.4 }] },
  };
}

test("the board accepts the new tools and refuses unknown ones", () => {
  for (const tool of ["pen", "highlighter", "eraser", "line", "arrow", "rect", "ellipse"]) {
    assert.ok(parseBoardOp(stroke(tool)), tool);
  }
  assert.equal(parseBoardOp(stroke("spray")), null);
});

import {
  applyBoardOp as applyOp,
  boundsOf,
  normalizeBox,
  parseBoardOp as parseOp,
  shiftedCopies,
  strokesInBox,
  type WhiteboardStroke as Stroke,
} from "./whiteboard";

const mk = (id: string, x: number, y: number, tool: Stroke["tool"] = "pen"): Stroke => ({
  id,
  authorId: "tutor-1",
  tool,
  color: "#111827",
  width: 0.006,
  points: [
    { x, y },
    { x: x + 0.05, y: y + 0.05 },
  ],
});

test("select box picks strokes it touches, never eraser marks", () => {
  const strokes = [mk("a", 0.1, 0.1), mk("b", 0.6, 0.6), mk("c", 0.12, 0.12, "eraser")];
  const picked = strokesInBox(strokes, normalizeBox({ x: 0.3, y: 0.3 }, { x: 0.05, y: 0.05 }));
  assert.deepEqual(picked.map((s) => s.id), ["a"]);
});

test("copies get new ids and stay on the page", () => {
  let n = 0;
  const copies = shiftedCopies([mk("a", 0.9, 0.9)], 0.5, 0.5, "me", () => `n${++n}`);
  assert.equal(copies[0].id, "n1");
  assert.equal(copies[0].authorId, "me");
  const box = boundsOf(copies)!;
  assert.ok(box.x1 <= 1 && box.y1 <= 1);
});

test("a batch moves strokes in one step and survives parsing", () => {
  const doc = { pages: [[mk("a", 0.1, 0.1), mk("b", 0.5, 0.5)]], activePage: 0 };
  const moved = shiftedCopies([doc.pages[0][0]], 0.2, 0, "tutor-1", () => "a2");
  const op = parseOp(JSON.parse(JSON.stringify({ type: "batch", page: 0, remove: ["a"], add: moved })));
  assert.ok(op && op.type === "batch");
  const next = applyOp(doc, op!);
  assert.deepEqual(next.pages[0].map((s) => s.id), ["b", "a2"]);
  assert.equal(parseOp({ type: "batch", page: 0, remove: [], add: [] }), null);
  assert.equal(parseOp({ type: "batch", page: 0, remove: ["x"], add: [{ id: "bad" }] }), null);
});

import { boardSurface, inkFor, isBoardTheme } from "./whiteboard";

test("rainbow pen and stickers are accepted; unknown stickers are refused", () => {
  assert.ok(parseBoardOp(stroke("rainbow")));
  const sticker = (stamp: unknown) => ({
    type: "stroke",
    page: 0,
    stroke: { id: "s", authorId: "t", tool: "stamp", color: "#111827", width: 0.055, stamp, points: [{ x: 0.5, y: 0.5 }] },
  });
  assert.ok(parseBoardOp(sticker("star")));
  assert.equal(parseBoardOp(sticker("bomb")), null);
  assert.equal(parseBoardOp(sticker(undefined)), null);
});

test("the finest pen (a third of the old thinnest) is valid", () => {
  const fine = stroke("pen");
  fine.stroke.width = 0.001;
  assert.ok(parseBoardOp(fine));
});

test("board colours: system follows the device, black ink turns white on dark boards", () => {
  assert.equal(boardSurface("system", false).id, "white");
  assert.equal(boardSurface("system", true).id, "dark");
  assert.equal(boardSurface("chalk").dark, true);
  assert.equal(inkFor("#111827", boardSurface("chalk")), "#f8fafc");
  assert.equal(inkFor("#111827", boardSurface("cream")), "#111827");
  assert.equal(inkFor("#dc2626", boardSurface("dark")), "#dc2626");
  assert.ok(isBoardTheme("night"));
  assert.ok(!isBoardTheme("purple-rain"));
});
