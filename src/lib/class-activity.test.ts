import assert from "node:assert/strict";
import { test } from "node:test";
import {
  emptyActivity,
  formatClock,
  normalizeActivity,
  reduceActivity,
  timerDisplayMs,
  viewActivity,
} from "./class-activity";

const amy = { identity: "amy", name: "Amy" };
const ben = { identity: "ben", name: "Ben" };

test("hands: raise once, spotlight lowers the hand", () => {
  let state = reduceActivity(emptyActivity(), { type: "hand-raise", ...amy, at: 1 });
  const same = reduceActivity(state, { type: "hand-raise", ...amy, at: 2 });
  assert.equal(same, state);
  state = reduceActivity(state, { type: "hand-raise", ...ben, at: 3 });
  assert.deepEqual(state.hands.map((h) => h.identity), ["amy", "ben"]);
  state = reduceActivity(state, { type: "spotlight", person: amy });
  assert.equal(state.spotlight?.identity, "amy");
  assert.deepEqual(state.hands.map((h) => h.identity), ["ben"]);
  // Students only see their own hand.
  assert.equal(viewActivity(state, "student", "amy").hands.length, 0);
  assert.equal(viewActivity(state, "tutor", "t").hands.length, 1);
});

test("poll: answers hidden from students until revealed", () => {
  let state = reduceActivity(emptyActivity(), {
    type: "poll-start",
    id: "p1",
    question: " 2 + 2 ? ",
    options: ["3", "4", "", "5"],
    correct: 1,
    at: 1,
  });
  assert.deepEqual(state.poll?.options, ["3", "4", "5"]);
  assert.equal(state.poll?.question, "2 + 2 ?");
  state = reduceActivity(state, { type: "poll-answer", ...amy, choice: 1 });
  state = reduceActivity(state, { type: "poll-answer", ...ben, choice: 0 });
  assert.equal(reduceActivity(state, { type: "poll-answer", ...ben, choice: 9 }), state);

  const studentView = viewActivity(state, "student", "amy").poll!;
  assert.equal(studentView.counts, null);
  assert.equal(studentView.correct, null);
  assert.equal(studentView.answers, null);
  assert.equal(studentView.myChoice, 1);
  assert.equal(studentView.total, 2);

  const tutorView = viewActivity(state, "tutor", "t").poll!;
  assert.deepEqual(tutorView.counts, [1, 1, 0]);
  assert.equal(tutorView.correct, 1);

  state = reduceActivity(state, { type: "poll-reveal" });
  assert.equal(state.poll?.open, false);
  assert.equal(reduceActivity(state, { type: "poll-answer", ...amy, choice: 0 }), state);
  const revealed = viewActivity(state, "student", "ben").poll!;
  assert.deepEqual(revealed.counts, [1, 1, 0]);
  assert.equal(revealed.correct, 1);
});

test("timer: pause keeps time, countdown stops at zero", () => {
  let state = reduceActivity(emptyActivity(), {
    type: "timer-set",
    id: "t1",
    mode: "timer",
    durationMs: 60_000,
    at: 1_000,
  });
  assert.equal(timerDisplayMs(state.timer!, 11_000), 50_000);
  state = reduceActivity(state, { type: "timer-pause", at: 21_000 });
  assert.equal(timerDisplayMs(state.timer!, 99_000), 40_000);
  state = reduceActivity(state, { type: "timer-start", at: 100_000 });
  assert.equal(timerDisplayMs(state.timer!, 200_000), 0);
  assert.equal(formatClock(65_000), "1:05");
  assert.equal(formatClock(3_725_000), "1:02:05");

  const watch = reduceActivity(emptyActivity(), {
    type: "timer-set",
    id: "s",
    mode: "stopwatch",
    durationMs: 0,
    at: 0,
  });
  assert.equal(timerDisplayMs(watch.timer!, 5_000), 5_000);
});

test("buzzer keeps press order and ignores repeats and late presses", () => {
  let state = reduceActivity(emptyActivity(), { type: "buzzer-open", id: "b", at: 0 });
  state = reduceActivity(state, { type: "buzzer-press", ...ben, at: 5 });
  state = reduceActivity(state, { type: "buzzer-press", ...amy, at: 6 });
  assert.equal(reduceActivity(state, { type: "buzzer-press", ...ben, at: 7 }), state);
  assert.deepEqual(state.buzzer?.presses.map((p) => p.identity), ["ben", "amy"]);
  state = reduceActivity(state, { type: "buzzer-close" });
  assert.equal(reduceActivity(state, { type: "buzzer-press", identity: "c", name: "C", at: 8 }), state);
});

test("stars never go below zero; normalize survives junk", () => {
  let state = reduceActivity(emptyActivity(), { type: "star", ...amy, delta: 1 });
  state = reduceActivity(state, { type: "star", ...amy, delta: 1 });
  assert.equal(state.stars.amy.count, 2);
  state = reduceActivity(state, { type: "star", ...ben, delta: -1 });
  assert.equal(state.stars.ben, undefined);
  assert.deepEqual(normalizeActivity("nope"), emptyActivity());
  assert.equal(normalizeActivity({ poll: { id: 1 } }).poll, null);
});

test("present: open, follow pages, clamp, switch file, close", () => {
  let state = reduceActivity(emptyActivity(), {
    type: "present-open",
    materialId: "m1",
    name: "Algebra slides",
    kind: "pdf",
    at: 1,
  });
  assert.equal(state.present?.page, 1);
  assert.equal(state.present?.pages, null);
  state = reduceActivity(state, { type: "present-page", page: 4 });
  assert.equal(state.present?.page, 4);
  state = reduceActivity(state, { type: "present-pages", materialId: "m1", pages: 3 });
  assert.equal(state.present?.pages, 3);
  assert.equal(state.present?.page, 3);
  state = reduceActivity(state, { type: "present-page", page: 9 });
  assert.equal(state.present?.page, 3);
  // A page count for an older file is ignored.
  assert.equal(reduceActivity(state, { type: "present-pages", materialId: "old", pages: 10 }), state);
  state = reduceActivity(state, { type: "present-open", materialId: "m2", name: "Map", kind: "image", at: 2 });
  assert.deepEqual([state.present?.materialId, state.present?.page, state.present?.pages], ["m2", 1, 1]);
  state = reduceActivity(state, { type: "present-close" });
  assert.equal(state.present, null);
  assert.equal(reduceActivity(state, { type: "present-page", page: 2 }), state);
  assert.equal(normalizeActivity({ present: { materialId: 5 } }).present, null);
});
