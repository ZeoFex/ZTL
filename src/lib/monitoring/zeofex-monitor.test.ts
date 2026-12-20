import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { allowReport, errorReport, isPaymentPath, signReport } from "./zeofex-monitor";

test("signature matches the Workspace check (HMAC of ts.body)", () => {
  const body = JSON.stringify({ kind: "SERVER", title: "x" });
  const want = crypto.createHmac("sha256", "s3cret").update(`1700000000.${body}`).digest("hex");
  assert.equal(signReport("s3cret", "1700000000", body), want);
});

test("payment paths are flagged so finance is told", () => {
  assert.ok(isPaymentPath("/api/payments/webhook"));
  assert.ok(isPaymentPath("/tutor/earnings"));
  assert.ok(!isPaymentPath("/student/classes"));
});

test("errorReport turns any error into a short title", () => {
  const r = errorReport(new TypeError("boom"));
  assert.equal(r.kind, "SERVER");
  assert.equal(r.title, "TypeError: boom");
});

test("report limiter allows 20 per window per key", () => {
  const now = 1_000_000;
  for (let i = 0; i < 20; i++) assert.ok(allowReport("t", 20, 600_000, now));
  assert.ok(!allowReport("t", 20, 600_000, now));
  assert.ok(allowReport("t", 20, 600_000, now + 600_001));
});
