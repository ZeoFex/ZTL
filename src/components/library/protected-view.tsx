"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { EyeOff } from "lucide-react";

/**
 * Reading area that discourages copying and capture. A web page cannot fully
 * block screenshots or a phone camera, so every view also carries the reader's
 * name and email as a watermark: any copy can be traced back to the account.
 *
 * - no text selection, right-click menu, copy, drag or printing
 * - Ctrl/Cmd+S, P, C, A, U and the PrintScreen key are intercepted
 * - the page blurs when the window loses focus (most snipping tools take focus)
 */
export function ProtectedView({ reader, children }: { reader: { name: string; email: string }; children: ReactNode }) {
  const [hidden, setHidden] = useState(false);
  const stamp = useMemo(() => {
    const date = new Date().toISOString().slice(0, 10);
    return `${reader.name} · ${reader.email} · ${date}`;
  }, [reader.email, reader.name]);

  useEffect(() => {
    const block = (event: Event) => event.preventDefault();
    const onKey = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (key === "printscreen") {
        setHidden(true);
        void navigator.clipboard?.writeText("").catch(() => undefined);
        window.setTimeout(() => setHidden(false), 1500);
        return;
      }
      if ((event.ctrlKey || event.metaKey) && ["s", "p", "c", "a", "u", "x"].includes(key)) {
        event.preventDefault();
      }
      if (event.metaKey && event.shiftKey && ["3", "4", "5", "s"].includes(key)) {
        setHidden(true);
        window.setTimeout(() => setHidden(false), 1500);
      }
    };
    const onBlur = () => setHidden(true);
    const onFocus = () => setHidden(false);
    const onVisibility = () => setHidden(document.visibilityState !== "visible");
    document.addEventListener("copy", block);
    document.addEventListener("cut", block);
    document.addEventListener("contextmenu", block);
    document.addEventListener("dragstart", block);
    document.addEventListener("selectstart", block);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    window.addEventListener("beforeprint", onBlur);
    window.addEventListener("afterprint", onFocus);
    return () => {
      document.removeEventListener("copy", block);
      document.removeEventListener("cut", block);
      document.removeEventListener("contextmenu", block);
      document.removeEventListener("dragstart", block);
      document.removeEventListener("selectstart", block);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("beforeprint", onBlur);
      window.removeEventListener("afterprint", onFocus);
    };
  }, []);

  // Tiled watermark: an SVG with the reader's details, repeated over the text.
  const watermark = useMemo(() => {
    const text = stamp.replace(/[&<>"']/g, "");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="220"><text x="0" y="140" transform="rotate(-24 210 110)" font-family="Arial" font-size="15" fill="rgba(100,116,139,0.16)">${text}</text></svg>`;
    return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
  }, [stamp]);

  return (
    <div className="ztl-protected relative select-none" style={{ WebkitTouchCallout: "none" }}>
      <style>{`@media print{.ztl-protected{display:none!important}body::after{content:"ZTL Library books cannot be printed. Ask for permission to download instead.";display:block;padding:40px;font:16px Arial}}`}</style>
      <div className={hidden ? "pointer-events-none blur-xl transition" : "transition"}>{children}</div>
      <div aria-hidden className="pointer-events-none absolute inset-0 z-10" style={{ backgroundImage: watermark }} />
      {hidden && (
        <div className="absolute inset-0 z-20 flex items-start justify-center pt-32">
          <div className="flex items-center gap-2 rounded-full bg-slate-900/85 px-4 py-2 text-sm text-white shadow-lg">
            <EyeOff className="h-4 w-4" />
            Click back into the page to keep reading
          </div>
        </div>
      )}
    </div>
  );
}
