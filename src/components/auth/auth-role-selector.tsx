"use client";

import { GraduationCap, Landmark, Presentation } from "lucide-react";
import { cn } from "@/lib/utils";

export type AuthRole = "student" | "tutor" | "host";

interface AuthRoleSelectorProps {
  value: AuthRole;
  onChange: (role: AuthRole) => void;
  label?: string;
  /** Show the lecturer (Host) choice. Only the sign-up page needs it. */
  includeHost?: boolean;
  /** One card per row with a line on what each account is for (sign-up chooser). */
  detailed?: boolean;
}

export function AuthRoleSelector({
  value,
  onChange,
  label,
  includeHost = false,
  detailed = false,
}: AuthRoleSelectorProps) {
  return (
    <div className="space-y-3">
      {label ? <p className="text-sm text-slate-500">{label}</p> : null}
      <div className="grid grid-cols-2 gap-3">
        <div className={cn(detailed && "col-span-2")}>
          <RoleCard
            selected={value === "student"}
            onClick={() => onChange("student")}
            icon={GraduationCap}
            title="I'm a Student"
            detail={detailed ? "Find a tutor, book lessons and join study groups" : undefined}
          />
        </div>
        <div className={cn(detailed && "col-span-2")}>
          <RoleCard
            selected={value === "tutor"}
            onClick={() => onChange("tutor")}
            icon={Presentation}
            title="I'm a Tutor"
            detail={detailed ? "Teach students on ZTL and get paid for each lesson" : undefined}
          />
        </div>
        {includeHost ? (
          <div className="col-span-2">
            <RoleCard
              selected={value === "host"}
              onClick={() => onChange("host")}
              icon={Landmark}
              title="I'm a lecturer or teacher"
              detail="Run your own classes and courses with your school email"
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function RoleCard({
  selected,
  onClick,
  icon: Icon,
  title,
  detail,
}: {
  selected: boolean;
  onClick: () => void;
  icon: typeof GraduationCap;
  title: string;
  detail?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl border-2 px-4 py-4 text-left transition-all",
        selected
          ? "border-[#0066CC] bg-[#EFF6FF] shadow-sm"
          : "border-slate-200 bg-white hover:border-slate-300"
      )}
    >
      <span
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2",
          selected ? "border-[#0066CC]" : "border-slate-300"
        )}
      >
        {selected && <span className="h-2 w-2 rounded-full bg-[#0066CC]" />}
      </span>
      <Icon
        className={cn("h-5 w-5 shrink-0", selected ? "text-[#0066CC]" : "text-slate-400")}
      />
      <span
        className={cn(
          "text-sm font-semibold leading-tight",
          selected ? "text-[#0066CC]" : "text-slate-600"
        )}
      >
        {title}
        {detail ? (
          <span className="mt-0.5 block text-xs font-normal text-slate-500">{detail}</span>
        ) : null}
      </span>
    </button>
  );
}
