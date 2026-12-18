import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getPlatformSettings } from "@/lib/platform-settings";
import { saveHomeworkFile } from "@/lib/upload-document";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id || (session.user.role !== "STUDENT" && session.user.role !== "TUTOR")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    const platform = await getPlatformSettings();
    const url = await saveHomeworkFile(file, session.user.id, platform.maxUploadSizeMb);
    return NextResponse.json({ url, name: file.name.slice(0, 200) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload failed";
    const status = /MB or smaller|Upload a PDF|Invalid upload folder/.test(message) ? 400 : 500;
    if (status === 500) console.error("Homework upload error:", error);
    return NextResponse.json({ error: message }, { status });
  }
}
