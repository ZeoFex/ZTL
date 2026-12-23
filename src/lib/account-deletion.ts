import type { AdminTier } from "@/generated/prisma";
import {
  approvalBlock,
  DELETED_USER_NAME,
  deletedEmailFor,
  deletionReasonError,
  type DeletionPart,
} from "@/lib/account-deletion-rules";
import { getAppBaseUrl } from "@/lib/app-url";
import { sendDeletionEmail } from "@/lib/email/account-deletion";
import { displayUserName } from "@/lib/portal-data";
import { prisma } from "@/lib/prisma";
import { refreshTutorRating } from "@/lib/record-attendance";
import { markAccountGone } from "@/lib/account-gone";

export type DeletionRequestDto = {
  id: string;
  status: string;
  reason: string;
  reviewNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

function toDto(row: {
  id: string;
  status: string;
  reason: string;
  reviewNote: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
}): DeletionRequestDto {
  return {
    id: row.id,
    status: row.status,
    reason: row.reason,
    reviewNote: row.reviewNote,
    createdAt: row.createdAt.toISOString(),
    reviewedAt: row.reviewedAt?.toISOString() ?? null,
  };
}

/** The user's open request, or their latest declined one so they see the note. */
export async function currentDeletionRequest(userId: string) {
  const row = await prisma.accountDeletionRequest.findFirst({
    where: { userId, status: { in: ["PENDING", "DECLINED"] } },
    orderBy: { createdAt: "desc" },
  });
  return row ? toDto(row) : null;
}

export async function createDeletionRequest(userId: string, reason: string) {
  const error = deletionReasonError(reason);
  if (error) return { ok: false as const, status: 400, error };

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, firstName: true, lastName: true, role: true, adminTier: true },
  });
  if (!user) return { ok: false as const, status: 404, error: "Account not found" };
  if (user.role === "ADMIN" && user.adminTier === "SUPERADMIN") {
    return { ok: false as const, status: 403, error: "Super admin accounts cannot be deleted." };
  }

  const open = await prisma.accountDeletionRequest.findFirst({
    where: { userId, status: "PENDING" },
    select: { id: true },
  });
  if (open) return { ok: false as const, status: 409, error: "You already asked for your account to be deleted. An admin will review it." };

  const name = displayUserName(user);
  const row = await prisma.accountDeletionRequest.create({
    data: { userId, email: user.email, name, role: user.role, reason: reason.trim() },
  });

  await sendDeletionEmail({ to: user.email, name, item: { kind: "received", reason: row.reason } });

  const admins = await prisma.user.findMany({
    where: { role: "ADMIN", id: { not: userId } },
    select: { email: true, name: true, firstName: true, lastName: true },
  });
  const reviewUrl = `${getAppBaseUrl()}/admin/account-deletions`;
  await Promise.all(
    admins.map((admin) =>
      sendDeletionEmail({
        to: admin.email,
        name: displayUserName(admin),
        item: { kind: "admin-alert", userName: name, userEmail: user.email, role: user.role, reason: row.reason, reviewUrl },
      })
    )
  );

  return { ok: true as const, request: toDto(row) };
}

export async function cancelDeletionRequest(userId: string) {
  const result = await prisma.accountDeletionRequest.updateMany({
    where: { userId, status: "PENDING" },
    data: { status: "CANCELLED", reviewedAt: new Date() },
  });
  return result.count > 0;
}

/** How much of each kind the account has, so the admin can choose. */
export async function deletionPartCounts(userId: string): Promise<Record<DeletionPart, number> & { upcomingClasses: number }> {
  const [messages, handedIn, set, reviews, studyGroup, materials, lectures, recordings, upcomingClasses] = await Promise.all([
    prisma.storedMessage.count({ where: { senderId: userId } }),
    prisma.homeworkSubmission.count({ where: { studentId: userId } }),
    prisma.homework.count({ where: { tutorId: userId } }),
    prisma.sessionReview.count({ where: { studentId: userId } }),
    prisma.studyGroup.count({ where: { ownerId: userId } }),
    prisma.studyMaterial.count({ where: { tutorId: userId } }),
    prisma.lectureVideo.count({ where: { tutorId: userId } }),
    prisma.sessionRecording.count({ where: { uploadedById: userId } }),
    prisma.tutoringSession.count({
      where: {
        OR: [{ tutorId: userId }, { studentId: userId }, { participants: { some: { studentId: userId } } }],
        status: { in: ["SCHEDULED", "ACTIVE"] },
        scheduledAt: { gt: new Date() },
      },
    }),
  ]);
  return { messages, homework: handedIn + set, reviews, studyGroup, materials, lectures, recordings, upcomingClasses };
}

