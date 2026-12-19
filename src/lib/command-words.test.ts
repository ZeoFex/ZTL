import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COMMAND_OPTION_MAX,
  POLL_EXPLAIN_MAX,
  POLL_MAX_OPTIONS,
  POLL_QUESTION_MAX,
  emptyActivity,
  reduceActivity,
  viewActivity,
} from "./class-activity";
import { COMMAND_ITEMS, COMMAND_WORDS, commandWord, itemQuiz, meaningQuiz } from "./command-words";

function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 9301 + 49297) % 233280;
    return value / 233280;
  };
}

test("every drill fits a live class poll", () => {
  const meanings = new Set(COMMAND_WORDS.map((word) => word.meaning));
  assert.equal(meanings.size, COMMAND_WORDS.length);
  const ids = new Set(COMMAND_ITEMS.map((item) => item.id));
  assert.equal(ids.size, COMMAND_ITEMS.length);
  for (const item of COMMAND_ITEMS) {
    assert.ok(commandWord(item.command), `${item.id}: unknown command word`);
    assert.ok(item.question.length <= POLL_QUESTION_MAX, item.id);
    assert.ok(item.answers.length >= 2 && item.answers.length <= POLL_MAX_OPTIONS, item.id);
    assert.ok(item.correct >= 0 && item.correct < item.answers.length, item.id);
    for (const answer of item.answers) assert.ok(answer.length <= COMMAND_OPTION_MAX, item.id);
    assert.ok(itemQuiz(item).explain.length <= POLL_EXPLAIN_MAX, item.id);
  }
});

test("meaning drill has the right meaning once, among four", () => {
  for (const word of COMMAND_WORDS) {
    const quiz = meaningQuiz(word.word, seeded(7))!;
    assert.equal(quiz.options.length, 4);
    assert.equal(quiz.options[quiz.correct], word.meaning);
    assert.equal(quiz.options.filter((option) => option === word.meaning).length, 1);
  }
  assert.equal(meaningQuiz("Ponder"), null);
});

test("full-mark drill keeps the right answer after shuffling", () => {
  for (const item of COMMAND_ITEMS) {
    for (const seed of [1, 2, 3]) {
      const quiz = itemQuiz(item, seeded(seed));
      assert.equal(quiz.options[quiz.correct], item.answers[item.correct]);
    }
  }
});

test("command drill in class: long answers kept, why shown only with results", () => {
  const item = COMMAND_ITEMS.find((entry) => entry.id === "gov-ec")!;
  const quiz = itemQuiz(item, seeded(4));
  let state = reduceActivity(emptyActivity(), {
    type: "poll-start",
    id: "d1",
    question: quiz.question,
    options: quiz.options,
    correct: quiz.correct,
    kind: "command",
    explain: quiz.explain,
    at: 1,
  });
  assert.equal(state.poll?.kind, "command");
  assert.equal(state.poll?.options[quiz.correct], item.answers[item.correct]);
  const before = viewActivity(state, "student", "amy").poll!;
  assert.equal(before.explain, null);
  assert.equal(before.kind, "command");
  assert.ok(viewActivity(state, "tutor", "t").poll!.explain);
  state = reduceActivity(state, { type: "poll-reveal" });
  assert.equal(viewActivity(state, "student", "amy").poll!.explain, quiz.explain);

  // A plain poll still cuts long answers to the normal size.
  const plain = reduceActivity(emptyActivity(), {
    type: "poll-start",
    id: "p1",
    question: "Q",
    options: ["x".repeat(300), "y"],
    correct: null,
    at: 1,
  });
  assert.equal(plain.poll?.options[0].length, 120);
  assert.equal(plain.poll?.kind, "poll");
});

test("reasons never point at answers by position, since answers are shuffled", () => {
  for (const item of COMMAND_ITEMS) {
    assert.doesNotMatch(item.why, /\b(first|second|third|last|other two)\b/i, item.id);
  }
});
