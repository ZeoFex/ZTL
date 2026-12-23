import assert from "node:assert/strict";
import { test } from "node:test";
import { buildLessonReportEmail } from "./email/lesson-report";
import { homeworkStatus, ownHomeworkFile, submissionSchema } from "./homework";
import { sessionStudentIds } from "./lesson-report";

test("homework status follows due date, hand-in and marking", () => {
  const due = new Date("2026-12-20T18:00:00Z");
  assert.equal(homeworkStatus(due, null, new Date("2026-12-19T00:00:00Z")), "todo");
  assert.equal(homeworkStatus(due, null, new Date("2026-12-21T00:00:00Z")), "late");
  assert.equal(homeworkStatus(due, { markedAt: null }), "submitted");
  assert.equal(homeworkStatus(due, { markedAt: new Date() }), "marked");
});

test("only the uploader's own homework files are accepted", () => {
  assert.equal(ownHomeworkFile(null, "u1"), true);
  assert.equal(ownHomeworkFile("/uploads/homework/u1/a.pdf", "u1"), true);
  assert.equal(ownHomeworkFile("https://res.cloudinary.com/x/raw/upload/ztl/homework/u1/a.pdf", "u1"), true);
  assert.equal(ownHomeworkFile("/uploads/homework/u2/a.pdf", "u1"), false);
  assert.equal(ownHomeworkFile("https://evil.example/homework/u1/a.pdf", "u1"), false);
});

test("an answer needs text or a file", () => {
  assert.equal(submissionSchema.safeParse({ text: "  " }).success, false);
  assert.equal(submissionSchema.safeParse({ text: "x = 3" }).success, true);
  assert.equal(submissionSchema.safeParse({ fileUrl: "/uploads/homework/u/a.png" }).success, true);
});

test("class students leave out a tutor who booked their own meeting", () => {
  assert.deepEqual(
    sessionStudentIds({ studentId: "t", tutorId: "t", participants: [{ studentId: "a" }] }),
    ["a"]
  );
  assert.deepEqual(
    sessionStudentIds({ studentId: "a", tutorId: "t", participants: [{ studentId: "a" }, { studentId: "b" }] }).sort(),
    ["a", "b"]
  );
});

test("lesson report email escapes text and shows the numbers", () => {
  const email = buildLessonReportEmail({
    parentName: "Mrs <Owusu>",
    summary: {
      studentName: "Amy Owusu",
      tutorName: "Mr Mensah",
      subject: "Maths",
      scheduledAt: new Date("2026-12-18T15:00:00Z"),
      attended: true,
      minutesInClass: 55,
      stars: 3,
      quizAnswered: 4,
      quizRight: 3,
      notes: "Great work on <b>equations</b>",
      homework: [{ title: "Exercise 4B", dueAt: new Date("2026-12-20T18:00:00Z") }],
    },
  });
  assert.equal(email.subject, "[ZTL] Amy's Maths lesson report");
  assert.ok(email.html.includes("Mrs &lt;Owusu&gt;"));
  assert.ok(email.html.includes("&lt;b&gt;equations"));
  assert.ok(email.text.includes("3 of 4 right"));
  assert.ok(email.text.includes("about 55 minutes"));
  assert.ok(email.html.includes("#0071E3"));
});
