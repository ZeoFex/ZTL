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
