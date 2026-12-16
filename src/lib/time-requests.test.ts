import assert from "node:assert/strict";
import test from "node:test";
import { actionError, isExpired, proposedTimeError } from "./time-requests";

const now = new Date("2026-12-16T12:00:00Z");
const hour = 60 * 60 * 1000;

test("a requested time must be at least an hour ahead and within 90 days", () => {
  assert.equal(proposedTimeError(new Date(now.getTime() + 2 * hour), now), null);
  assert.match(proposedTimeError(new Date(now.getTime() + 10 * 60 * 1000), now) ?? "", /1 hour/);
  assert.match(proposedTimeError(new Date(now.getTime() + 100 * 24 * hour), now) ?? "", /90 days/);
  assert.ok(proposedTimeError(new Date("nope"), now));
});

test("only the tutor answers and only the student withdraws", () => {
  const request = { studentId: "s", tutorId: "t", status: "PENDING" as const, proposedAt: new Date(now.getTime() + hour) };
  assert.equal(actionError({ action: "accept", actorId: "t", request, now }), null);
  assert.equal(actionError({ action: "decline", actorId: "t", request, now }), null);
  assert.ok(actionError({ action: "accept", actorId: "s", request, now }));
  assert.equal(actionError({ action: "cancel", actorId: "s", request, now }), null);
  assert.ok(actionError({ action: "cancel", actorId: "t", request, now }));
});

test("an answered or past request cannot be accepted", () => {
  const past = { studentId: "s", tutorId: "t", status: "PENDING" as const, proposedAt: new Date(now.getTime() - hour) };
  assert.ok(isExpired(past, now));
  assert.match(actionError({ action: "accept", actorId: "t", request: past, now }) ?? "", /passed/);
  const done = { ...past, status: "ACCEPTED" as const, proposedAt: new Date(now.getTime() + hour) };
  assert.ok(actionError({ action: "decline", actorId: "t", request: done, now }));
});
