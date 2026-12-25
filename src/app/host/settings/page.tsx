"use client";

import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { DeleteAccountCard } from "@/components/account/delete-account-card";
import { TutorPageHeader } from "@/components/layout/tutor-page-header";
import { ProfilePhotoField } from "@/components/shared/profile-photo-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { HOST_TITLES } from "@/lib/host/titles";
import { DepartmentPicker, departmentPayload, type DepartmentValue } from "@/components/host/department-picker";
import { SCHOOL_STRUCTURE, locateDepartment } from "@/lib/host/departments";

const TRY_SCHOOLS: Record<string, string> = {
  "knust.edu.gh": "KNUST",
  "ug.edu.gh": "University of Ghana",
  "ucc.edu.gh": "University of Cape Coast",
  "uew.edu.gh": "University of Education, Winneba",
  "uds.edu.gh": "University for Development Studies",
  "upsa.edu.gh": "UPSA",
  "umat.edu.gh": "University of Mines and Technology",
};

export default function HostSettingsPage() {
  const { data: session, update } = useSession();
  const [name, setName] = useState("");
  const [image, setImage] = useState("");
  const [title, setTitle] = useState("");
  const [dept, setDept] = useState<DepartmentValue>({ college: "", faculty: "", department: "" });
  const [schoolDomain, setSchoolDomain] = useState("");
  const [school, setSchool] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!session?.user) return;
    setName(session.user.name?.trim() ?? "");
    setImage(session.user.image?.trim() ?? "");
  }, [session?.user]);

  useEffect(() => {
    fetch("/api/host/profile", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((json) => {
        setTitle(json.title ?? "");
        const saved = { college: json.college ?? "", faculty: json.faculty ?? "", department: json.department ?? "" };
        setDept((!saved.college && locateDepartment(json.schoolDomain, saved.department)) || saved);
        setSchoolDomain(json.schoolDomain ?? "");
        setSchool(json.schoolName ?? "");
      })
      .catch(() => undefined);
  }, []);

  const handlePhotoUploaded = useCallback(
    async (url: string) => {
      setImage(url);
      await update({ image: url });
    },
    [update]
  );

  const save = async () => {
    setSaving(true);
    try {
      const hostRes = await fetch("/api/host/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ title, ...departmentPayload(dept) }),
      });
      const [profileRes] = await Promise.all([
        fetch("/api/account/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ name: name.trim() }),
        }),
      ]);
      const failed = [profileRes, hostRes].find((r) => !r.ok);
      if (failed) {
        const json = await failed.json().catch(() => ({}));
        throw new Error(json.error ?? "Could not save");
      }
      await update({ name: name.trim() });
      toast.success("Saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <TutorPageHeader title="Settings" description="Your name, photo and department as students see them." />
      <div className="max-w-2xl space-y-6">
        <section className="tutor-card space-y-4 p-5 sm:p-6">
          <ProfilePhotoField imageUrl={image} name={name || "Host"} onUploaded={handlePhotoUploaded} />
          <div>
            <Label htmlFor="title">Title</Label>
            <select
              id="title"
              value={title}
              onChange={(e) => {
                const next = e.target.value;
                setName((current) => {
                  const bare = title && current.startsWith(`${title} `) ? current.slice(title.length + 1) : current;
                  return `${next} ${bare}`.trim();
                });
                setTitle(next);
              }}
              className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="" disabled>
                Choose
              </option>
              {HOST_TITLES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="name">Name as students see it</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
          </div>
          {school === "ZTL test account" ? (
            <div>
              <Label htmlFor="try-school">Try the menus as</Label>
              <select
                id="try-school"
                value={SCHOOL_STRUCTURE[schoolDomain] ? schoolDomain : ""}
                onChange={(e) => {
                  setSchoolDomain(e.target.value);
                  setDept({ college: "", faculty: "", department: "" });
                }}
                className="mt-1 h-10 w-full rounded-md border border-input bg-white px-2 text-sm"
              >
                <option value="">No school (type the department)</option>
                {Object.entries(TRY_SCHOOLS).map(([d, n]) => (
                  <option key={d} value={d}>
                    {n}
                  </option>
                ))}
              </select>
              <p className="mt-0.5 text-xs text-slate-400">Only test accounts see this. Your school stays the same.</p>
            </div>
          ) : null}
          <DepartmentPicker schoolDomain={schoolDomain} value={dept} onChange={setDept} required={false} />
          <div>
            <Label>School</Label>
            <p className="mt-1 text-sm text-slate-600">{school || "From your school email"}</p>
            <p className="mt-0.5 text-xs text-slate-400">This comes from your confirmed school email and can&apos;t be changed here.</p>
          </div>
          <Button className="rounded-xl" disabled={saving || name.trim().length < 2} onClick={() => void save()}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </section>
        <DeleteAccountCard className="tutor-card border-red-100 p-5 sm:p-6" />
      </div>
    </>
  );
}
