"use client";

import { useParticipants, useRoomContext } from "@livekit/components-react";
import { RoomEvent, type RemoteParticipant } from "livekit-client";
import {
  Bell,
  Check,
  Dices,
  Hand,
  ListChecks,
  Pause,
  Play,
  Quote,
  RotateCcw,
  Sparkles,
  Star,
  Timer,
  Watch,
  X,
} from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  ACTIVITY_TOPIC,
  formatClock,
  POLL_MAX_OPTIONS,
  timerDisplayMs,
  type ActivityPerson,
  type ActivityView,
} from "@/lib/class-activity";
import { parseParticipantRole, participantLabel } from "@/lib/classroom-participant";
import type { CommandQuiz } from "@/lib/command-words";
import { CommandComposer } from "./command-drill";
import type { ClassroomRole } from "@/lib/livekit";
import { cn } from "@/lib/utils";

type ActivityContextValue = {
  role: ClassroomRole;
  identity: string;
  view: ActivityView;
  /** Server clock minus this device's clock, so every timer shows the same time. */
  offset: number;
  busy: boolean;
  act: (body: Record<string, unknown>) => Promise<void>;
};

const EMPTY_VIEW: ActivityView = {
  hands: [],
  spotlight: null,
  poll: null,
  timer: null,
  pick: null,
  buzzer: null,
  stars: {},
  boardTheme: null,
  celebrate: null,
  present: null,
};

const ActivityContext = createContext<ActivityContextValue | null>(null);

