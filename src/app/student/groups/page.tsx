"use client";

import { Radio, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { StudentPageHeader } from "@/components/layout/student-page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type GroupRow = {
  id: string;
  name: string;
  subject: string | null;
  memberCount: number;
  isOwner: boolean;
  liveNow: boolean;
};

export default function StudyGroupsPage() {
  const router = useRouter();
  const [data, setData] = useState<{ ownsGroup: boolean; groups: GroupRow[] } | null>(null);
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    fetch("/api/study-groups", { credentials: "same-origin" })
      .then((response) => response.json())
      .then((json) => setData({ ownsGroup: json.ownsGroup === true, groups: json.groups ?? [] }))
      .catch(() => setData({ ownsGroup: false, groups: [] }));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const join = async () => {
    setJoining(true);
    try {
      const response = await fetch("/api/study-groups/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ code }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error ?? "Could not join that group");
      toast.success(json.already ? `You're already in ${json.name}` : `You joined ${json.name}`);
      router.push(`/student/groups/${json.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not join that group");
    } finally {
      setJoining(false);
    }
  };

  const create = async () => {
    setCreating(true);
    try {
      const response = await fetch("/api/study-groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ name, subject, description }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error ?? "Could not create the group");
      toast.success(`Group created. Share code ${json.code} with your classmates.`);
      router.push(`/student/groups/${json.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the group");
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
      <StudentPageHeader
        title="Study groups"
        description="Study with classmates online. Join a group with its private code, or start your own."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="student-card space-y-3 p-5">
          <h2 className="text-base font-bold text-slate-900">Join a group</h2>
          <p className="text-sm text-slate-500">Ask the group for its code. It looks like ABCD-2345.</p>
          <div className="flex gap-2">
            <Input
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              placeholder="Group code"
              maxLength={12}
              className="font-mono tracking-widest"
              data-no-emoji
              onKeyDown={(event) => {
                if (event.key === "Enter" && code.trim()) void join();
              }}
            />
            <Button className="rounded-xl" disabled={joining || code.replace(/[^0-9A-Za-z]/g, "").length !== 8} onClick={() => void join()}>
              {joining ? "Joining…" : "Join"}
            </Button>
          </div>
        </section>

        <section className="student-card space-y-3 p-5">
          <h2 className="text-base font-bold text-slate-900">Create your group</h2>
          {data?.ownsGroup ? (
            <p className="text-sm text-slate-500">
              You already created a group. Each student can create one, but you can join as many as you like.
            </p>
          ) : (
            <>
              <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Group name, e.g. WASSCE Maths crew" maxLength={60} />
              <Input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="Subject (optional)" maxLength={60} />
              <Textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What will you study? (optional)" maxLength={500} className="min-h-16" />
              <Button className="rounded-xl" disabled={creating || name.trim().length < 3} onClick={() => void create()}>
                {creating ? "Creating…" : "Create group"}
              </Button>
            </>
          )}
        </section>
      </div>

      <section className="mt-6">
        <h2 className="mb-3 text-base font-bold text-slate-900">Your groups</h2>
        {data === null ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : data.groups.length === 0 ? (
          <div className="student-card p-6 text-sm text-slate-500">You&apos;re not in any group yet.</div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {data.groups.map((group) => (
              <li key={group.id}>
                <Link href={`/student/groups/${group.id}`} className="student-card block p-4 transition hover:shadow-md">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-slate-900">{group.name}</p>
                    {group.liveNow && (
                      <span className="flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-600">
                        <Radio className="h-3 w-3" />
                        Live
                      </span>
                    )}
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                    <Users className="h-3.5 w-3.5" />
                    {group.memberCount} {group.memberCount === 1 ? "member" : "members"}
                    {group.subject ? ` · ${group.subject}` : ""}
                    {group.isOwner ? " · You created it" : ""}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
