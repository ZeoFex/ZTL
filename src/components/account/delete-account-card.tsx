"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DELETION_REASON_MIN } from "@/lib/account-deletion-rules";
import { formatDate } from "@/lib/utils";

type DeletionRequest = {
  id: string;
  status: string;
  reason: string;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

/**
 * "Delete my account": the user must write why, then an admin approves
 * before anything is deleted (owner rule 2026-12-23).
 */
export function DeleteAccountCard({ className }: { className?: string }) {
  const [request, setRequest] = useState<DeletionRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/account/deletion", { credentials: "same-origin" });
      const json = await res.json().catch(() => ({}));
      if (res.ok) setRequest(json.request ?? null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const reasonLength = reason.trim().length;
  const canSend = reasonLength >= DELETION_REASON_MIN && understood && !busy;

  const send = async () => {
    if (!canSend) return;
    setBusy(true);
    try {
      const res = await fetch("/api/account/deletion", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim(), confirm: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not send your request");
      setRequest(json.request);
      setOpen(false);
      setReason("");
      setUnderstood(false);
      toast.success("Request sent. An admin will review it.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send your request");
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/account/deletion", { method: "DELETE", credentials: "same-origin" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not cancel");
      setRequest(null);
      toast.success("Request cancelled. Your account stays.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not cancel");
    } finally {
      setBusy(false);
    }
  };

  const pending = request?.status === "PENDING";

  return (
    <div className={className}>
      <h3 className="font-bold text-red-900">Delete my account</h3>
      {loading ? (
        <Loader2 className="mt-4 h-5 w-5 animate-spin text-slate-400" />
      ) : pending ? (
        <div className="mt-3 space-y-3 text-sm text-slate-700">
          <p>
            You asked on {formatDate(request.createdAt)} for your account to be permanently deleted. An admin is
            reviewing it, and we will email you when it is done. Your account keeps working until then.
          </p>
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-slate-600">
            <span className="font-medium text-slate-800">Your reason:</span> {request.reason}
          </p>
          <Button type="button" variant="outline" className="rounded-xl" disabled={busy} onClick={() => void cancel()}>
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Cancel my request
          </Button>
        </div>
      ) : (
        <div className="mt-3 space-y-3 text-sm text-slate-700">
          {request?.status === "DECLINED" && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
              Your last request was not approved
              {request.reviewNote ? `: ${request.reviewNote}` : "."} You can send a new one.
            </p>
          )}
          <p>
            This removes your account and your personal details (name, email, phone, photo) for good. Lessons,
            files and recordings shared on ZTL stay with ZeoFex, as set out in the terms, without your name. You
            have to tell us why, and an admin approves it before anything is deleted.
          </p>
          <Button
            type="button"
            variant="outline"
            className="rounded-xl border-red-200 text-red-700 hover:bg-red-50"
            onClick={() => setOpen(true)}
          >
            Ask to delete my account
          </Button>
        </div>
      )}

      <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              Delete your account for good?
            </DialogTitle>
            <DialogDescription>
              An admin reads your reason and approves the request before your account is deleted. Once it is
              deleted, it cannot be brought back.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="deletion-reason">Why do you want to delete your account? (required)</Label>
              <Textarea
                id="deletion-reason"
                className="mt-1.5 min-h-28"
                value={reason}
                maxLength={2000}
                onChange={(event) => setReason(event.target.value)}
                placeholder="For example: I finished my exams and no longer need ZTL."
              />
              <p className="mt-1 text-xs text-slate-500">
                {reasonLength < DELETION_REASON_MIN
                  ? `At least ${DELETION_REASON_MIN} characters (${reasonLength} so far).`
                  : "Thank you."}
              </p>
            </div>
            <label className="flex items-start gap-2 text-sm text-slate-700">
              <Checkbox
                checked={understood}
                onCheckedChange={(value) => setUnderstood(value === true)}
                aria-label="I understand my account will be deleted for good"
              />
              <span>I understand my account will be deleted for good once an admin approves.</span>
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={busy} onClick={() => setOpen(false)}>
                Keep my account
              </Button>
              <Button type="button" variant="destructive" disabled={!canSend} onClick={() => void send()}>
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Send request
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
