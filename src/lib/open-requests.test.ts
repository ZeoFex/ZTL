import assert from "node:assert/strict";
import { test } from "node:test";
import { openRequestActionError, openRequestShownStatus, tutorSubjectKeys } from "./open-requests";

const now = new Date("2026-12-24T10:00:00Z");
const later = new Date("2026-12-24T15:00:00Z");
const earlier = new Date("2026-12-24T09:00:00Z");

test("an open request past its time shows as expired", () => {
  assert.equal(openRequestShownStatus({ status: "OPEN", proposedAt: earlier }, now), "EXPIRED");
  assert.equal(openRequestShownStatus({ status: "OPEN", proposedAt: later }, now), "OPEN");
  assert.equal(openRequestShownStatus({ status: "TAKEN", proposedAt: earlier }, now), "TAKEN");
});

test("only tutors take, only the student withdraws, and a taken class is gone", () => {
  const open = { studentId: "s1", status: "OPEN" as const, proposedAt: later };
  assert.equal(openRequestActionError({ action: "take", actorId: "t1", actorRole: "TUTOR", request: open, now }), null);
  assert.match(openRequestActionError({ action: "take", actorId: "s2", actorRole: "STUDENT", request: open, now })!, /Only tutors/);
  assert.match(
    openRequestActionError({ action: "take", actorId: "t2", actorRole: "TUTOR", request: { ...open, status: "TAKEN" }, now })!,
    /Another tutor/
  );
  assert.match(
    openRequestActionError({ action: "take", actorId: "t1", actorRole: "TUTOR", request: { ...open, proposedAt: earlier }, now })!,
    /passed/
  );
  assert.equal(openRequestActionError({ action: "cancel", actorId: "s1", actorRole: "STUDENT", request: open, now }), null);
  assert.match(openRequestActionError({ action: "cancel", actorId: "s2", actorRole: "STUDENT", request: open, now })!, /Only the student/);
});

test("a tutor's subjects come from the profile and lecture subjects", () => {
  const key = (name: string) => name.trim().toLowerCase();
  const keys = tutorSubjectKeys(["Maths ", "Physics"], ["chemistry"], key);
  assert.deepEqual([...keys].sort(), ["chemistry", "maths", "physics"]);
});
