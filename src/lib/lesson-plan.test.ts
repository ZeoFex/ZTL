import assert from "node:assert/strict";
import test from "node:test";
import {
  dueWarning,
  lessonPhaseAt,
  lessonSplit,
  signConfirmToken,
  tutorMissedConfirm,
  verifyConfirmToken,
} from "./lesson-plan";

test("lesson split follows the owner's rule", () => {
  assert.deepEqual(lessonSplit(60), { teach: 40, recap: 10, qa: 10, total: 60 });
  assert.deepEqual(lessonSplit(120), { teach: 85, recap: 20, qa: 15, total: 120 });
  assert.deepEqual(lessonSplit(90), { teach: 60, recap: 15, qa: 15, total: 90 });
});

test("phase and time left through a one-hour lesson", () => {
  const start = new Date("2026-12-28T10:00:00Z");
  const at = (minutes: number) => lessonPhaseAt(start, 60, new Date(start.getTime() + minutes * 60_000));
  assert.equal(at(-5).phase, "before");
  assert.deepEqual([at(0).phase, at(0).phaseLeft, at(0).classLeft], ["teach", 40, 60]);
  assert.deepEqual([at(39.5).phase, at(39.5).phaseLeft], ["teach", 1]);
  assert.deepEqual([at(40).phase, at(40).phaseLeft, at(40).classLeft], ["recap", 10, 20]);
  assert.deepEqual([at(55).phase, at(55).classLeft], ["qa", 5]);
  assert.equal(at(61).phase, "over");
});

test("warnings at 30, 15 and 5 minutes left, once each", () => {
  const shown = new Set<number>();
  assert.equal(dueWarning(45, shown), null);
  assert.equal(dueWarning(30, shown), 30);
  shown.add(30);
  assert.equal(dueWarning(29, shown), null);
  assert.equal(dueWarning(14, shown), 15);
  shown.add(15);
  assert.equal(dueWarning(5, shown), 5);
  assert.equal(dueWarning(0, shown), null);
});

test("students may cancel free only when the tutor has not confirmed 15 minutes before", () => {
  const scheduledAt = new Date("2026-12-28T10:00:00Z");
  const asked = new Date("2026-12-28T09:00:00Z");
  const near = new Date("2026-12-28T09:50:00Z");
  assert.equal(tutorMissedConfirm({ confirmAskedAt: asked, tutorConfirmedAt: null, scheduledAt }, near), true);
  assert.equal(
    tutorMissedConfirm({ confirmAskedAt: asked, tutorConfirmedAt: near, scheduledAt }, near),
    false
  );
  assert.equal(
    tutorMissedConfirm({ confirmAskedAt: asked, tutorConfirmedAt: null, scheduledAt }, new Date("2026-12-28T09:30:00Z")),
    false
  );
  assert.equal(tutorMissedConfirm({ confirmAskedAt: null, tutorConfirmedAt: null, scheduledAt }, near), false);
});

test("confirm links are signed per class and person", () => {
  const token = signConfirmToken("s1", "u1");
  assert.equal(verifyConfirmToken("s1", "u1", token), true);
  assert.equal(verifyConfirmToken("s1", "u2", token), false);
  assert.equal(verifyConfirmToken("s1", "u1", "nope"), false);
});
