import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { allowReport, reportIncident } from "@/lib/monitoring/zeofex-monitor";

const TOPICS: Record<string, { label: string; payment: boolean }> = {
  classroom: { label: "Class, video or whiteboard", payment: false },
  payments: { label: "Payments and refunds", payment: true },
  booking: { label: "Booking and schedule", payment: false },
  other: { label: "Something else", payment: false },
};
const SHOT_TYPES = ["image/png", "image/jpeg", "image/webp"];
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : undefined);

/**
 * Browser errors and "Report a problem" from students and tutors, passed on to the ZeoFex Workspace
 * with the signed-in account attached. The browser never sees the Workspace secret: this route signs on the server.
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allowReport(`zf-report:${ip}`)) return NextResponse.json({ error: "Too many reports. Try again in a few minutes." }, { status: 429 });
  const raw = await req.text();
  if (raw.length > 1_500_000) return NextResponse.json({ error: "Too large" }, { status: 413 });
  let b: Record<string, unknown>;
  try {
    b = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  // Who, if someone is signed in. Never trust an id sent by the browser.
  let customerRef: string | undefined;
  let customerName: string | undefined;
  try {
    const session = await auth();
    if (session?.user?.id) {
      customerRef = session.user.id;
      customerName = [session.user.name, session.user.role ? `(${String(session.user.role).toLowerCase()})` : ""].filter(Boolean).join(" ") || undefined;
    }
  } catch {
    /* not signed in */
  }

  if (b.kind === "REPORT") {
    const topic = TOPICS[String(b.topic)] ?? TOPICS.other!;
    const note = str(b.note, 2000)?.trim();
    if (!note || note.length < 5) return NextResponse.json({ error: "Tell us what happened." }, { status: 422 });
    let screenshot: { mime: string; base64: string } | undefined;
    const s = b.screenshot as { mime?: unknown; base64?: unknown } | undefined;
    if (s && typeof s.mime === "string" && SHOT_TYPES.includes(s.mime) && typeof s.base64 === "string" && s.base64.length < 1_400_000) screenshot = { mime: s.mime, base64: s.base64 };
    await reportIncident({
      kind: "REPORT",
      title: `${topic.label}: ${note.split("\n")[0]!.slice(0, 120)}`,
      message: "Report a problem",
      url: str(b.url, 500),
      category: topic.payment ? "PAYMENT" : "GENERAL",
      customerRef,
      customerName,
      userNote: note,
      data: { topic: String(b.topic ?? "other"), userAgent: req.headers.get("user-agent")?.slice(0, 200) },
      screenshot,
    });
    return NextResponse.json({ ok: true });
  }

  const title = str(b.title, 200);
  if (!title) return NextResponse.json({ ok: true });
  await reportIncident({
    kind: "BROWSER",
    title,
    message: str(b.message, 2000),
    stack: str(b.stack, 8000),
    url: str(b.url, 500),
    customerRef,
    customerName,
    data: { userAgent: req.headers.get("user-agent")?.slice(0, 200) },
  });
  return NextResponse.json({ ok: true });
}
