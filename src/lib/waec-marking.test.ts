import assert from "node:assert/strict";
import { test } from "node:test";
import { buildLessonReportEmail } from "./email/lesson-report";
import { markSchema, submissionSchema } from "./homework";
import {
  cleanEssay,
  cleanLosses,
  cleanMarkedPhotos,
  cleanPhotos,
  essayTotal,
  ESSAY_TOTAL,
  LOSS_REASONS,
  tallyLosses,
} from "./waec-marking";

test("loss reasons keep known keys with whole counts", () => {
  assert.deepEqual(cleanLosses({ spelling: 2, working: 0, made_up: 4, units: 2.6, listing: 999 }), {
    spelling: 2,
    units: 3,
    listing: 50,
  });
  assert.deepEqual(cleanLosses(null), {});
  assert.deepEqual(cleanLosses(["spelling"]), {});
  assert.equal(new Set(LOSS_REASONS.map((reason) => reason.key)).size, LOSS_REASONS.length);
});

test("tally adds reasons across homework, biggest first", () => {
  const tally = tallyLosses([{ spelling: 1, units: 2 }, { spelling: 3 }, null, { bogus: 9 }]);
  assert.deepEqual(
    tally.map((item) => [item.key, item.count]),
    [
      ["spelling", 4],
      ["units", 2],
    ]
  );
});

test("essay marks follow the WAEC split and must be in range", () => {
  assert.equal(ESSAY_TOTAL, 50);
  const essay = cleanEssay({ content: 8, organisation: 7.5, expression: 14, mechanical: 6 });
  assert.ok(essay);
  assert.equal(essayTotal(essay!), 35.5);
  assert.equal(cleanEssay({ content: 11, organisation: 7, expression: 14, mechanical: 6 }), null);
  assert.equal(cleanEssay({ content: 8, organisation: 7 }), null);
});

test("photos and marked copies are trimmed and matched to pages", () => {
  const photos = cleanPhotos([{ url: "/uploads/homework/s1/a.jpg", name: "" }, { nope: 1 }, { url: "/b.jpg", name: "P2" }]);
  assert.deepEqual(photos, [
    { url: "/uploads/homework/s1/a.jpg", name: "Page" },
    { url: "/b.jpg", name: "P2" },
  ]);
  assert.deepEqual(
    cleanMarkedPhotos(
      [
        { index: 1, url: "/m1.jpg" },
        { index: 1, url: "/dup.jpg" },
        { index: 5, url: "/out.jpg" },
        { index: 0, url: "/m0.jpg" },
      ],
      2
    ),
    [
      { index: 0, url: "/m0.jpg" },
      { index: 1, url: "/m1.jpg" },
    ]
  );
});

test("a hand-in can be photos alone", () => {
  assert.equal(submissionSchema.safeParse({ photos: [{ url: "/uploads/homework/s/a.jpg" }] }).success, true);
  assert.equal(submissionSchema.safeParse({ photos: [] }).success, false);
  const tooMany = Array.from({ length: 9 }, (_v, i) => ({ url: `/p${i}.jpg` }));
  assert.equal(submissionSchema.safeParse({ photos: tooMany }).success, false);
  assert.equal(markSchema.safeParse({ losses: { spelling: 2 }, essay: null }).success, true);
  assert.equal(
    markSchema.safeParse({ essay: { content: 12, organisation: 1, expression: 1, mechanical: 1 } }).success,
    false
  );
});

test("parent report lists where marks were lost", () => {
  const email = buildLessonReportEmail({
    parentName: "Mrs Mensah",
    summary: {
      studentName: "Ama Mensah",
      tutorName: "Mr Boateng",
      subject: "Science",
      scheduledAt: new Date("2026-12-19T15:00:00Z"),
      attended: true,
      minutesInClass: 55,
      stars: 2,
      quizAnswered: 3,
      quizRight: 2,
      notes: null,
      homework: [],
      marksLost: tallyLosses([{ spelling: 3, units: 1 }]),
    },
  });
  assert.match(email.text, /Where marks were lost/);
  assert.match(email.text, /Spelling: 3/);
  assert.match(email.html, /Fix|What helps most/);
  const none = buildLessonReportEmail({
    parentName: "P",
    summary: {
      studentName: "Kofi",
      tutorName: "T",
      subject: "Maths",
      scheduledAt: new Date(),
      attended: true,
      minutesInClass: null,
      stars: 0,
      quizAnswered: 0,
      quizRight: 0,
      notes: null,
      homework: [],
    },
  });
  assert.doesNotMatch(none.text, /Where marks were lost/);
});
