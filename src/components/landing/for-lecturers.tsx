import Link from "next/link";
import { CalendarClock, ClipboardCheck, KeyRound, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/routes";

const points = [
  { Icon: KeyRound, title: "One join code per course", text: "Students join once and see every class you add." },
  { Icon: CalendarClock, title: "Now, planned or weekly", text: "Start a class straight away or set it for the whole term." },
  { Icon: ClipboardCheck, title: "Attendance list", text: "See who came to each class and download it." },
  { Icon: Video, title: "Recordings", text: "Record a class so students who missed it can watch it later." },
];

/** Homepage section for lecturers and teachers (Host accounts). */
export function ForLecturers() {
  return (
    <section id="lecturers" className="px-4 py-10 sm:px-4 sm:py-14 lg:px-5 lg:py-16">
      <div className="mx-auto grid max-w-[1440px] gap-8 overflow-hidden rounded-3xl border border-border bg-card p-6 sm:p-10 lg:grid-cols-[1fr_1.2fr] lg:gap-12 lg:p-14">
        <div className="flex flex-col justify-center">
          <p className="text-sm font-medium text-[#0071E3]">For lecturers and teachers</p>
          <h2 className="mt-2 text-[1.65rem] font-medium leading-[1.15] tracking-tight text-foreground sm:text-4xl">
            Teach your own students on ZTL
          </h2>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-muted-foreground sm:text-lg">
            Sign up with the email your school gave you, make a course and share its code. Your students join your
            live classes with the same board, polls and tools our tutors use.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button className="h-11 rounded-full bg-foreground px-5 text-sm font-medium text-background hover:bg-foreground/90" asChild>
              <Link href={routes.signupHost}>Sign up as a lecturer</Link>
            </Button>
            <Button variant="ghost" className="h-11 rounded-full px-5 text-sm font-medium" asChild>
              <Link href={routes.login}>Log in</Link>
            </Button>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {points.map(({ Icon, title, text }) => (
            <div key={title} className="rounded-2xl border border-border bg-background p-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0071E3]/10 text-[#0071E3]">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <h3 className="mt-3 text-base font-medium text-foreground">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
