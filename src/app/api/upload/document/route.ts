import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getPlatformSettings } from "@/lib/platform-settings";
import { safeUploadFolder, saveUploadedFile } from "@/lib/upload-document";

/** Folders the sign-up and onboarding screens upload into. */
const ALLOWED_FOLDERS = new Set([
  "tutor/transcripts",
  "tutor/certificates",
  "tutor/national-id",
  "tutor/live-photo",
  "users",
]);

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const form = await request.formData();
    const file = form.get("file");
    const requested = safeUploadFolder(String(form.get("folder") ?? "")) ?? "users";
    const base = ALLOWED_FOLDERS.has(requested) ? requested : "users";
    // Each user's files go in their own folder, whatever the browser asked for.
    const folder = `${base}/${session.user.id}`;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const platform = await getPlatformSettings();
    const url = await saveUploadedFile(file, folder, platform.maxUploadSizeMb);
    return NextResponse.json({ url });
  } catch (error) {
    console.error("Document upload error:", error);
    const message =
      error instanceof Error ? error.message : "Upload failed";
    const status = /MB or smaller|PDF or image|Invalid upload folder/.test(message)
      ? 400
      : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
