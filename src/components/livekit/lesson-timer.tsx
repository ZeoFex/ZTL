"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { dueWarning, lessonPhaseAt, PHASE_LABELS } from "@/lib/lesson-plan";
import { cn } from "@/lib/utils";

/**
 * Shows which part of the lesson the class is in (teaching, recap,
 * questions) and the time left, with a heads-up at 30, 15 and 5 minutes left.
 */
export function LessonTimer({ scheduledAt, durationMinutes }: { scheduledAt: string; durationMinutes: number }) {
  const start = new Date(scheduledAt);
  const [now, setNow] = useState(() => new Date());
  const shown = useRef(new Set<number>());

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(interval);
  }, []);

  const state = lessonPhaseAt(start, durationMinutes, now);

  useEffect(() => {
    if (state.phase === "before" || state.phase === "over") return;
    // Marks already passed when someone joins late are skipped, except the next one.
    const mark = dueWarning(state.classLeft, shown.current);
    if (mark === null) return;
    for (const passed of [30, 15, 5]) if (passed >= mark) shown.current.add(passed);
    toast.info(`${state.classLeft} minutes left in this class`, {
      description:
        state.phase === "teach"
          ? `Recap starts in ${state.phaseLeft} min.`
          : state.phase === "recap"
            ? `Questions start in ${state.phaseLeft} min.`
            : "Time for the last questions.",
    });
  }, [state.classLeft, state.phase, state.phaseLeft]);

  if (Number.isNaN(start.getTime())) return null;
  const { split } = state;
  const label =
    state.phase === "before"
      ? `Starts in ${state.phaseLeft} min`
      : state.phase === "over"
        ? PHASE_LABELS.over
        : `${PHASE_LABELS[state.phase]} · ${state.classLeft} min left`;

  return (
    <Badge
      variant="outline"
      title={`Lesson plan: ${split.teach} min teaching, ${split.recap} recap, ${split.qa} questions`}
      className={cn(
        "gap-1.5",
        state.phase === "recap" && "border-amber-300 bg-amber-50 text-amber-800",
        state.phase === "qa" && "border-sky-300 bg-sky-50 text-sky-800",
        state.phase === "over" && "border-red-300 bg-red-50 text-red-700",
        state.classLeft > 0 && state.classLeft <= 5 && state.phase !== "before" && "border-red-300 text-red-700"
      )}
    >
      <span className="hidden text-[10px] text-muted-foreground sm:inline">
        {split.teach}/{split.recap}/{split.qa}
      </span>
      {label}
    </Badge>
  );
}
