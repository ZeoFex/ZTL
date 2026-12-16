import assert from "node:assert/strict";
import test from "node:test";
import { safeUploadFolder } from "./upload-document";

test("upload folders stay inside the uploads area", () => {
  assert.equal(safeUploadFolder("tutor/transcripts"), "tutor/transcripts");
  assert.equal(safeUploadFolder("/users/abc123/"), "users/abc123");
  assert.equal(safeUploadFolder("../../src"), null);
  assert.equal(safeUploadFolder("users/../../etc"), null);
  assert.equal(safeUploadFolder("users/a.b"), null);
  assert.equal(safeUploadFolder(""), null);
});
