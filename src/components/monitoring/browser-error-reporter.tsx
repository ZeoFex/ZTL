"use client";

import { useEffect } from "react";

/** Noise from extensions, cross-origin scripts and harmless browser warnings. */
const IGNORE = [/^Script error\.?$/i, /ResizeObserver loop/i, /chrome-extension:|moz-extension:|safari-extension:/i, /Load failed$/i, /NetworkError when attempting/i, /AbortError/i];

/** Sends errors that happen on a customer's screen to the ZTL server, which passes them to the ZeoFex Workspace. */
export function BrowserErrorReporter() {
  useEffect(() => {
    const seen = new Set<string>();
    let sent = 0;
    const send = (title: string, message: string, stack?: string) => {
        const key = `${title}|${(stack ?? "").split("\n")[1] ?? ""}`;
        if (sent >= 5 || seen.has(key) || IGNORE.some((r) => r.test(title) || r.test(stack ?? ""))) return;
        seen.add(key);
        sent++;
        fetch("/api/zf-report", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ kind: "BROWSER", title: title.slice(0, 200), message: message.slice(0, 2000), stack: stack?.slice(0, 8000), url: location.pathname }),
            keepalive: true,
        }).catch(() => {});
    };
    const onError = (e: ErrorEvent) => {
        const err = e.error instanceof Error ? e.error : null;
        send(err ? `${err.name}: ${err.message}` : e.message, e.message, err?.stack);
    };
    const onRejection = (e: PromiseRejectionEvent) => {
        const r = e.reason;
        if (r instanceof Error) send(`${r.name}: ${r.message}`, r.message, r.stack);
        else if (typeof r === "string") send(`Unhandled rejection: ${r}`, r);
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
        window.removeEventListener("error", onError);
        window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
