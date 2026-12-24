import assert from "node:assert/strict";
import { test } from "node:test";
import { attendanceCsv, weeklyDates } from "./courses";

test("weekly classes keep the same time each week", () => {
  const first = new Date("2027-01-11T09:00:00Z");
  const dates = weeklyDates(first, 3);
  assert.deepEqual(
    dates.map((d) => d.toISOString()),
    ["2027-01-11T09:00:00.000Z", "2027-01-18T09:00:00.000Z", "2027-01-25T09:00:00.000Z"]
  );
  assert.equal(weeklyDates(first, 0).length, 1);
  assert.equal(weeklyDates(first, 99).length, 16);
});

test("attendance CSV quotes names and blocks formulas", () => {
  const csv = attendanceCsv([
    {
      displayName: "Mensah, Ama",
      email: "ama@st.ug.edu.gh",
      joinedAt: new Date("2027-01-11T09:00:00Z"),
      lastSeenAt: new Date("2027-01-11T09:52:00Z"),
      guest: false,
    },
    { displayName: "=HYPERLINK(1)", email: null, joinedAt: new Date("2027-01-11T09:05:00Z"), lastSeenAt: new Date("2027-01-11T09:05:00Z"), guest: true },
  ]);
  const lines = csv.trim().split("\n");
  assert.equal(lines[0], "Name,Email,Signed in,Joined,Last seen,Minutes in class");
  assert.ok(lines[1].startsWith('"Mensah, Ama",ama@st.ug.edu.gh,Yes,'));
  assert.ok(lines[1].endsWith(",52"));
  assert.ok(lines[2].startsWith("'=HYPERLINK(1),,No,"));
});
