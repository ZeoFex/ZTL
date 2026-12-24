import assert from "node:assert/strict";
import { test } from "node:test";
import { SCHOOL_STRUCTURE, locateDepartment, schoolStructure } from "./departments";
import { KNOWN_SCHOOLS } from "./school-email";

test("every school in the menus is a school we accept", () => {
  for (const domain of Object.keys(SCHOOL_STRUCTURE)) {
    assert.ok(domain in KNOWN_SCHOOLS, domain);
  }
});

test("no empty or repeated names in any menu", () => {
  for (const [domain, colleges] of Object.entries(SCHOOL_STRUCTURE)) {
    assert.ok(colleges.length > 0, domain);
    assert.equal(new Set(colleges.map((c) => c.name)).size, colleges.length, domain);
    for (const c of colleges) {
      assert.ok(c.faculties.length > 0, c.name);
      assert.equal(new Set(c.faculties.map((f) => f.name)).size, c.faculties.length, c.name);
      for (const f of c.faculties) {
        assert.ok(f.departments.length > 0, f.name);
        assert.equal(new Set(f.departments).size, f.departments.length, f.name);
        for (const d of f.departments) assert.ok(d.length <= 120 && !d.includes("—"), d);
      }
    }
  }
});

test("the KNUST example from the owner is there", () => {
  const science = schoolStructure("knust.edu.gh")?.find((c) => c.name === "College of Science");
  const fac = science?.faculties.find((f) => f.name === "Faculty of Physical and Computational Sciences");
  assert.ok(fac?.departments.includes("Department of Chemistry"));
  assert.equal(schoolStructure("gmail.com"), null);
});

test("an older typed department is found in the menus when it is there once", () => {
  assert.deepEqual(locateDepartment("ug.edu.gh", "department of chemistry"), {
    college: "College of Basic and Applied Sciences",
    faculty: "School of Physical and Mathematical Sciences",
    department: "Department of Chemistry",
  });
  assert.equal(locateDepartment("ug.edu.gh", "Chemistry dept"), null);
});

test("schools without colleges have one unnamed group, and UPSA's other domain works", () => {
  for (const colleges of Object.values(SCHOOL_STRUCTURE)) {
    if (colleges.some((c) => !c.name)) assert.equal(colleges.length, 1);
  }
  assert.equal(schoolStructure("uds.edu.gh")?.[0]?.name, "");
  assert.equal(schoolStructure("upsamail.edu.gh"), schoolStructure("upsa.edu.gh"));
});
