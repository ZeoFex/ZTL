import assert from "node:assert/strict";
import test from "node:test";
import { approvalBlock, cleanDeletionParts, deletedEmailFor, deletionReasonError, DELETION_REASON_MIN } from "./account-deletion-rules";
import { buildDeletionEmail } from "./email/account-deletion";
import { ADMIN_ONLY_DELETE_MESSAGE, canDeleteTeachingContent } from "./delete-policy";

test("a reason is required and must say something", () => {
  assert.ok(deletionReasonError(""));
  assert.ok(deletionReasonError("   short    "));
  assert.equal(deletionReasonError("x".repeat(DELETION_REASON_MIN)), null);
  assert.ok(deletionReasonError("x".repeat(2001)));
});

test("who can approve deleting an account", () => {
  const student = { id: "s", role: "STUDENT" as const, adminTier: null };
  const admin = { id: "a", role: "ADMIN" as const, adminTier: "SUBADMIN" as const };
  const owner = { id: "o", role: "ADMIN" as const, adminTier: "SUPERADMIN" as const };
  assert.equal(approvalBlock({ target: student, approverId: "o", approverTier: "SUPERADMIN" }), null);
  assert.ok(approvalBlock({ target: student, approverId: "s", approverTier: "SUPERADMIN" }));
  assert.ok(approvalBlock({ target: owner, approverId: "x", approverTier: "SUPERADMIN" }));
  assert.ok(approvalBlock({ target: admin, approverId: "x", approverTier: "SUBADMIN" }));
  assert.equal(approvalBlock({ target: admin, approverId: "o", approverTier: "SUPERADMIN" }), null);
});

test("deletion emails are tagged and promise no times", () => {
  for (const item of [
    { kind: "received" as const, reason: "Finished my exams" },
    { kind: "approved" as const },
    { kind: "declined" as const, note: "You have a class on Friday" },
  ]) {
    const email = buildDeletionEmail({ name: "Ama", item });
    assert.match(email.subject, /^\[ZTL\] /);
    assert.doesNotMatch(email.text, /\b\d+\s*(hours?|days?|minutes?)\b/i);
    assert.doesNotMatch(email.html, /<script/);
  }
  const html = buildDeletionEmail({ item: { kind: "received", reason: "<b>x</b>" } }).html;
  assert.ok(html.includes("&lt;b&gt;x&lt;/b&gt;"));
});

test("only admins delete teaching content", () => {
  assert.equal(canDeleteTeachingContent("ADMIN"), true);
  assert.equal(canDeleteTeachingContent("TUTOR"), false);
  assert.equal(canDeleteTeachingContent("STUDENT"), false);
  assert.equal(canDeleteTeachingContent(undefined), false);
  assert.match(ADMIN_ONLY_DELETE_MESSAGE, /admins/);
});

test("only known parts can be ticked, and nothing is ticked by default", () => {
  assert.deepEqual(cleanDeletionParts(undefined), []);
  assert.deepEqual(cleanDeletionParts(["messages", "messages", "users", 3, "recordings"]), ["messages", "recordings"]);
  assert.match(deletedEmailFor("abc"), /^deleted-abc@deleted\.ztl\.invalid$/);
});
