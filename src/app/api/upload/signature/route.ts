import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getUploadSignature, isCloudinaryConfigured } from "@/lib/cloudinary";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      { error: "Cloudinary is not configured" },
      { status: 503 }
    );
  }

  // Sign uploads only into the caller's own folder; the browser does not pick it.
  const folder = `ztl/uploads/${session.user.id ?? "anonymous"}`;

  try {
    const signature = getUploadSignature(folder);
    return NextResponse.json(signature);
  } catch (error) {
    console.error("Cloudinary signature error:", error);
    return NextResponse.json({ error: "Failed to sign upload" }, { status: 500 });
  }
}
