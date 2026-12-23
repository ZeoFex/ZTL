import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin-auth";

/**
 * Accounts are no longer hard-deleted here (that also wiped lessons, files
 * and recordings, which belong to ZeoFex). Use Admin > Account deletions,
 * which removes personal details and only the parts an admin ticks.
 */
export async function DELETE() {
  const authResult = await requireSuperAdmin();
  if ("error" in authResult) return authResult.error;
  return NextResponse.json(
    { error: "Delete accounts from Admin > Account deletions, where you choose what is removed." },
    { status: 410 }
  );
}
