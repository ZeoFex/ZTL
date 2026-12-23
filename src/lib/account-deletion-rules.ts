import type { AdminTier, Role } from "@/generated/prisma";
import { isSuperAdmin } from "@/lib/admin-permissions";

/**
 * Owner rule (2026-12-23): every user can ask for their account to be
 * permanently deleted, but must say why. Nothing is deleted until an admin
 * approves the request.
 */
export const DELETION_REASON_MIN = 15;
export const DELETION_REASON_MAX = 2000;

export function deletionReasonError(reason: string) {
  const trimmed = reason.trim();
  if (trimmed.length < DELETION_REASON_MIN) {
    return `Please tell us why you want to delete your account (at least ${DELETION_REASON_MIN} characters).`;
  }
  if (trimmed.length > DELETION_REASON_MAX) {
    return `Please keep the reason under ${DELETION_REASON_MAX} characters.`;
  }
  return null;
}

/** Who may approve deleting this account. Null means allowed. */
export function approvalBlock(params: {
  target: { id: string; role: Role; adminTier: AdminTier | null };
  approverId: string;
  approverTier: AdminTier | null;
}) {
  if (params.target.id === params.approverId) {
    return "Another admin has to approve deleting your own account.";
  }
  if (params.target.role === "ADMIN" && params.target.adminTier === "SUPERADMIN") {
    return "Super admin accounts cannot be deleted.";
  }
  if (params.target.role === "ADMIN" && !isSuperAdmin(params.approverTier)) {
    return "Only a super admin can approve deleting an admin account.";
  }
  return null;
}
