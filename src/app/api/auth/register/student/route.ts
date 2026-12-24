import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getPlatformSettings } from "@/lib/platform-settings";
import { getAppBaseUrlFromRequest } from "@/lib/app-url";
import { issueEmailCode } from "@/lib/email-code";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { sendParentWelcomeEmail } from "@/lib/email/lesson-report";
import { sendWelcomeEmail } from "@/lib/email/welcome";
import { studentRegistrationSchema } from "@/lib/validations/registration";
import { buildDisplayName, parseDateOfBirth } from "@/lib/user-name";
import type { SchoolType } from "@/generated/prisma";

export async function POST(request: Request) {
  try {
    const platform = await getPlatformSettings();
    if (!platform.allowStudentSignup) {
      return NextResponse.json(
        { error: "Student registration is currently disabled." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const data = studentRegistrationSchema.parse(body);
    const email = data.email.toLowerCase();

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const byParent = data.registeredByParent === true;
    const parentEmail = byParent ? data.parentEmail?.trim().toLowerCase() || null : null;
    const passwordHash = await hashPassword(data.password);
    const displayName = buildDisplayName(data);

    const created = await prisma.user.create({
      data: {
        emailCodeRequired: true,
        firstName: data.firstName,
        middleName: data.middleName || null,
        lastName: data.lastName,
        name: displayName,
        email,
        phone: data.phone,
        country: data.country,
        regionState: data.regionState,
        dateOfBirth: parseDateOfBirth(data.dateOfBirth),
        termsAcceptedAt: new Date(),
        passwordHash,
        role: "STUDENT",
        studentProfile: {
          create: {
            schoolType: data.schoolType as SchoolType,
            schoolName:
              data.schoolType === "HOME_SCHOOL" ? null : data.schoolName ?? null,
            schoolRegionState:
              data.schoolType === "HOME_SCHOOL"
                ? null
                : data.schoolRegionState ?? null,
            registeredByParent: byParent,
            parentName: byParent ? data.parentName?.trim() || null : null,
            parentEmail: byParent ? parentEmail : null,
            parentPhone: byParent ? data.parentPhone?.trim() || null : null,
          },
        },
      },
    });

    try {
      await issueEmailCode(
        { id: created.id, email, name: displayName },
        getAppBaseUrlFromRequest(request)
      );
    } catch (emailError) {
      console.error("Email code failed:", emailError);
    }

    try {
      await sendWelcomeEmail({ to: email, name: displayName, role: "STUDENT" });
    } catch (emailError) {
      console.error("Student welcome email failed:", emailError);
    }
    if (byParent && parentEmail && parentEmail !== email) {
      try {
        await sendParentWelcomeEmail({
          to: parentEmail,
          parentName: data.parentName?.trim() || "Parent",
          childName: displayName,
        });
      } catch (emailError) {
        console.error("Parent welcome email failed:", emailError);
      }
    }

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }
    console.error("Student registration error:", error);
    return NextResponse.json(
      { error: "Could not create account" },
      { status: 500 }
    );
  }
}
