import assert from "node:assert/strict";
import { test } from "node:test";
import { checkSchoolEmail } from "./school-email";

test("names a known school from the email", () => {
  const result = checkSchoolEmail("K.Mensah@UG.edu.gh ");
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.email, "k.mensah@ug.edu.gh");
    assert.equal(result.schoolName, "University of Ghana");
    assert.equal(result.schoolDomain, "ug.edu.gh");
  }
});

test("staff sub-domains still count as the school", () => {
  const result = checkSchoolEmail("ama@chem.knust.edu.gh");
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.schoolDomain, "knust.edu.gh");
});

test("refuses student mailboxes", () => {
  for (const email of ["kofi@st.ug.edu.gh", "kofi@st.knust.edu.gh", "kofi@stu.ucc.edu.gh", "a@students.mit.edu"]) {
    assert.equal(checkSchoolEmail(email).ok, false, email);
  }
});

test("refuses personal email", () => {
  assert.equal(checkSchoolEmail("lecturer@gmail.com").ok, false);
  assert.equal(checkSchoolEmail("lecturer@yahoo.co.uk").ok, false);
  assert.equal(checkSchoolEmail("not-an-email").ok, false);
});

test("accepts other academic domains", () => {
  const uk = checkSchoolEmail("j.smith@ox.ac.uk");
  assert.equal(uk.ok, true);
  if (uk.ok) assert.equal(uk.schoolDomain, "ox.ac.uk");
  const us = checkSchoolEmail("prof@mit.edu");
  assert.equal(us.ok, true);
  if (us.ok) assert.equal(us.schoolDomain, "mit.edu");
});
