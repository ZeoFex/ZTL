"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { schoolStructure } from "@/lib/host/departments";

export type DepartmentValue = {
  college: string;
  faculty: string;
  department: string;
};

const OTHER = "__other__";
const selectClass =
  "mt-1 h-10 w-full rounded-md border border-input bg-white px-2 text-sm disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400";

/**
 * College, then faculty or school, then department. The school comes from the email.
 * Schools we have no list for, and anyone whose department is missing, type it in.
 */
export function DepartmentPicker({
  schoolDomain,
  value,
  onChange,
  required = true,
}: {
  schoolDomain: string | null | undefined;
  value: DepartmentValue;
  onChange: (next: DepartmentValue) => void;
  required?: boolean;
}) {
  const colleges = useMemo(() => schoolStructure(schoolDomain), [schoolDomain]);
  const star = required ? " *" : "";
  const [deptOther, setDeptOther] = useState(false);

  // Schools without colleges have a single unnamed one: skip the College menu.
  const noColleges = colleges?.length === 1 && !colleges[0]!.name;
  const college =
    (noColleges
      ? colleges![0]
      : colleges?.find((c) => c.name === value.college)) ?? null;
  const faculty =
    college?.faculties.find((f) => f.name === value.faculty) ?? null;
  // Typed in: no menus for this school, or the person chose "not listed" somewhere.
  const typing =
    !colleges ||
    value.college === OTHER ||
    (!noColleges && !value.college && !!value.department) ||
    value.faculty === OTHER ||
    (noColleges && !!value.department && !faculty) ||
    (!!value.college && !college) ||
    (!!faculty &&
      !!value.department &&
      !faculty.departments.includes(value.department)) ||
    deptOther;

  const typedBox = (
    <div>
      <Label htmlFor="department">Department{star}</Label>
      <Input
        id="department"
        placeholder="e.g. Department of Chemistry"
        value={value.department}
        onChange={(e) => onChange({ ...value, department: e.target.value })}
        maxLength={120}
      />
    </div>
  );

  if (!colleges) return typedBox;

  return (
    <div className="space-y-2.5">
      {noColleges ? null : (
        <div>
          <Label htmlFor="college">College{star}</Label>
          <select
            id="college"
            className={selectClass}
            value={
              college
                ? college.name
                : value.college || value.department
                  ? OTHER
                  : ""
            }
            onChange={(e) => {
              setDeptOther(false);
              onChange({
                college: e.target.value,
                faculty: "",
                department: "",
              });
            }}
          >
            <option value="" disabled>
              Choose your college
            </option>
            {colleges.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
            <option value={OTHER}>Not listed, I will type my department</option>
          </select>
        </div>
      )}
      {college ? (
        <div>
          <Label htmlFor="faculty">Faculty or school{star}</Label>
          <select
            id="faculty"
            className={selectClass}
            value={
              faculty
                ? faculty.name
                : value.faculty === OTHER || (noColleges && value.department)
                  ? OTHER
                  : ""
            }
            onChange={(e) => {
              setDeptOther(false);
              onChange({
                college: college.name,
                faculty: e.target.value,
                department: "",
              });
            }}
          >
            <option value="" disabled>
              Choose your faculty or school
            </option>
            {college.faculties.map((f) => (
              <option key={f.name} value={f.name}>
                {f.name}
              </option>
            ))}
            {noColleges ? (
              <option value={OTHER}>
                Not listed, I will type my department
              </option>
            ) : null}
          </select>
        </div>
      ) : null}
      {faculty ? (
        <div>
          <Label htmlFor="department-select">Department{star}</Label>
          <select
            id="department-select"
            className={selectClass}
            value={typing ? OTHER : value.department}
            onChange={(e) => {
              const other = e.target.value === OTHER;
              setDeptOther(other);
              onChange({ ...value, department: other ? "" : e.target.value });
            }}
          >
            <option value="" disabled>
              Choose your department
            </option>
            {faculty.departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
            <option value={OTHER}>Not listed, I will type it</option>
          </select>
        </div>
      ) : null}
      {typing ? typedBox : null}
    </div>
  );
}

/** What to send: menu answers that were set aside become empty, a typed department stays. */
export function departmentPayload(v: DepartmentValue): DepartmentValue {
  const clean = (s: string) => (s === OTHER ? "" : s.trim());
  return {
    college: clean(v.college),
    faculty: clean(v.faculty),
    department: clean(v.department),
  };
}