export async function listDeletionRequests(status: string) {
  const where = status === "ALL" ? {} : { status: status as "PENDING" | "APPROVED" | "DECLINED" | "CANCELLED" };
  const rows = await prisma.accountDeletionRequest.findMany({
    where,
    orderBy: { createdAt: status === "PENDING" ? "asc" : "desc" },
    take: 200,
  });
  return Promise.all(
    rows.map(async (row) => ({
      ...toDto(row),
      userId: row.userId,
      email: row.email,
      name: row.name,
      role: row.role,
      reviewedByEmail: row.reviewedByEmail,
      requestedByAdmin: row.requestedByAdmin,
      deletedParts: row.deletedParts,
      counts: row.status === "PENDING" ? await deletionPartCounts(row.userId) : null,
    }))
  );
}

/** Admin > Users > Delete: an admin starts the same reviewed deletion. */
export async function adminStartDeletion(params: { userId: string; reason: string; adminId: string }) {
  const error = deletionReasonError(params.reason);
  if (error) return { ok: false as const, status: 400, error: error.replace("you want to delete your account", "this account is being deleted") };
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { id: true, email: true, name: true, firstName: true, lastName: true, role: true, adminTier: true },
  });
  if (!user) return { ok: false as const, status: 404, error: "User not found" };
  if (user.email.endsWith("@deleted.ztl.invalid")) return { ok: false as const, status: 409, error: "This account is already deleted" };
  if (user.id === params.adminId) return { ok: false as const, status: 400, error: "You cannot delete your own account" };
  if (user.role === "ADMIN" && user.adminTier === "SUPERADMIN") {
    return { ok: false as const, status: 403, error: "Super admin accounts cannot be deleted" };
  }
  const open = await prisma.accountDeletionRequest.findFirst({ where: { userId: user.id, status: "PENDING" } });
  if (open) return { ok: true as const, requestId: open.id };
  const row = await prisma.accountDeletionRequest.create({
    data: {
      userId: user.id,
      email: user.email,
      name: displayUserName(user),
      role: user.role,
      reason: params.reason.trim(),
      requestedByAdmin: true,
    },
  });
  return { ok: true as const, requestId: row.id };
}

/**
 * Remove the person's details and sign-in, keep the account row so lessons,
 * files and recordings stay linked to a "Deleted user". Then delete only the
 * parts the admin ticked.
 */
