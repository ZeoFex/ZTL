import { NextResponse } from "next/server";
import { sendDueLessonReports } from "@/lib/lesson-report";
import { sendDueConfirmRequests, sendUnconfirmedNotices } from "@/lib/class-confirm";
import { sendDueSessionReminders } from "@/lib/session-reminders";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const header = request.headers.get("authorization") ?? "";
  if (!secret || header !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await sendDueSessionReminders();
  const reports = await sendDueLessonReports().catch((error: unknown) => {
    console.error("[cron] lesson reports failed", error);
    return { checked: 0, sent: 0 };
  });
  const confirmRequests = await sendDueConfirmRequests().catch((error: unknown) => {
    console.error("[cron] confirm requests failed", error);
    return { checked: 0, sent: 0 };
  });
  const unconfirmed = await sendUnconfirmedNotices().catch((error: unknown) => {
    console.error("[cron] unconfirmed notices failed", error);
    return { checked: 0, sent: 0 };
  });
  return NextResponse.json({ ...result, lessonReports: reports, confirmRequests, unconfirmed });
}
