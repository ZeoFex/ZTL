"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AuthLayout } from "@/components/auth/auth-layout";
import { Input } from "@/components/ui/input";
import { resolvePostLoginPath } from "@/lib/auth-utils";
import { routes, safeCallbackForRole } from "@/lib/routes";

export default function VerifyOtpPage() {
  const { data: session, status, update } = useSession();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [linkDone, setLinkDone] = useState<"done" | "expired" | null>(null);

  const goOn = useCallback(async () => {
    await update({});
    const role = session?.user?.role;
    if (!role) {
      window.location.assign(routes.login);
      return;
    }
    const next = new URLSearchParams(window.location.search).get("next");
    const dest = safeCallbackForRole(next, role) ?? (await resolvePostLoginPath(role, session?.user?.adminTier));
    window.location.assign(dest);
  }, [session?.user?.adminTier, session?.user?.role, update]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("done") === "1") setLinkDone("done");
    if (params.get("link") === "expired") setLinkDone("expired");
  }, []);

  useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/account/email-code", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((json) => {
        setEmail(json.email ?? "");
        // Already confirmed (for example with the link on another device): carry on.
        if (json.needsCode === false) void goOn();
      })
      .catch(() => undefined);
  }, [status, goOn]);

  const confirm = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/account/email-code/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ code }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not confirm the code");
      toast.success("Email confirmed");
      await goOn();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not confirm the code");
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/account/email-code", { method: "POST", credentials: "same-origin" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not send a new code");
      if (json.already) {
        await goOn();
        return;
      }
      toast.success("New code sent");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send a new code");
    } finally {
      setBusy(false);
    }
  };

  if (status === "unauthenticated") {
    return (
      <AuthLayout
        title={linkDone === "done" ? "Email confirmed" : "Confirm your email"}
        subtitle={
          linkDone === "done"
            ? "Thanks. Sign in to carry on."
            : linkDone === "expired"
              ? "That link has expired. Sign in and we'll send you a new code."
              : "Sign in to type the code we emailed you."
        }
      >
        <Link href={routes.login} className="auth-primary-btn block text-center">
          Sign in
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Confirm your email"
      subtitle={
        email
          ? `We sent a 6-digit code to ${email}. Type it below, or open the link in the email.`
          : "Type the 6-digit code we emailed you, or open the link in the email."
      }
    >
      <form
        className="auth-form space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 6) void confirm();
        }}
      >
        <Input
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="6-digit code"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          className="text-center font-mono text-2xl tracking-[0.5em]"
          autoFocus
        />
        <button type="submit" className="auth-primary-btn" disabled={busy || code.length !== 6}>
          {busy ? "Checking…" : "Confirm"}
        </button>
        <p className="text-center text-xs text-slate-500">
          No email? Check your spam folder, or{" "}
          <button type="button" className="auth-link" disabled={busy} onClick={() => void resend()}>
            send a new code
          </button>
          .
        </p>
      </form>
    </AuthLayout>
  );
}
