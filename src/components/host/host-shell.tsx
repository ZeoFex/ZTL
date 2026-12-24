"use client";

import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { TutorSidebar } from "@/components/layout/tutor-sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { hostNav } from "@/lib/navigation";
import { routes } from "@/lib/routes";

const PAGE_TITLES: Record<string, string> = {
  "/host/dashboard": "Classes",
  "/host/courses": "Courses",
  "/host/recordings": "Recordings",
  "/host/settings": "Settings",
};

function titleForPath(pathname: string) {
  const match = Object.entries(PAGE_TITLES).find(([path]) => pathname.startsWith(path));
  return match?.[1] ?? "Host";
}

export function HostShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const name = session?.user?.name ?? "";

  return (
    <div className="tutor-shell h-dvh overflow-hidden p-0 lg:h-screen lg:p-4">
      <div className="flex h-full flex-col lg:flex-row lg:gap-4">
        <TutorSidebar items={hostNav} roleLabel="Host" homeHref={routes.host.dashboard} />
        <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white lg:rounded-3xl lg:border lg:border-slate-100 lg:shadow-[0_4px_24px_-8px_rgba(15,23,42,0.12)]">
          <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 px-4 sm:px-6">
            <h1 className="text-lg font-bold text-slate-900">{titleForPath(pathname)}</h1>
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <span className="hidden sm:inline">{name}</span>
              <Avatar className="h-9 w-9">
                {session?.user?.image ? <AvatarImage src={session.user.image} alt="" /> : null}
                <AvatarFallback>{(name[0] ?? "H").toUpperCase()}</AvatarFallback>
              </Avatar>
            </div>
          </header>
          <div className="tutor-page-content">{children}</div>
        </main>
      </div>
    </div>
  );
}
