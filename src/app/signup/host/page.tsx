"use client";

import { Camera, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AuthLayout } from "@/components/auth/auth-layout";
import { PasswordInput } from "@/components/shared/password-input";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { checkSchoolEmail } from "@/lib/host/school-email";
import { DepartmentPicker, departmentPayload, type DepartmentValue } from "@/components/host/department-picker";
import { HOST_TITLES } from "@/lib/host/titles";
import { prepareProfilePhoto } from "@/lib/prepare-profile-photo";
import { routes } from "@/lib/routes";

export default function HostSignupPage() {
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dept, setDept] = useState<DepartmentValue>({ college: "", faculty: "", department: "" });
  const department = departmentPayload(dept).department;
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<"form" | "code">("form");
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("link") === "expired") {
      toast.error("That link has expired. Fill in the form again to get a new code.");
    }
  }, []);

  useEffect(() => {
    if (!photo) {
      setPhotoPreview(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const school = useMemo(() => (email.includes("@") && email.split("@")[1]?.includes(".") ? checkSchoolEmail(email) : null), [email]);
  // A new school means new menus: clear the old picks.
  const schoolKey = school?.ok ? school.schoolDomain : "";
  const [deptSchool, setDeptSchool] = useState(schoolKey);
  if (deptSchool !== schoolKey) {
    setDeptSchool(schoolKey);
    setDept({ college: "", faculty: "", department: "" });
  }

  const sendCode = async () => {
    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/register/host", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, title, firstName, lastName, ...departmentPayload(dept), password, confirmPassword, acceptTerms }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not send the code");
      setSentTo(json.email);
      setStep("code");
      toast.success(`Code sent to ${json.email}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send the code");
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/auth/register/host/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: sentTo, code }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Could not confirm the code");

      const signedIn = await signIn("credentials", { email: sentTo, password, redirect: false });
      if (signedIn?.error) {
        toast.success("Account made. Sign in with your school email.");
        window.location.assign(routes.login);
        return;
      }
      if (photo) {
        try {
          const form = new FormData();
          form.append("file", await prepareProfilePhoto(photo));
          await fetch("/api/account/profile", { method: "PATCH", body: form, credentials: "same-origin" });
        } catch {
          // The photo can be added later in Settings.
        }
      }
      toast.success("Welcome to ZTL");
      window.location.assign(routes.host.dashboard);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not confirm the code");
    } finally {
      setBusy(false);
    }
  };

  const formReady =
    email.includes("@") &&
    title &&
    firstName.trim() &&
    lastName.trim() &&
    department.trim().length >= 2 &&
    password.length >= 8 &&
    confirmPassword.length >= 8 &&
    acceptTerms;

  return (
    <AuthLayout
      compact
      title={step === "form" ? "Create a Host account" : "Check your school email"}
      subtitle={
        step === "form"
          ? "For lecturers and teachers. Sign up with the email your school gave you."
          : `We sent a 6-digit code to ${sentTo}. Type it below, or open the link in the email.`
      }
      headline="Run your own classes and courses"
      highlightWord="classes and courses"
      points={["Sign up with your school email", "Run classes now, planned or every week", "Take attendance and keep the recordings"]}
    >
      {step === "form" ? (
        <form
          className="auth-form auth-form-compact space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (formReady) void sendCode();
          }}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => photoInput.current?.click()}
              className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-slate-300 bg-slate-50 text-slate-400 hover:border-[#0066CC]"
              aria-label="Add a profile photo"
            >
              {photoPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoPreview} alt="" className="h-full w-full object-cover" />
              ) : (
                <Camera className="h-6 w-6" />
              )}
            </button>
            <div className="text-xs text-slate-500">
              <p className="font-semibold text-slate-700">Profile photo</p>
              <p>Students see it in your classes.</p>
            </div>
            <input
              ref={photoInput}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
            />
          </div>

          <div>
            <Label htmlFor="email">School email *</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="name@ug.edu.gh"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {school?.ok ? (
              <p className="mt-1 flex items-center gap-1 text-xs text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {school.schoolName}
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">Use the email your school gave you.</p>
            )}
          </div>
          <div className="grid gap-2.5 sm:grid-cols-[120px_1fr_1fr]">
            <div>
              <Label htmlFor="title">Title *</Label>
              <select
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-input bg-white px-2 text-sm"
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
              <Label htmlFor="firstName">First name *</Label>
              <Input id="firstName" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={60} />
            </div>
            <div>
              <Label htmlFor="lastName">Last name *</Label>
              <Input id="lastName" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={60} />
            </div>
          </div>
          <DepartmentPicker schoolDomain={school?.ok ? school.schoolDomain : null} value={dept} onChange={setDept} />
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <Label htmlFor="password">Password *</Label>
              <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
              {password && password.length < 8 ? (
                <p className="mt-0.5 text-xs text-destructive">At least 8 characters</p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="confirmPassword">Confirm password *</Label>
              <PasswordInput
                id="confirmPassword"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />
              {confirmPassword && confirmPassword !== password ? (
                <p className="mt-0.5 text-xs text-destructive">Passwords do not match</p>
              ) : null}
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Checkbox id="acceptTerms" checked={acceptTerms} onCheckedChange={(v) => setAcceptTerms(v === true)} />
            <Label htmlFor="acceptTerms" className="text-xs font-normal leading-snug">
              I accept the ZTL Terms and Agreements *
            </Label>
          </div>
          <button type="submit" className="auth-primary-btn" disabled={busy || !formReady}>
            {busy ? "Sending code…" : "Send my code"}
          </button>
          <p className="text-center text-xs text-slate-500">
            Already have an account?{" "}
            <Link href={routes.login} className="auth-link">
              Log in
            </Link>
          </p>
        </form>
      ) : (
        <form
          className="auth-form auth-form-compact space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.replace(/\D/g, "").length === 6) void confirm();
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
            {busy ? "Checking…" : "Confirm and create account"}
          </button>
          <div className="flex justify-between text-xs text-slate-500">
            <button type="button" className="auth-link" disabled={busy} onClick={() => void sendCode()}>
              Send a new code
            </button>
            <button type="button" className="auth-link" onClick={() => setStep("form")}>
              Change details
            </button>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
