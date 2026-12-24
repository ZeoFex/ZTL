import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultLandingCms } from "./cms-defaults";
import { refreshLine, refreshRetiredCopy } from "./cms-copy-refresh";

test("saved old homepage lines get the new wording, whatever the dashes or spaces", () => {
  assert.equal(refreshLine("ZTL  online tutoring for students and tutors"), "ZTL online tutoring");
  assert.equal(
    refreshLine("ZTL helps you find a tutor, schedule a session, and meet in a shared classroom. No clutter - just teaching, notes, and a clear record of what you covered."),
    "Find a tutor, book a time and meet in a ZTL classroom with video, a shared board and your lesson notes."
  );
  assert.match(refreshLine("Cancel up to 24 hours before your session for a full refund. Cancellations within 24 hours may incur a 50% fee. No-shows are non-refundable."), /3 hours/);
});

test("text an admin wrote is kept", () => {
  assert.equal(refreshLine("Free WebDev Live Tutorials"), "Free WebDev Live Tutorials");
});

test("placeholder banners are dropped, real ones kept", () => {
  const cms = defaultLandingCms();
  cms.hero.slides.push({ ...cms.hero.slides[0], title: "Headline for this banner" });
  const out = refreshRetiredCopy(cms);
  assert.equal(out.hero.slides.length, defaultLandingCms().hero.slides.length);
});

test("the old made-up sample lessons on the homepage card are replaced", () => {
  const cms = defaultLandingCms();
  cms.hero.cardItems = [{ subject: "Calculus II", time: "Tomorrow, 10:00 AM", tutor: "Sarah Chen" }];
  assert.deepEqual(refreshRetiredCopy(cms).hero.cardItems, defaultLandingCms().hero.cardItems);
});
