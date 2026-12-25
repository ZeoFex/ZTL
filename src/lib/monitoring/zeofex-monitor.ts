/**
 * Sends problems to the ZeoFex Workspace (Incidents), where they are grouped and the right people are told.
 * Needs ZEOFEX_MONITOR_URL (the Workspace address), ZEOFEX_MONITOR_SOURCE and ZEOFEX_MONITOR_SECRET
 * (from Workspace → Incidents → Products and keys). Without them nothing is sent. Never throws.
 *
 * Reads process.env directly so it also works inside instrumentation.ts.
 */
import crypto from "node:crypto";

export type IncidentReport = {
  kind: "SERVER" | "BROWSER" | "REPORT";
  title: string;
  message?: string;
  stack?: string;
  url?: string;
  category?: "PAYMENT" | "GENERAL";
  severity?: "CRITICAL" | "HIGH" | "NORMAL" | "LOW";
  /** ZTL's id for the account the report came from. */
  customerRef?: string;
  /** The school (lecturers) or the person's own name (students and tutors). */
  customerName?: string;
  /** Who reported it, and as what (Student, Tutor, Lecturer, Admin). */
  reporterName?: string;
  reporterRole?: string;
  userNote?: string;
  data?: Record<string, unknown>;
  fingerprint?: string;
  screenshot?: { mime: string; base64: string };
};

export function monitorConfigured() {
  return !!(process.env.ZEOFEX_MONITOR_URL && process.env.ZEOFEX_MONITOR_SOURCE && process.env.ZEOFEX_MONITOR_SECRET);
}

const release = () => process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || process.env.npm_package_version || undefined;

/** The exact bytes signed: `${timestamp}.${body}` with HMAC-SHA256, hex. Exported for tests. */
export function signReport(secret: string, ts: string, raw: string) {
  return crypto.createHmac("sha256", secret).update(`${ts}.${raw}`).digest("hex");
}

export async function reportIncident(r: IncidentReport): Promise<void> {
  if (!monitorConfigured()) return;
  try {
    const raw = JSON.stringify({ release: release(), ...r });
    const ts = String(Math.floor(Date.now() / 1000));
    const res = await fetch(`${process.env.ZEOFEX_MONITOR_URL!.replace(/\/$/, "")}/api/incidents/events`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-zeofex-source": process.env.ZEOFEX_MONITOR_SOURCE!,
        "x-zeofex-timestamp": ts,
        "x-zeofex-signature": signReport(process.env.ZEOFEX_MONITOR_SECRET!, ts, raw),
      },
      body: raw,
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.warn("[zeofex-monitor] Workspace refused report:", res.status);
  } catch (e) {
    console.warn("[zeofex-monitor] could not report:", e);
  }
}

/** A report from a caught error. */
export function errorReport(err: unknown, extra: Omit<IncidentReport, "kind" | "title"> & { kind?: IncidentReport["kind"] } = {}): IncidentReport {
  const e = err instanceof Error ? err : new Error(String(err));
  return { kind: "SERVER", title: `${e.name}: ${e.message}`.slice(0, 200), message: e.message, stack: e.stack, ...extra };
}

/** Payment routes are payment problems: Finance is told too. */
export const isPaymentPath = (path: string) => /\/(payments|earnings|payouts?)(\/|$)/.test(path);

/** Small per-instance limiter for the report route (20 per 10 minutes per key). */
const hits = new Map<string, number[]>();
export function allowReport(key: string, max = 20, windowMs = 600_000, now = Date.now()) {
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= max) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return true;
}
