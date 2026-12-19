import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin-auth";
import { getUploadSignature, isCloudinaryConfigured } from "@/lib/cloudinary";

/** Books can be large, so the admin's browser uploads the PDF straight to storage. */
export async function GET() {
  const result = await requireSuperAdmin();
  if ("error" in result) return result.error;
  if (!isCloudinaryConfigured()) return NextResponse.json({ direct: false });
  return NextResponse.json({ direct: true, ...getUploadSignature("ztl/library") });
}