async function eraseAccount(userId: string, parts: DeletionPart[]) {
  const pick = new Set(parts);
  const reviewedTutors = pick.has("reviews")
    ? (await prisma.sessionReview.findMany({ where: { studentId: userId }, select: { tutorId: true } })).map((r) => r.tutorId)
    : [];

  await prisma.$transaction([
    ...(pick.has("messages") ? [prisma.storedMessage.deleteMany({ where: { senderId: userId } })] : []),
    ...(pick.has("homework")
      ? [
          prisma.homeworkSubmission.deleteMany({ where: { studentId: userId } }),
          prisma.homework.deleteMany({ where: { tutorId: userId } }),
        ]
      : []),
    ...(pick.has("reviews") ? [prisma.sessionReview.deleteMany({ where: { studentId: userId } })] : []),
    ...(pick.has("studyGroup") ? [prisma.studyGroup.deleteMany({ where: { ownerId: userId } })] : []),
    ...(pick.has("materials") ? [prisma.studyMaterial.deleteMany({ where: { tutorId: userId } })] : []),
    ...(pick.has("lectures") ? [prisma.lectureVideo.deleteMany({ where: { tutorId: userId } })] : []),
    ...(pick.has("recordings") ? [prisma.sessionRecording.deleteMany({ where: { uploadedById: userId } })] : []),
    // Personal details always go.
    prisma.account.deleteMany({ where: { userId } }),
    prisma.session.deleteMany({ where: { userId } }),
    prisma.studyGroupMember.deleteMany({ where: { userId } }),
    prisma.tutorAvailabilitySlot.deleteMany({ where: { tutorId: userId } }),
    prisma.tutorOpenHour.deleteMany({ where: { tutorId: userId } }),
    prisma.openSessionRequest.deleteMany({ where: { studentId: userId, status: "OPEN" } }),
    prisma.studentProfile.updateMany({
      where: { userId },
      data: { schoolName: null, schoolRegionState: null, parentName: null, parentEmail: null, parentPhone: null },
    }),
    prisma.tutorProfile.updateMany({
      where: { userId },
      data: {
        bio: null,
        institutionName: null,
        transcriptUrl: null,
        certificateUrl: null,
        nationalIdUrl: null,
        livePhotoUrl: null,
        payoutMethod: null,
        payoutProvider: null,
        payoutAccountName: null,
        payoutAccountNumber: null,
        featuredOnHomepage: false,
        verified: false,
        verificationStatus: "REJECTED",
      },
    }),
    prisma.user.update({
      where: { id: userId },
      data: {
        name: DELETED_USER_NAME,
        firstName: null,
        middleName: null,
        lastName: null,
        dateOfBirth: null,
        email: deletedEmailFor(userId),
        emailVerified: null,
        phone: null,
        country: null,
        regionState: null,
        timeZone: null,
        image: null,
        passwordHash: null,
        adminTier: null,
        role: "STUDENT",
      },
    }),
  ]);

  markAccountGone(userId);
  for (const tutorId of new Set(reviewedTutors)) await refreshTutorRating(tutorId);
}

export async function reviewDeletionRequest(params: {
  requestId: string;
  action: "approve" | "decline";
  note?: string;
  parts?: DeletionPart[];
  approver: { id: string; email: string | null | undefined; tier: AdminTier | null };
}) {
  const row = await prisma.accountDeletionRequest.findUnique({ where: { id: params.requestId } });
  if (!row) return { ok: false as const, status: 404, error: "Request not found" };
  if (row.status !== "PENDING") {
    return { ok: false as const, status: 409, error: "This request has already been handled" };
  }

  const reviewed = {
    reviewedById: params.approver.id,
    reviewedByEmail: params.approver.email ?? null,
    reviewedAt: new Date(),
  };

  if (params.action === "decline") {
    const note = params.note?.trim() ?? "";
    if (note.length < 5) {
      return { ok: false as const, status: 400, error: "Write a short note to the user saying why" };
    }
    await prisma.accountDeletionRequest.update({
      where: { id: row.id },
      data: { status: "DECLINED", reviewNote: note, ...reviewed },
    });
    if (!row.requestedByAdmin) {
      await sendDeletionEmail({ to: row.email, name: row.name, item: { kind: "declined", note } });
    }
    return { ok: true as const, status: "DECLINED" };
  }

  const target = await prisma.user.findUnique({
    where: { id: row.userId },
    select: { id: true, role: true, adminTier: true, email: true },
  });
  if (!target || target.email === deletedEmailFor(row.userId)) {
    await prisma.accountDeletionRequest.update({
      where: { id: row.id },
      data: { status: "APPROVED", reviewNote: params.note?.trim() || "Account was already deleted", ...reviewed },
    });
    return { ok: true as const, status: "APPROVED" };
  }

  const block = approvalBlock({ target, approverId: params.approver.id, approverTier: params.approver.tier });
  if (block) return { ok: false as const, status: 403, error: block };

  const parts = params.parts ?? [];
  const contactEmail = target.email;
  await eraseAccount(target.id, parts);
  await prisma.accountDeletionRequest.update({
    where: { id: row.id },
    data: { status: "APPROVED", reviewNote: params.note?.trim() || null, deletedParts: parts, ...reviewed },
  });
  await sendDeletionEmail({ to: contactEmail, name: row.name, item: { kind: "approved" } });
  return { ok: true as const, status: "APPROVED" };
}