function errorText(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function playTone(frequencies: number[], gap = 0.12) {
  if (typeof window === "undefined" || !window.AudioContext) return;
  try {
    const context = new window.AudioContext();
    const start = context.currentTime;
    frequencies.forEach((frequency, index) => {
      const tone = context.createOscillator();
      const level = context.createGain();
      tone.type = "sine";
      tone.frequency.value = frequency;
      const at = start + index * gap;
      level.gain.setValueAtTime(0.0001, at);
      level.gain.exponentialRampToValueAtTime(0.08, at + 0.02);
      level.gain.exponentialRampToValueAtTime(0.0001, at + 0.35);
      tone.connect(level);
      level.connect(context.destination);
      tone.start(at);
      tone.stop(at + 0.4);
    });
    window.setTimeout(() => void context.close().catch(() => undefined), 1500);
  } catch {
    /* Sound is a nice extra; ignore browsers that block it. */
  }
}

export function ActivityProvider({
  roomId,
  role,
  children,
}: {
  roomId: string;
  role: ClassroomRole;
  children: ReactNode;
}) {
  const room = useRoomContext();
  const identity = room.localParticipant.identity;
  const [view, setView] = useState<ActivityView>(EMPTY_VIEW);
  const [offset, setOffset] = useState(0);
  const [busy, setBusy] = useState(false);
  const versionRef = useRef(-1);
  const seen = useRef<{
    ready: boolean;
    hands: Set<string>;
    stars: number;
    spotlight: string | null;
    pick: string | null;
  }>({ ready: false, hands: new Set(), stars: 0, spotlight: null, pick: null });

  const apply = useCallback(
    (json: ActivityView & { version?: number; now?: number }) => {
      if (typeof json.version === "number" && json.version >= 0) {
        if (json.version < versionRef.current) return;
        versionRef.current = json.version;
      }
      if (typeof json.now === "number") setOffset(json.now - Date.now());
      setView({
        hands: json.hands ?? [],
        spotlight: json.spotlight ?? null,
        poll: json.poll ?? null,
        timer: json.timer ?? null,
        pick: json.pick ?? null,
        buzzer: json.buzzer ?? null,
        stars: json.stars ?? {},
        boardTheme: json.boardTheme ?? null,
        celebrate: json.celebrate ?? null,
        present: json.present ?? null,
      });
    },
    []
  );

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/classroom/${roomId}/activity`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    if (!res.ok) return;
    apply((await res.json()) as ActivityView);
  }, [apply, roomId]);

  const act = useCallback(
    async (body: Record<string, unknown>) => {
      setBusy(true);
      try {
        const res = await fetch(`/api/classroom/${roomId}/activity`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(body),
        });
        const json = (await res.json().catch(() => ({}))) as ActivityView & { error?: string };
        if (!res.ok) throw new Error(json.error || "Could not update the class");
        apply(json);
      } finally {
        setBusy(false);
      }
    },
    [apply, roomId]
  );

  useEffect(() => {
    const load = () => void refresh().catch(() => undefined);
    load();
    const timer = window.setInterval(load, 2000);
    const onData = (
      _payload: Uint8Array,
      _participant?: RemoteParticipant,
      _kind?: unknown,
      topic?: string
    ) => {
      if (topic === ACTIVITY_TOPIC) load();
    };
    room.on(RoomEvent.DataReceived, onData);
    return () => {
      window.clearInterval(timer);
      room.off(RoomEvent.DataReceived, onData);
    };
  }, [refresh, room]);

  // Gentle notices: the tutor hears about new hands; a student hears about
  // their own spotlight, pick and stars.
  useEffect(() => {
    const prev = seen.current;
    const hands = new Set(view.hands.map((hand) => hand.identity));
    const stars = view.stars[identity]?.count ?? 0;
    const spotlight = view.spotlight?.identity ?? null;
    const pick = view.pick?.id ?? null;
    if (prev.ready) {
      if (role === "tutor") {
        const fresh = view.hands.filter((hand) => !prev.hands.has(hand.identity));
        if (fresh.length > 0) {
          playTone([880]);
          toast.message(
            fresh.length === 1
              ? `${fresh[0].name} raised their hand`
              : `${fresh.length} students raised their hands`
          );
        }
      } else {
        if (stars > prev.stars) {
          playTone([784, 1047]);
          toast.success("Your tutor gave you a star!");
        }
        if (spotlight === identity && prev.spotlight !== identity) {
          toast.message("You're in the spotlight. The class can see you on the big screen.");
        }
        if (pick && pick !== prev.pick && view.pick?.identity === identity) {
          toast.message("You were picked! Your tutor would like you to answer.");
        }
      }
    }
    seen.current = { ready: true, hands, stars, spotlight, pick };
  }, [identity, role, view.hands, view.pick, view.spotlight, view.stars]);

  const value = useMemo<ActivityContextValue>(
    () => ({ role, identity, view, offset, busy, act }),
    [act, busy, identity, offset, role, view]
  );

  return <ActivityContext.Provider value={value}>{children}</ActivityContext.Provider>;
}

export function useActivity() {
  const value = useContext(ActivityContext);
  if (!value) throw new Error("Class activities are only available inside a class");
  return value;
}

/** Same as useActivity, but returns null outside a class (e.g. in previews). */
export function useOptionalActivity() {
  return useContext(ActivityContext);
}

function useNow(active: boolean, offset: number) {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now() + offset);
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [active, offset]);
  return now;
}

/* ------------------------------------------------------------------ */
/* Student: raise hand                                                 */
/* ------------------------------------------------------------------ */

export function useHandToggle() {
  const activity = useActivity();
  const raised = activity.view.hands.some((hand) => hand.identity === activity.identity);
  const toggle = useCallback(() => {
    void activity
      .act({ action: raised ? "hand-lower" : "hand-raise" })
      .catch((error: unknown) => toast.error(errorText(error, "Could not update your hand")));
  }, [activity, raised]);
  return { raised, toggle, busy: activity.busy };
}

export function RaiseHandButton({ className }: { className?: string }) {
  const { raised, toggle, busy } = useHandToggle();
  return (
    <Button
      type="button"
      variant={raised ? "default" : "secondary"}
      className={cn(
        "h-10 shrink-0 rounded-full px-3 sm:h-12",
        raised && "bg-amber-500 text-white ring-2 ring-amber-300 ring-offset-2 hover:bg-amber-500/90",
        className
      )}
      onClick={toggle}
      disabled={busy}
      aria-pressed={raised}
      aria-label={raised ? "Lower your hand" : "Raise your hand"}
    >
      <Hand className="h-5 w-5" />
      <span className="ml-2 hidden text-sm sm:inline">{raised ? "Lower hand" : "Raise hand"}</span>
    </Button>
  );
}

/* ------------------------------------------------------------------ */
/* Tutor: class tools dialog                                           */
/* ------------------------------------------------------------------ */

type ToolTab = "poll" | "command" | "timer" | "pick" | "buzzer";

function CommandTab({ onDone }: { onDone: () => void }) {
  const activity = useActivity();
  const send = (quiz: CommandQuiz) => {
    void activity
      .act({
        action: "poll-start",
        kind: "command",
        question: quiz.question,
        options: quiz.options,
        correct: quiz.correct,
        explain: quiz.explain,
      })
      .then(() => {
        toast.success("Drill sent to the class");
        onDone();
      })
      .catch((error: unknown) => toast.error(errorText(error, "Could not send the drill")));
  };
  return <CommandComposer busy={activity.busy} onSend={send} />;
}

const POLL_PRESETS: Array<{ label: string; options: string[] }> = [
  { label: "A–D", options: ["A", "B", "C", "D"] },
  { label: "True / False", options: ["True", "False"] },
  { label: "Yes / No", options: ["Yes", "No"] },
];

function PollComposer({ onDone }: { onDone: () => void }) {
  const activity = useActivity();
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState<string[]>(["A", "B", "C", "D"]);
  const [correct, setCorrect] = useState<number | null>(null);

  const filled = options.map((option) => option.trim()).filter(Boolean);
  const canStart = question.trim().length > 0 && filled.length >= 2 && !activity.busy;

  const start = () => {
    const kept = options.map((option) => option.trim());
    const index = correct !== null && kept[correct] ? kept.slice(0, correct).filter(Boolean).length : null;
    void activity
      .act({ action: "poll-start", question, options: kept.filter(Boolean), correct: index })
      .then(() => {
        toast.success(correct !== null ? "Quiz sent to the class" : "Poll sent to the class");
        onDone();
      })
      .catch((error: unknown) => toast.error(errorText(error, "Could not start the poll")));
  };

  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium">
        Question
        <Input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          maxLength={300}
          placeholder="e.g. What is 3x + 2 = 11?"
          className="mt-1"
          autoFocus
        />
      </label>
      <div className="flex flex-wrap gap-1.5">
        {POLL_PRESETS.map((preset) => (
          <Button
            key={preset.label}
            type="button"
            size="sm"
            variant="outline"
            className="h-7 rounded-full text-xs"
            onClick={() => {
              setOptions(preset.options);
              setCorrect(null);
            }}
          >
            {preset.label}
          </Button>
        ))}
      </div>
      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">
          Answers. Tick the right one to make it a quiz, or leave none ticked for a poll.
        </p>
        {options.map((option, index) => (
          <div key={index} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCorrect(correct === index ? null : index)}
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border",
                correct === index
                  ? "border-emerald-500 bg-emerald-500 text-white"
                  : "border-border text-muted-foreground"
              )}
              aria-label={correct === index ? "Unmark right answer" : "Mark as the right answer"}
              aria-pressed={correct === index}
            >
              <Check className="h-4 w-4" />
            </button>
            <Input
              value={option}
              maxLength={120}
              onChange={(event) =>
                setOptions(options.map((item, i) => (i === index ? event.target.value : item)))
              }
              placeholder={`Answer ${index + 1}`}
            />
            {options.length > 2 && (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-8 w-8 shrink-0"
                aria-label="Remove answer"
                onClick={() => {
                  setOptions(options.filter((_item, i) => i !== index));
                  setCorrect(correct === null ? null : correct === index ? null : correct > index ? correct - 1 : correct);
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        ))}
        {options.length < POLL_MAX_OPTIONS && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 text-xs"
            onClick={() => setOptions([...options, ""])}
          >
            + Add answer
          </Button>
        )}
      </div>
      <Button type="button" className="w-full rounded-full" disabled={!canStart} onClick={start}>
        {correct !== null ? "Send quiz" : "Send poll"}
      </Button>
    </div>
  );
}

const TIMER_PRESETS = [30, 60, 120, 300, 600];

function TimerComposer({ onDone }: { onDone: () => void }) {
  const activity = useActivity();
  const [minutes, setMinutes] = useState("1");
  const [seconds, setSeconds] = useState("0");

  const startTimer = (totalSeconds: number) => {
    void activity
      .act({ action: "timer-set", mode: "timer", durationMs: totalSeconds * 1000 })
      .then(onDone)
      .catch((error: unknown) => toast.error(errorText(error, "Could not start the timer")));
  };

  const custom = (Number(minutes) || 0) * 60 + (Number(seconds) || 0);

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-sm font-medium">Countdown</p>
        <div className="flex flex-wrap gap-1.5">
          {TIMER_PRESETS.map((value) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant="outline"
              className="rounded-full"
              disabled={activity.busy}
              onClick={() => startTimer(value)}
            >
              {value < 60 ? `${value}s` : `${value / 60} min`}
            </Button>
          ))}
        </div>
        <div className="mt-3 flex items-end gap-2">
          <label className="text-xs text-muted-foreground">
            Minutes
            <Input
              type="number"
              min={0}
              max={180}
              value={minutes}
              onChange={(event) => setMinutes(event.target.value)}
              className="mt-1 w-20"
              data-no-emoji
            />
          </label>
          <label className="text-xs text-muted-foreground">
            Seconds
            <Input
              type="number"
              min={0}
              max={59}
              value={seconds}
              onChange={(event) => setSeconds(event.target.value)}
              className="mt-1 w-20"
              data-no-emoji
            />
          </label>
          <Button
            type="button"
            className="rounded-full"
            disabled={activity.busy || custom < 1}
            onClick={() => startTimer(custom)}
          >
            <Timer className="mr-1.5 h-4 w-4" />
            Start
          </Button>
        </div>
      </div>
      <div className="border-t border-border pt-4">
        <p className="mb-2 text-sm font-medium">Stopwatch</p>
        <Button
          type="button"
          variant="secondary"
          className="rounded-full"
          disabled={activity.busy}
          onClick={() =>
            void activity
              .act({ action: "timer-set", mode: "stopwatch", durationMs: 0 })
              .then(onDone)
              .catch((error: unknown) => toast.error(errorText(error, "Could not start the stopwatch")))
          }
        >
          <Watch className="mr-1.5 h-4 w-4" />
          Start stopwatch
        </Button>
      </div>
    </div>
  );
}

function useStudents(): ActivityPerson[] {
  const participants = useParticipants();
  return useMemo(
    () =>
      participants
        .filter((participant) => parseParticipantRole(participant.metadata) !== "tutor")
        .map((participant) => ({
          identity: participant.identity,
          name: participantLabel(participant),
        })),
    [participants]
  );
}

function PickComposer({ onDone }: { onDone: () => void }) {
  const activity = useActivity();
  const students = useStudents();
  const [skipPicked, setSkipPicked] = useState(true);
  const picked = useRef(new Set<string>());

  const pick = () => {
    let pool = skipPicked ? students.filter((student) => !picked.current.has(student.identity)) : students;
    if (pool.length === 0) {
      picked.current.clear();
      pool = students;
    }
    if (pool.length === 0) {
      toast.message("No students are in the class yet");
      return;
    }
    const choice = pool[Math.floor(Math.random() * pool.length)];
    picked.current.add(choice.identity);
    void activity
      .act({ action: "pick", person: choice })
      .then(onDone)
      .catch((error: unknown) => toast.error(errorText(error, "Could not pick a student")));
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Picks one student at random and shows their name to the class.{" "}
        {students.length === 1 ? "1 student is here." : `${students.length} students are here.`}
      </p>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={skipPicked}
          onChange={(event) => setSkipPicked(event.target.checked)}
          className="h-4 w-4"
        />
        Don&apos;t pick the same student twice until everyone has had a turn
      </label>
      <Button type="button" className="w-full rounded-full" disabled={activity.busy} onClick={pick}>
        <Dices className="mr-1.5 h-4 w-4" />
        Pick a student
      </Button>
    </div>
  );
}

function BuzzerComposer({ onDone }: { onDone: () => void }) {
  const activity = useActivity();
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Opens a buzzer on every student&apos;s screen. The first to press shows at the top, so you
        can run quick &quot;first to answer&quot; rounds.
      </p>
      <Button
        type="button"
        className="w-full rounded-full"
        disabled={activity.busy}
        onClick={() =>
          void activity
            .act({ action: "buzzer-open" })
            .then(onDone)
            .catch((error: unknown) => toast.error(errorText(error, "Could not open the buzzer")))
        }
      >
        <Bell className="mr-1.5 h-4 w-4" />
        Open the buzzer
      </Button>
    </div>
  );
}

export function ClassToolsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [tab, setTab] = useState<ToolTab>("poll");
  const close = () => onOpenChange(false);
  const tabs: Array<{ key: ToolTab; label: string; icon: ReactNode }> = [
    { key: "poll", label: "Poll / quiz", icon: <ListChecks className="h-4 w-4" /> },
    { key: "command", label: "Command words", icon: <Quote className="h-4 w-4" /> },
    { key: "timer", label: "Timer", icon: <Timer className="h-4 w-4" /> },
    { key: "pick", label: "Pick", icon: <Dices className="h-4 w-4" /> },
    { key: "buzzer", label: "Buzzer", icon: <Bell className="h-4 w-4" /> },
  ];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Class tools</DialogTitle>
          <DialogDescription>Keep the class involved. Everyone sees these live.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-5 gap-1 rounded-xl bg-muted p-1">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                "flex flex-col items-center gap-1 rounded-lg px-1 py-1.5 text-[11px] font-medium",
                tab === item.key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
              )}
              aria-pressed={tab === item.key}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
        {tab === "poll" && <PollComposer onDone={close} />}
        {tab === "command" && <CommandTab onDone={close} />}
        {tab === "timer" && <TimerComposer onDone={close} />}
        {tab === "pick" && <PickComposer onDone={close} />}
        {tab === "buzzer" && <BuzzerComposer onDone={close} />}
        <CelebrateButton className="w-full" onDone={close} />
      </DialogContent>
    </Dialog>
  );
}

/** Confetti and a cheer on everyone's screen. Tutor only. */
export function CelebrateButton({
  className,
  compact,
  onDone,
}: {
  className?: string;
  compact?: boolean;
  onDone?: () => void;
}) {
  const activity = useOptionalActivity();
  if (!activity || activity.role !== "tutor") return null;
  return (
    <Button
      type="button"
      variant="outline"
      size={compact ? "sm" : "default"}
      className={cn("gap-1.5", className)}
      disabled={activity.busy}
      title="Celebrate with confetti on everyone's screen"
      onClick={() => {
        activity
          .act({ action: "celebrate" })
          .then(() => onDone?.())
          .catch((error) => toast.error(errorText(error, "Could not celebrate")));
      }}
    >
      <span aria-hidden>🎉</span>
      {compact ? <span className="sr-only">Celebrate</span> : "Celebrate the class"}
    </Button>
  );
}

/* ------------------------------------------------------------------ */
/* Live cards over the class                                           */
/* ------------------------------------------------------------------ */

function Card({
  title,
  icon,
  onClose,
  children,
  tone = "default",
}: {
  title: string;
  icon: ReactNode;
  onClose?: () => void;
  children: ReactNode;
  tone?: "default" | "amber";
}) {
  return (
    <div
      className={cn(
        "pointer-events-auto w-full rounded-2xl border bg-card/95 p-3 shadow-xl backdrop-blur-md",
        tone === "amber" ? "border-amber-300" : "border-border"
      )}
    >
      <div className="mb-2 flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary">
          {icon}
        </span>
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</p>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
            aria-label={`Close ${title.toLowerCase()}`}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function TimerCard() {
  const activity = useActivity();
  const timer = activity.view.timer;
  const tutor = activity.role === "tutor";
  const now = useNow(Boolean(timer?.startedAt), activity.offset);
  const rang = useRef<string | null>(null);
  const display = timer ? timerDisplayMs(timer, timer.startedAt ? now : 0) : 0;
  const running = Boolean(timer && timer.startedAt !== null);
  const done = timer?.mode === "timer" && display <= 0;
  const timerId = timer?.id ?? null;
  useEffect(() => {
    if (!done || !running || !timerId || rang.current === timerId) return;
    rang.current = timerId;
    playTone([988, 784, 988, 784], 0.18);
  }, [done, running, timerId]);
  if (!timer) return null;
  const fail = (error: unknown) => toast.error(errorText(error, "Could not update the timer"));

  return (
    <Card
      title={timer.mode === "timer" ? "Timer" : "Stopwatch"}
      icon={timer.mode === "timer" ? <Timer className="h-4 w-4" /> : <Watch className="h-4 w-4" />}
      onClose={tutor ? () => void activity.act({ action: "timer-clear" }).catch(fail) : undefined}
    >
      <p
        className={cn(
          "text-center font-mono text-4xl font-semibold tabular-nums",
          done ? "text-destructive" : timer.mode === "timer" && display <= 10_000 ? "text-amber-600" : ""
        )}
        aria-live="polite"
      >
        {done ? "Time's up" : formatClock(display)}
      </p>
      {tutor && (
        <div className="mt-2 flex justify-center gap-2">
          {running && !done ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="rounded-full"
              onClick={() => void activity.act({ action: "timer-pause" }).catch(fail)}
            >
              <Pause className="mr-1 h-4 w-4" />
              Pause
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              className="rounded-full"
              onClick={() => void activity.act({ action: "timer-start" }).catch(fail)}
            >
              <Play className="mr-1 h-4 w-4" />
              {done ? "Again" : "Start"}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-full"
            onClick={() => void activity.act({ action: "timer-reset" }).catch(fail)}
          >
            <RotateCcw className="mr-1 h-4 w-4" />
            Reset
          </Button>
        </div>
      )}
    </Card>
  );
}

function PollCard() {
  const activity = useActivity();
  const poll = activity.view.poll;
  const tutor = activity.role === "tutor";
  const [showNames, setShowNames] = useState(false);
  if (!poll) return null;
  const quiz = tutor ? poll.correct !== null : poll.reveal && poll.correct !== null;
  const drill = poll.kind === "command";
  const fail = (error: unknown) => toast.error(errorText(error, "Could not update the question"));
  const max = Math.max(1, ...(poll.counts ?? [1]));

  const answer = (choice: number) => {
    void activity
      .act({ action: "poll-answer", pollId: poll.id, choice })
      .catch((error: unknown) => toast.error(errorText(error, "Could not send your answer")));
  };

  return (
    <Card
      title={drill ? "Command words" : quiz ? "Quiz" : "Poll"}
      icon={<ListChecks className="h-4 w-4" />}
      onClose={tutor ? () => void activity.act({ action: "poll-end" }).catch(fail) : undefined}
    >
      <p className="mb-2 text-sm font-medium leading-snug">{poll.question}</p>
      {drill && !poll.question.startsWith("In an exam question") && (
        <p className="-mt-1 mb-2 text-xs font-semibold text-primary">Which answer earns full marks?</p>
      )}
      <ul className="space-y-1.5">
        {poll.options.map((option, index) => {
          const mine = poll.myChoice === index;
          const right = poll.correct === index;
          const count = poll.counts?.[index] ?? 0;
          const showBar = poll.counts !== null;
          return (
            <li key={index}>
              <button
                type="button"
                disabled={tutor || !poll.open || activity.busy}
                onClick={() => answer(index)}
                className={cn(
                  "relative flex w-full items-center gap-2 overflow-hidden rounded-xl border px-3 py-2 text-left text-sm transition",
                  !tutor && poll.open && "hover:border-primary",
                  mine ? "border-primary bg-primary/5" : "border-border",
                  showBar && right && "border-emerald-500",
                  "disabled:cursor-default"
                )}
                aria-pressed={mine}
              >
                {showBar && (
                  <span
                    className={cn(
                      "absolute inset-y-0 left-0",
                      right ? "bg-emerald-500/15" : "bg-primary/10"
                    )}
                    style={{ width: `${(count / max) * 100}%` }}
                    aria-hidden
                  />
                )}
                {drill && (
                  <span className="relative shrink-0 self-start font-semibold text-muted-foreground">
                    {String.fromCharCode(65 + index)}
                  </span>
                )}
                <span className={cn("relative min-w-0 flex-1", drill ? "whitespace-normal leading-snug" : "truncate")}>
                  {option}
                </span>
                {showBar && right && <Check className="relative h-4 w-4 text-emerald-600" />}
                {mine && !showBar && <Check className="relative h-4 w-4 text-primary" />}
                {showBar && <span className="relative text-xs tabular-nums text-muted-foreground">{count}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {poll.explain && (
        <p className="mt-2 rounded-lg bg-emerald-50 p-2 text-xs leading-snug text-emerald-900">
          <strong>Why:</strong> {poll.explain}
        </p>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        {tutor
          ? `${poll.total} answered${poll.open ? "" : " · answers closed"}`
          : poll.reveal
            ? poll.correct !== null
              ? poll.myChoice === poll.correct
                ? "You got it right!"
                : poll.myChoice === null
                  ? "You didn't answer this one."
                  : "Not quite. The right answer is ticked."
              : "Here's how the class answered."
            : poll.open
              ? poll.myChoice === null
                ? "Tap your answer. You can change it until the tutor closes it."
                : "Answer sent. You can still change it."
              : "Answers are closed. Waiting for the results."}
      </p>
      {tutor && (
        <>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {poll.open && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="h-8 rounded-full"
                onClick={() => void activity.act({ action: "poll-close" }).catch(fail)}
              >
                Close answers
              </Button>
            )}
            {!poll.reveal && (
              <Button
                type="button"
                size="sm"
                className="h-8 rounded-full"
                onClick={() => void activity.act({ action: "poll-reveal" }).catch(fail)}
              >
                Show results to class
              </Button>
            )}
            {poll.answers && poll.answers.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 rounded-full"
                onClick={() => setShowNames((value) => !value)}
              >
                {showNames ? "Hide names" : "Who answered what"}
              </Button>
            )}
          </div>
          {showNames && poll.answers && (
            <ul className="mt-2 max-h-32 space-y-0.5 overflow-y-auto text-xs">
              {poll.answers.map((item, index) => (
                <li key={index} className="flex justify-between gap-2">
                  <span className="truncate">{item.name}</span>
                  <span
                    className={cn(
                      "shrink-0 font-medium",
                      poll.correct !== null &&
                        (item.choice === poll.correct ? "text-emerald-600" : "text-destructive")
                    )}
                  >
                    {poll.options[item.choice]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}

function PickCard() {
  const activity = useActivity();
  const pick = activity.view.pick;
  const tutor = activity.role === "tutor";
  if (!pick) return null;
  const me = pick.identity === activity.identity;
  return (
    <Card
      title="Picked"
      icon={<Dices className="h-4 w-4" />}
      tone={me ? "amber" : "default"}
      onClose={
        tutor
          ? () =>
              void activity
                .act({ action: "pick-clear" })
                .catch((error: unknown) => toast.error(errorText(error, "Could not close that")))
          : undefined
      }
    >
      <p
        key={pick.id}
        className="text-center text-2xl font-semibold"
        style={{ animation: "ztl-pick-pop 420ms ease-out" }}
      >
        {me ? "You!" : pick.name}
      </p>
    </Card>
  );
}

function BuzzerCard() {
  const activity = useActivity();
  const buzzer = activity.view.buzzer;
  const tutor = activity.role === "tutor";
  const lastCount = useRef(0);
  const count = buzzer?.presses.length ?? 0;
  useEffect(() => {
    if (tutor && count > lastCount.current && lastCount.current === 0) playTone([660, 990], 0.08);
    lastCount.current = count;
  }, [count, tutor]);
  if (!buzzer) return null;
  const fail = (error: unknown) => toast.error(errorText(error, "Could not update the buzzer"));
  const myPlace = buzzer.presses.findIndex((press) => press.identity === activity.identity);

  return (
    <Card
      title="Buzzer"
      icon={<Bell className="h-4 w-4" />}
      onClose={tutor ? () => void activity.act({ action: "buzzer-clear" }).catch(fail) : undefined}
    >
      {!tutor && (
        <button
          type="button"
          disabled={!buzzer.open || myPlace >= 0 || activity.busy}
          onClick={() =>
            void activity
              .act({ action: "buzzer-press", buzzerId: buzzer.id })
              .catch((error: unknown) => toast.error(errorText(error, "Too late!")))
          }
          className={cn(
            "mx-auto mb-2 flex h-24 w-24 items-center justify-center rounded-full text-lg font-bold text-white shadow-lg transition active:scale-95",
            buzzer.open && myPlace < 0 ? "bg-red-500 hover:bg-red-600" : "bg-muted-foreground/40"
          )}
        >
          {myPlace >= 0 ? `#${myPlace + 1}` : buzzer.open ? "BUZZ" : "Closed"}
        </button>
      )}
      {buzzer.presses.length > 0 ? (
        <ol className="max-h-32 space-y-0.5 overflow-y-auto text-sm">
          {buzzer.presses.map((press, index) => (
            <li key={press.identity} className={cn("flex gap-2", index === 0 && "font-semibold")}>
              <span className="w-6 tabular-nums text-muted-foreground">{index + 1}.</span>
              <span className="truncate">{press.identity === activity.identity ? "You" : press.name}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-center text-xs text-muted-foreground">
          {buzzer.open ? "Waiting for the first buzz…" : "The buzzer is closed."}
        </p>
      )}
      {tutor && (
        <div className="mt-2 flex gap-1.5">
          {buzzer.open ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-8 rounded-full"
              onClick={() => void activity.act({ action: "buzzer-close" }).catch(fail)}
            >
              Close buzzer
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            className="h-8 rounded-full"
            onClick={() => void activity.act({ action: "buzzer-open" }).catch(fail)}
          >
            New round
          </Button>
        </div>
      )}
    </Card>
  );
}

function HandsCard() {
  const activity = useActivity();
  if (activity.role !== "tutor" || activity.view.hands.length === 0) return null;
  const fail = (error: unknown) => toast.error(errorText(error, "Could not update that hand"));
  return (
    <Card
      title={`Raised hands (${activity.view.hands.length})`}
      icon={<Hand className="h-4 w-4" />}
      tone="amber"
      onClose={() => void activity.act({ action: "hands-clear" }).catch(fail)}
    >
      <ol className="max-h-40 space-y-1 overflow-y-auto">
        {activity.view.hands.map((hand, index) => (
          <li key={hand.identity} className="flex items-center gap-1.5 text-sm">
            <span className="w-5 tabular-nums text-muted-foreground">{index + 1}.</span>
            <span className="min-w-0 flex-1 truncate">{hand.name}</span>
            <Button
              type="button"
              size="sm"
              className="h-7 rounded-full px-2 text-xs"
              onClick={() =>
                void activity
                  .act({ action: "spotlight", person: { identity: hand.identity, name: hand.name } })
                  .catch(fail)
              }
            >
              Spotlight
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 rounded-full px-2 text-xs"
              onClick={() =>
                void activity.act({ action: "hand-lower", identity: hand.identity }).catch(fail)
              }
            >
              Lower
            </Button>
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** Floating cards in the top-right of the class: hands, timer, poll, pick, buzzer. */
export function ActivityOverlay() {
  const activity = useOptionalActivity();
  if (!activity) return null;
  const { view, role } = activity;
  const any =
    view.timer || view.poll || view.pick || view.buzzer || (role === "tutor" && view.hands.length > 0);
  return (
    <>
      <Confetti />
      {any ? (
        <div className="pointer-events-none absolute right-2 top-2 z-20 flex max-h-[calc(100%-1rem)] w-[min(20rem,calc(100%-1rem))] flex-col gap-2 overflow-y-auto sm:right-3 sm:top-3">
          <HandsCard />
          <TimerCard />
          <PollCard />
          <BuzzerCard />
          <PickCard />
        </div>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Celebrate: confetti on everyone's screen                            */
/* ------------------------------------------------------------------ */

const CONFETTI_COLORS = ["#0071E3", "#facc15", "#ef4444", "#22c55e", "#a855f7", "#f97316", "#ec4899", "#06b6d4"];
const CONFETTI_MS = 3800;

type ConfettiPiece = {
  left: number;
  delay: number;
  duration: number;
  drift: number;
  spin: number;
  size: number;
  color: string;
  round: boolean;
};

function makeConfetti(count: number): ConfettiPiece[] {
  return Array.from({ length: count }, (_, index) => ({
    left: Math.random() * 100,
    delay: Math.random() * 0.6,
    duration: 2.2 + Math.random() * 1.4,
    drift: (Math.random() - 0.5) * 160,
    spin: 360 + Math.random() * 720,
    size: 7 + Math.random() * 7,
    color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
    round: Math.random() < 0.3,
  }));
}

function Confetti() {
  const activity = useOptionalActivity();
  const celebrate = activity?.view.celebrate ?? null;
  const offset = activity?.offset ?? 0;
  const [burst, setBurst] = useState<{ id: string; pieces: ConfettiPiece[] } | null>(null);
  const seenRef = useRef<string | null>(null);

  const celebrateId = celebrate?.id ?? null;
  const celebrateAt = celebrate?.at ?? 0;
  const offsetRef = useRef(offset);
  useEffect(() => {
    offsetRef.current = offset;
  }, [offset]);

  // Start a burst once per celebration. The class state is polled every few
  // seconds, so this must depend on the celebration's id only.
  useEffect(() => {
    if (!celebrateId || seenRef.current === celebrateId) return;
    const first = seenRef.current === null;
    seenRef.current = celebrateId;
    // Joining late (or reloading) should not replay an old celebration.
    if (first && Date.now() + offsetRef.current - celebrateAt > 8000) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    playTone([523, 659, 784, 1047], 0.09);
    const show = window.setTimeout(
      () => setBurst({ id: celebrateId, pieces: makeConfetti(reduce ? 24 : 110) }),
      0
    );
    return () => window.clearTimeout(show);
  }, [celebrateAt, celebrateId]);

  // Each burst clears itself, whatever else re-renders meanwhile.
  const burstId = burst?.id ?? null;
  useEffect(() => {
    if (!burstId) return;
    const hide = window.setTimeout(() => setBurst(null), CONFETTI_MS);
    return () => window.clearTimeout(hide);
  }, [burstId]);

  if (!burst) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" aria-hidden key={burst.id}>
      <style>{`@keyframes ztl-confetti{0%{transform:translate3d(0,-10vh,0) rotate(0)}100%{transform:translate3d(var(--drift),110vh,0) rotate(var(--spin))}}`}</style>
      <div className="absolute left-1/2 top-[18%] -translate-x-1/2 animate-bounce rounded-full bg-white/95 px-5 py-2 text-lg font-bold text-slate-900 shadow-xl">
        🎉 Well done! 🎉
      </div>
      {burst.pieces.map((piece, index) => (
        <span
          key={index}
          className="absolute top-0 block"
          style={
            {
              left: `${piece.left}%`,
              width: piece.size,
              height: piece.round ? piece.size : piece.size * 0.45,
              background: piece.color,
              borderRadius: piece.round ? "9999px" : "2px",
              animation: `ztl-confetti ${piece.duration}s cubic-bezier(.2,.6,.4,1) ${piece.delay}s forwards`,
              "--drift": `${piece.drift}px`,
              "--spin": `${piece.spin}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tile extras: hand, stars, spotlight                                 */
/* ------------------------------------------------------------------ */

export function TileActivityBadges({
  identity,
  name,
  isTutorTile,
  compact,
}: {
  identity: string;
  name: string;
  isTutorTile: boolean;
  compact: boolean;
}) {
  const activity = useOptionalActivity();
  if (!activity) return null;
  const stars = activity.view.stars[identity]?.count ?? 0;
  const hand = activity.view.hands.some((item) => item.identity === identity);
  const spotlight = activity.view.spotlight?.identity === identity;
  const tutorViewing = activity.role === "tutor" && !isTutorTile;
  const fail = (error: unknown) => toast.error(errorText(error, "Could not update that"));

  return (
    <div
      className={cn(
        "absolute left-1.5 top-1.5 z-20 flex items-center gap-1",
        compact ? "text-[10px]" : "text-xs"
      )}
    >
      {hand && (
        <span
          className="flex items-center gap-1 rounded-full bg-amber-500 px-1.5 py-0.5 font-semibold text-white shadow"
          title="Hand raised"
        >
          <Hand className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
        </span>
      )}
      {spotlight && !compact && (
        <span className="flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 font-semibold text-primary-foreground shadow">
          <Sparkles className="h-3.5 w-3.5" />
          Spotlight
        </span>
      )}
      {(stars > 0 || tutorViewing) && (
        <span className="flex items-center gap-0.5 rounded-full bg-black/65 py-0.5 pl-1.5 pr-1 font-semibold text-amber-300 shadow">
          <Star className={cn("fill-current", compact ? "h-3 w-3" : "h-3.5 w-3.5")} />
          <span className="tabular-nums text-white">{stars}</span>
          {tutorViewing && (
            <button
              type="button"
              className={cn(
                "ml-0.5 flex items-center justify-center rounded-full bg-amber-400 font-bold text-black hover:bg-amber-300",
                compact ? "h-4 w-4 text-[10px]" : "h-5 w-5 text-xs"
              )}
              onClick={() =>
                void activity
                  .act({ action: "star", delta: 1, person: { identity, name } })
                  .then(() => toast.success(`Star for ${name}`))
                  .catch(fail)
              }
              aria-label={`Give ${name} a star`}
            >
              +
            </button>
          )}
        </span>
      )}
      {tutorViewing && !compact && (
        <button
          type="button"
          className={cn(
            "flex h-6 items-center gap-1 rounded-full px-2 font-medium shadow",
            spotlight ? "bg-white/90 text-slate-900" : "bg-black/65 text-white hover:bg-black/80"
          )}
          onClick={() =>
            void activity
              .act({
                action: "spotlight",
                person: spotlight ? null : { identity, name },
              })
              .catch(fail)
          }
          aria-label={spotlight ? `Remove ${name} from the spotlight` : `Spotlight ${name}`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {spotlight ? "Unspotlight" : "Spotlight"}
        </button>
      )}
    </div>
  );
}

/** The identity in the spotlight, for layouts that make it bigger. */
export function useSpotlightIdentity() {
  return useOptionalActivity()?.view.spotlight?.identity ?? null;
}
