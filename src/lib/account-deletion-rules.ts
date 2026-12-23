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

/**
 * Owner decision (2026-12-23): uploaded videos, files and recorded lessons
 * belong to ZeoFex under the agreement, so approving a deletion removes the
 * person's details only. Anything else is deleted only if the admin ticks it.
 */
export const DELETION_PARTS = [
  { key: "messages", label: "Messages they sent" },
  { key: "homework", label: "Homework they handed in or set" },
  { key: "reviews", label: "Reviews they wrote" },
  { key: "studyGroup", label: "Study group they created" },
  { key: "materials", label: "Study files they uploaded" },
  { key: "lectures", label: "Lecture videos they uploaded" },
  { key: "recordings", label: "Class recordings they uploaded" },
] as const;

export type DeletionPart = (typeof DELETION_PARTS)[number]["key"];

const PART_KEYS = new Set<string>(DELETION_PARTS.map((part) => part.key));

export function cleanDeletionParts(parts: unknown): DeletionPart[] {
  if (!Array.isArray(parts)) return [];
  return [...new Set(parts.filter((part): part is DeletionPart => typeof part === "string" && PART_KEYS.has(part)))];
}

/** The placeholder email a deleted account keeps, so it can never sign in again. */
export function deletedEmailFor(userId: string) {
  return `deleted-${userId}@deleted.ztl.invalid`;
}

export const DELETED_USER_NAME = "Deleted user";
