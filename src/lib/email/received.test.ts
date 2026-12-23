import assert from "node:assert/strict";
import { test } from "node:test";
import { buildReceivedEmail } from "./received";
import { getEmailFrom, getReplyTo, getSupportFrom, taggedSubject } from "./transport";

test("received emails say what came in and where to get help", () => {
  const report = buildReceivedEmail({ name: "Ama", item: { kind: "report", targetName: "Guest 2", className: "Maths" } });
  assert.equal(report.subject, "[ZTL] We received your report");
  assert.match(report.text, /sent from: Class report/);
  assert.match(report.text, /Hello Ama/);
  assert.match(report.text, /Guest 2 in Maths/);
  assert.match(report.text, /support@zeofex\.com/);

  const book = buildReceivedEmail({
    name: null,
    item: { kind: "library-download", bookTitle: "BECE <Guide>", reason: "Revision at home", intendedUse: "Private study" },
  });
  assert.match(book.text, /Hello there/);
  assert.match(book.text, /Private study/);
  assert.doesNotMatch(book.html, /<Guide>/);
  assert.match(book.html, /&lt;Guide&gt;/);

  const tutor = buildReceivedEmail({ item: { kind: "tutor-documents", awaitingRecommendation: true } });
  assert.match(tutor.text, /recommender/);
  assert.match(buildReceivedEmail({ item: { kind: "recording-download", className: "Physics" } }).text, /Physics/);
});

test("emails come from noreply and replies go to support", () => {
  const saved = { from: process.env.SMTP_FROM, reply: process.env.EMAIL_REPLY_TO, sfrom: process.env.SMTP_FROM_SUPPORT };
  delete process.env.SMTP_FROM;
  delete process.env.SMTP_FROM_SUPPORT;
  delete process.env.EMAIL_REPLY_TO;
  assert.equal(getEmailFrom("support"), "ZTL <noreply@zeofex.com>");
  assert.equal(getReplyTo(), "support@zeofex.com");
  delete process.env.EMAIL_SUPPORT_FROM;
  assert.equal(getSupportFrom(), "ZTL Support <support@zeofex.com>");
  process.env.EMAIL_REPLY_TO = "help@zeofex.com";
  assert.equal(getReplyTo(), "help@zeofex.com");
  for (const [key, value] of Object.entries({ SMTP_FROM: saved.from, EMAIL_REPLY_TO: saved.reply, SMTP_FROM_SUPPORT: saved.sfrom })) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test("every subject is tagged [ZTL] once", () => {
  assert.equal(taggedSubject("Welcome to ZTL — your account is ready"), "[ZTL] Welcome to ZTL — your account is ready");
  assert.equal(taggedSubject("ZTL — Class report: Bullying"), "[ZTL] Class report: Bullying");
  assert.equal(taggedSubject("[ZTL] We received your report"), "[ZTL] We received your report");
});
