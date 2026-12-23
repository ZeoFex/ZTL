import type { AdminTier } from "@/generated/prisma";
import { approvalBlock, deletionReasonError } from "@/lib/account-deletion-rules";
import { getAppBaseUrl } from "@/lib/app-url";
import { sendDeletionEmail } from "@/lib/email/account-deletion";
import { displayUserName } from "@/lib/portal-data";
import { prisma } from "@/lib/prisma";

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

export async function listDeletionRequests(status: string) {
  const where = status === "ALL" ? {} : { status: status as "PENDING" | "APPROVED" | "DECLINED" | "CANCELLED" };
  const rows = await prisma.accountDeletionRequest.findMany({
    where,
    orderBy: { createdAt: status === "PENDING" ? "asc" : "desc" },
    take: 200,
  });
  const userIds = [...new Set(rows.map((row) => row.userId))];
  const [sessions, messages] = await Promise.all([
    prisma.tutoringSession.groupBy({
      by: ["tutorId"],
      where: { tutorId: { in: userIds } },
      _count: { _all: true },
    }),
    prisma.storedMessage.groupBy({
      by: ["senderId"],
      where: { senderId: { in: userIds } },
      _count: { _all: true },
    }),
  ]);
  const taught = new Map(sessions.map((row) => [row.tutorId, row._count._all]));
  const sent = new Map(messages.map((row) => [row.senderId, row._count._all]));
  const booked = await prisma.tutoringSession.groupBy({
    by: ["studentId"],
    where: { studentId: { in: userIds } },
    _count: { _all: true },
  });
  const asStudent = new Map(booked.map((row) => [row.studentId, row._count._all]));

  return rows.map((row) => ({
    ...toDto(row),
    userId: row.userId,
    email: row.email,
    name: row.name,
    role: row.role,
    reviewedByEmail: row.reviewedByEmail,
    /** What goes with the account, so the admin knows before approving. */
    classes: Math.max(taught.get(row.userId) ?? 0, asStudent.get(row.userId) ?? 0),
    messages: sent.get(row.userId) ?? 0,
  }));
}

export async function reviewDeletionRequest(params: {
  requestId: string;
  action: "approve" | "decline";
  note?: string;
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
    await sendDeletionEmail({ to: row.email, name: row.name, item: { kind: "declined", note } });
    return { ok: true as const, status: "DECLINED" };
  }

  const target = await prisma.user.findUnique({
    where: { id: row.userId },
    select: { id: true, role: true, adminTier: true, email: true },
  });
  if (!target) {
    // Already gone (for example deleted from Admin > Users): close the request.
    await prisma.accountDeletionRequest.update({
      where: { id: row.id },
      data: { status: "APPROVED", reviewNote: params.note?.trim() || "Account was already deleted", ...reviewed },
    });
    return { ok: true as const, status: "APPROVED" };
  }

  const block = approvalBlock({ target, approverId: params.approver.id, approverTier: params.approver.tier });
  if (block) return { ok: false as const, status: 403, error: block };

  await prisma.$transaction([
    prisma.accountDeletionRequest.update({
      where: { id: row.id },
      data: { status: "APPROVED", reviewNote: params.note?.trim() || null, ...reviewed },
    }),
    prisma.user.delete({ where: { id: target.id } }),
  ]);
  await sendDeletionEmail({ to: target.email, name: row.name, item: { kind: "approved" } });
  return { ok: true as const, status: "APPROVED" };
}
