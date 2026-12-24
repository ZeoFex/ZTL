"use client";

import { usePathname } from "next/navigation";
import { StudentMobileNav } from "@/components/layout/student-mobile-nav";
import { StudentSidebar } from "@/components/layout/student-sidebar";
import { StudentTopbar } from "@/components/layout/student-topbar";
import { studentNav } from "@/lib/navigation";

const PAGE_TITLES: Record<string, string> = {
  "/student/dashboard": "Dashboard",
  "/student/scheduling": "Scheduling sessions",
  "/student/classes": "Booking sessions",
  "/student/book": "Book Session",
  "/student/tutors": "Tutors",
  "/student/payments": "Payments",
  "/student/messages": "Messages",
  "/student/materials": "Study materials",
  "/student/lectures": "Lectures",
  "/student/courses": "Courses",
  "/student/settings": "Settings",
};

function titleForPath(pathname: string) {
  const match = Object.entries(PAGE_TITLES).find(([path]) => pathname.startsWith(path));
  return match?.[1] ?? "Student";
}

export function StudentShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="student-shell h-dvh overflow-hidden p-0 lg:h-screen lg:p-4">
      <div className="flex h-full flex-col lg:flex-row lg:gap-4">
        <StudentSidebar items={studentNav} />

        <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white lg:rounded-3xl lg:border lg:border-slate-100 lg:shadow-[0_4px_24px_-8px_rgba(15,23,42,0.12)]">
          <StudentTopbar title={titleForPath(pathname)} />
          <div className="student-page-content">{children}</div>
          <StudentMobileNav />
        </main>
      </div>
    </div>
  );
}
