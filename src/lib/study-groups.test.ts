import assert from "node:assert/strict";
import { test } from "node:test";
import { generateGroupCode, normalizeGroupCode } from "./study-groups";

test("group codes are 8 easy-to-read characters", () => {
  for (let index = 0; index < 200; index += 1) {
    const code = generateGroupCode();
    assert.match(code, /^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
    assert.equal(normalizeGroupCode(code), code);
  }
});

test("typed codes are forgiving about case, spaces and dashes", () => {
  assert.equal(normalizeGroupCode("abcd 2345"), "ABCD-2345");
  assert.equal(normalizeGroupCode(" ab-cd-23-45 "), "ABCD-2345");
  assert.equal(normalizeGroupCode("ABCD234"), null);
  assert.equal(normalizeGroupCode("ABCD-0123"), null); // 0 and 1 are never used
});
