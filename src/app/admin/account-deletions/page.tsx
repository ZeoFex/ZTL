"use client";

import { AlertTriangle, Check, Loader2, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminPageHeader } from "@/components/layout/admin-page-header";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DELETION_PARTS, type DeletionPart } from "@/lib/account-deletion-rules";
import { formatDate } from "@/lib/utils";

interface DeletionRow {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  reason: string;
  status: string;
  reviewNote: string | null;
  reviewedByEmail: string | null;
  createdAt: string;
  reviewedAt: string | null;
  requestedByAdmin: boolean;
  deletedParts: string[];
  counts: (Record<DeletionPart, number> & { upcomingClasses: number }) | null;
}

const PART_LABEL = Object.fromEntries(DELETION_PARTS.map((part) => [part.key, part.label])) as Record<string, string>;

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Waiting",
  APPROVED: "Deleted",
  DECLINED: "Declined",
  CANCELLED: "Cancelled by user",
};

export default function AdminAccountDeletionsPage() {
  const searchParams = useSearchParams();
  const openId = searchParams.get("open");
  const [status, setStatus] = useState("PENDING");
  const [parts, setParts] = useState<Set<DeletionPart>>(new Set());
  const [rows, setRows] = useState<DeletionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState<{ row: DeletionRow; action: "approve" | "decline" } | null>(null);
  const [note, setNote] = useState("");
  const [typedEmail, setTypedEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/account-deletions?status=${encodeURIComponent(status)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Could not load requests");
      setRows(json.requests ?? []);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load requests");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void load();
  }, [load]);


  const open = (row: DeletionRow, action: "approve" | "decline") => {
    setParts(new Set());
    setNote("");
    setTypedEmail("");
    setActing({ row, action });
  };

  // Coming from Admin > Users > Delete: open that request straight away.
  useEffect(() => {
    if (!openId || acting) return;
    const row = rows.find((item) => item.id === openId && item.status === "PENDING");
    if (row) open(row, "approve");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, rows]);

  const submit = async () => {
    if (!acting) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/account-deletions/${acting.row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: acting.action, note: note.trim() || undefined, parts: [...parts] }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not update the request");
      toast.success(acting.action === "approve" ? "Account deleted" : "Request declined. The user was emailed.");
      setActing(null);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update the request");
    } finally {
      setBusy(false);
    }
  };

  const approving = acting?.action === "approve";
  const emailMatches =
    !!acting && typedEmail.trim().toLowerCase() === acting.row.email.trim().toLowerCase();
  const canSubmit = !busy && (approving ? emailMatches : note.trim().length >= 5);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Account deletions"
        description="Users who asked for their account to be deleted, with their reason. Nothing is deleted until you approve, and you choose what goes besides their personal details."
      />

      <div className="flex justify-end">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[200px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="PENDING">Waiting for review</SelectItem>
            <SelectItem value="APPROVED">Deleted</SelectItem>
            <SelectItem value="DECLINED">Declined</SelectItem>
            <SelectItem value="CANCELLED">Cancelled by user</SelectItem>
            <SelectItem value="ALL">All</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-sky-500" />
        </div>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
          No requests in this filter.
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-900">{row.name}</p>
                  <p className="text-xs text-slate-500">
                    {row.email} · {row.role.toLowerCase()} · asked {formatDate(row.createdAt)}
                  </p>
                </div>
                <Badge variant="secondary">{STATUS_LABEL[row.status] ?? row.status}</Badge>
              </div>
              <p className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
                {row.reason}
              </p>
              {row.status === "PENDING" ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    {row.requestedByAdmin ? "Started by an admin. " : ""}
                    {row.counts && row.counts.upcomingClasses > 0
                      ? `Has ${row.counts.upcomingClasses} upcoming class${row.counts.upcomingClasses === 1 ? "" : "es"}: sort those out first.`
                      : "No upcoming classes."}
                  </p>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => open(row, "decline")}>
                      <X className="mr-1 h-4 w-4" />
                      Decline
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => open(row, "approve")}>
                      <Check className="mr-1 h-4 w-4" />
                      Approve and delete
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-500">
                  {row.reviewedAt ? `${STATUS_LABEL[row.status] ?? row.status} ${formatDate(row.reviewedAt)}` : ""}
                  {row.reviewedByEmail ? ` by ${row.reviewedByEmail}` : ""}
                  {row.status === "APPROVED"
                    ? ` · Also deleted: ${row.deletedParts.length ? row.deletedParts.map((part) => PART_LABEL[part] ?? part).join(", ") : "nothing else (details only)"}`
                    : ""}
                  {row.reviewNote ? ` · Note: ${row.reviewNote}` : ""}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!acting} onOpenChange={(next) => !busy && !next && setActing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {approving ? <AlertTriangle className="h-5 w-5 text-red-600" /> : null}
              {approving ? `Permanently delete ${acting?.row.name}?` : `Decline ${acting?.row.name}'s request?`}
            </DialogTitle>
            <DialogDescription>
              {approving
                ? "Their name, email, phone, photo, ID documents, payout details and sign-in are removed for good, and they show as \"Deleted user\". Lessons, files and recordings stay unless you tick them below. This cannot be undone."
                : "Their account stays. They get an email with your note."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {approving && acting?.row.counts ? (
              <div className="rounded-xl border border-slate-200 p-3">
                <p className="text-sm font-medium text-slate-900">Also delete (leave unticked to keep)</p>
                <div className="mt-2 space-y-2">
                  {DELETION_PARTS.map((part) => {
                    const count = acting.row.counts?.[part.key] ?? 0;
                    return (
                      <label key={part.key} className="flex items-center gap-2 text-sm text-slate-700">
                        <Checkbox
                          checked={parts.has(part.key)}
                          disabled={count === 0}
                          aria-label={part.label}
                          onCheckedChange={(value) =>
                            setParts((current) => {
                              const next = new Set(current);
                              if (value === true) next.add(part.key);
                              else next.delete(part.key);
                              return next;
                            })
                          }
                        />
                        <span className={count === 0 ? "text-slate-400" : ""}>
                          {part.label} ({count})
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : null}
            {approving ? (
              <div>
                <Label htmlFor="confirm-email">Type their email to confirm</Label>
                <Input
                  id="confirm-email"
                  className="mt-1.5"
                  value={typedEmail}
                  onChange={(event) => setTypedEmail(event.target.value)}
                  placeholder={acting?.row.email}
                  autoComplete="off"
                />
              </div>
            ) : null}
            <div>
              <Label htmlFor="review-note">
                {approving ? "Note for the record (optional)" : "Note to the user (required)"}
              </Label>
              <Textarea
                id="review-note"
                className="mt-1.5"
                value={note}
                maxLength={2000}
                onChange={(event) => setNote(event.target.value)}
                placeholder={
                  approving
                    ? "For example: checked with the parent by phone."
                    : "For example: you still have a class booked on Friday. Please cancel it first."
                }
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={() => setActing(null)}>
                Back
              </Button>
              <Button
                type="button"
                variant={approving ? "destructive" : "default"}
                disabled={!canSubmit}
                onClick={() => void submit()}
              >
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {approving ? (parts.size ? `Delete account and ${parts.size} more` : "Delete account details") : "Decline request"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
