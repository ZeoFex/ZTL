"use client";

import { LifeBuoy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const TOPICS = [
  { value: "classroom", label: "Class, video or whiteboard" },
  { value: "booking", label: "Booking and schedule" },
  { value: "payments", label: "Payments and refunds" },
  { value: "other", label: "Something else" },
];

const toBase64 = (f: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(f);
  });

/** "Report a problem": a student or tutor describes what went wrong (optionally with a screenshot) and the ZTL team is told at once. */
export function ReportProblemButton() {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState("classroom");
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (note.trim().length < 5) return toast.error("Tell us a little about what happened.");
    if (file && file.size > 1_000_000) return toast.error("The screenshot is too big. Please use one under 1 MB.");
    setBusy(true);
    try {
      const screenshot = file ? { mime: file.type, base64: await toBase64(file) } : undefined;
      const res = await fetch("/api/zf-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "REPORT", topic, note, url: location.pathname, screenshot }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not send");
      toast.success("Thank you. Our team has your report and will look at it.");
      setOpen(false);
      setNote("");
      setFile(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="fixed bottom-20 left-4 z-40 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3 py-2 text-xs font-medium text-slate-800 shadow-md backdrop-blur hover:bg-slate-50 lg:bottom-4"
        >
          <LifeBuoy className="size-4 text-primary" /> Report a problem
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report a problem</DialogTitle>
          <DialogDescription>Tell us what went wrong. The ZTL team gets it straight away.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block text-sm font-medium">
            What is it about?
            <select className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm" value={topic} onChange={(e) => setTopic(e.target.value)}>
              {TOPICS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            What happened?
            <textarea className="mt-1 min-h-28 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: my tutor's video froze after 10 minutes and did not come back." />
          </label>
          <label className="block text-sm font-medium">
            Screenshot (optional)
            <input type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block w-full text-sm" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          <p className="text-xs text-slate-500">Please don&apos;t include passwords or card numbers.</p>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>{busy ? "Sending…" : "Send report"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
