/**
 * Live class activities: raised hands, spotlight, polls and quizzes, a timer or
 * stopwatch, a random student picker, a buzzer and stars. The tutor runs them;
 * students raise hands, answer and buzz. The state is kept on the server, like
 * the screen and whiteboard permissions, so every instance agrees.
 */

export const ACTIVITY_TOPIC = "activity";

export const POLL_MAX_OPTIONS = 6;
export const POLL_QUESTION_MAX = 300;
export const POLL_OPTION_MAX = 120;
/** Command-word drills show whole model answers, so their options can be longer. */
export const COMMAND_OPTION_MAX = 400;
export const POLL_EXPLAIN_MAX = 600;
export type PollKind = "poll" | "command";
export const TIMER_MAX_MS = 3 * 60 * 60 * 1000;
const MAX_HANDS = 60;
const MAX_PRESSES = 60;
const MAX_STARS_PER_STUDENT = 999;

export type ActivityPerson = { identity: string; name: string };
export type RaisedHand = ActivityPerson & { at: number };

export type ActivityPoll = {
  id: string;
  question: string;
  options: string[];
  /** Index of the right answer for a quiz, or null for a plain poll. */
  correct: number | null;
  /** "command": a command-word drill ("which answer earns full marks?"). */
  kind?: PollKind;
  /** Why the right answer is right; shown to students with the results. */
  explain?: string | null;
  /** Students can still answer. */
  open: boolean;
  /** Students can see the results (and the right answer). */
  reveal: boolean;
  startedAt: number;
  answers: Record<string, { choice: number; name: string }>;
};

/**
 * A countdown ("timer") or count-up ("stopwatch"). It is running while
 * startedAt is set; elapsedMs holds the time from earlier runs before a pause.
 */
export type ActivityTimer = {
  id: string;
  mode: "timer" | "stopwatch";
  durationMs: number;
  startedAt: number | null;
  elapsedMs: number;
};

export type ActivityPick = ActivityPerson & { id: string; at: number };

export type ActivityBuzzer = {
  id: string;
  open: boolean;
  openedAt: number;
  presses: RaisedHand[];
};

export type ActivityState = {
  hands: RaisedHand[];
  spotlight: ActivityPerson | null;
  poll: ActivityPoll | null;
  timer: ActivityTimer | null;
  pick: ActivityPick | null;
  buzzer: ActivityBuzzer | null;
  stars: Record<string, { name: string; count: number }>;
  /** Board colour the tutor chose for everyone; null lets each person choose. */
  boardTheme: string | null;
  /** The last celebration (confetti) the tutor sent. */
  celebrate: { id: string; at: number } | null;
  /** A file the tutor is showing to the class, and the page everyone is on. */
  present: ActivityPresent | null;
};

export type PresentKind = "pdf" | "image";

export type ActivityPresent = {
  materialId: string;
  name: string;
  kind: PresentKind;
  page: number;
  pages: number | null;
  at: number;
};

export const PRESENT_MAX_PAGES = 2000;

export type ActivityAction =
  | ({ type: "hand-raise" } & RaisedHand)
  | { type: "hand-lower"; identity: string }
  | { type: "hands-clear" }
  | { type: "spotlight"; person: ActivityPerson | null }
  | {
      type: "poll-start";
      id: string;
      question: string;
      options: string[];
      correct: number | null;
      kind?: PollKind;
      explain?: string | null;
      at: number;
    }
  | { type: "poll-answer"; identity: string; name: string; choice: number }
  | { type: "poll-close" }
  | { type: "poll-reveal" }
  | { type: "poll-end" }
  | { type: "timer-set"; id: string; mode: "timer" | "stopwatch"; durationMs: number; at: number }
  | { type: "timer-start"; at: number }
  | { type: "timer-pause"; at: number }
  | { type: "timer-reset" }
  | { type: "timer-clear" }
  | ({ type: "pick"; id: string; at: number } & ActivityPerson)
  | { type: "pick-clear" }
  | { type: "buzzer-open"; id: string; at: number }
  | ({ type: "buzzer-press" } & RaisedHand)
  | { type: "buzzer-close" }
  | { type: "buzzer-clear" }
  | ({ type: "star"; delta: 1 | -1 } & ActivityPerson)
  | { type: "board-theme"; theme: string | null }
  | { type: "present-open"; materialId: string; name: string; kind: PresentKind; at: number }
  | { type: "present-page"; page: number }
  | { type: "present-pages"; materialId: string; pages: number }
  | { type: "present-close" }
  | { type: "celebrate"; id: string; at: number };

export function emptyActivity(): ActivityState {
  return {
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
}

export function cleanText(value: string, max: number) {
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

function cleanName(name: string) {
  return cleanText(name, 80) || "Student";
}

/** Time the timer has run, in milliseconds, at `now`. */
export function timerElapsed(timer: ActivityTimer, now: number) {
  const running = timer.startedAt === null ? 0 : Math.max(0, now - timer.startedAt);
  return timer.elapsedMs + running;
}

/** Milliseconds to show: time left for a timer, time passed for a stopwatch. */
export function timerDisplayMs(timer: ActivityTimer, now: number) {
  const elapsed = timerElapsed(timer, now);
  if (timer.mode === "stopwatch") return Math.min(elapsed, TIMER_MAX_MS);
  return Math.max(0, timer.durationMs - elapsed);
}

export function formatClock(ms: number) {
  const total = Math.ceil(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const mm = String(minutes).padStart(hours > 0 ? 2 : 1, "0");
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function reduceActivity(state: ActivityState, action: ActivityAction): ActivityState {
  switch (action.type) {
    case "hand-raise": {
      if (state.hands.some((hand) => hand.identity === action.identity)) return state;
      const hand = { identity: action.identity, name: cleanName(action.name), at: action.at };
      return { ...state, hands: [...state.hands, hand].slice(-MAX_HANDS) };
    }
    case "hand-lower": {
      if (!state.hands.some((hand) => hand.identity === action.identity)) return state;
      return { ...state, hands: state.hands.filter((hand) => hand.identity !== action.identity) };
    }
    case "hands-clear":
      return state.hands.length === 0 ? state : { ...state, hands: [] };
    case "spotlight": {
      if (!action.person) return state.spotlight ? { ...state, spotlight: null } : state;
      const person = { identity: action.person.identity, name: cleanName(action.person.name) };
      return {
        ...state,
        spotlight: person,
        hands: state.hands.filter((hand) => hand.identity !== person.identity),
      };
    }
    case "poll-start": {
      const question = cleanText(action.question, POLL_QUESTION_MAX);
      const kind: PollKind = action.kind === "command" ? "command" : "poll";
      const optionMax = kind === "command" ? COMMAND_OPTION_MAX : POLL_OPTION_MAX;
      const options = action.options
        .map((option) => cleanText(option, optionMax))
        .filter(Boolean)
        .slice(0, POLL_MAX_OPTIONS);
      if (!question || options.length < 2) return state;
      const correct =
        action.correct !== null && action.correct >= 0 && action.correct < options.length
          ? action.correct
          : null;
      return {
        ...state,
        poll: {
          id: action.id,
          question,
          options,
          correct,
          kind,
          explain: action.explain ? cleanText(action.explain, POLL_EXPLAIN_MAX) || null : null,
          open: true,
          reveal: false,
          startedAt: action.at,
          answers: {},
        },
      };
    }
    case "poll-answer": {
      const poll = state.poll;
      if (!poll || !poll.open) return state;
      if (!Number.isInteger(action.choice) || action.choice < 0 || action.choice >= poll.options.length) {
        return state;
      }
      if (poll.answers[action.identity]?.choice === action.choice) return state;
      return {
        ...state,
        poll: {
          ...poll,
          answers: {
            ...poll.answers,
            [action.identity]: { choice: action.choice, name: cleanName(action.name) },
          },
        },
      };
    }
    case "poll-close":
      return state.poll?.open ? { ...state, poll: { ...state.poll, open: false } } : state;
    case "poll-reveal":
      return state.poll && !state.poll.reveal
        ? { ...state, poll: { ...state.poll, open: false, reveal: true } }
        : state;
    case "poll-end":
      return state.poll ? { ...state, poll: null } : state;
    case "timer-set": {
      const durationMs =
        action.mode === "timer"
          ? Math.min(TIMER_MAX_MS, Math.max(1000, Math.round(action.durationMs)))
          : 0;
      return {
        ...state,
        timer: { id: action.id, mode: action.mode, durationMs, startedAt: action.at, elapsedMs: 0 },
      };
    }
    case "timer-start": {
      const timer = state.timer;
      if (!timer || timer.startedAt !== null) return state;
      if (timer.mode === "timer" && timer.elapsedMs >= timer.durationMs) {
        return { ...state, timer: { ...timer, elapsedMs: 0, startedAt: action.at } };
      }
      return { ...state, timer: { ...timer, startedAt: action.at } };
    }
    case "timer-pause": {
      const timer = state.timer;
      if (!timer || timer.startedAt === null) return state;
      let elapsedMs = timerElapsed(timer, action.at);
      if (timer.mode === "timer") elapsedMs = Math.min(elapsedMs, timer.durationMs);
      return { ...state, timer: { ...timer, startedAt: null, elapsedMs } };
    }
    case "timer-reset":
      return state.timer
        ? { ...state, timer: { ...state.timer, startedAt: null, elapsedMs: 0 } }
        : state;
    case "timer-clear":
      return state.timer ? { ...state, timer: null } : state;
    case "pick":
      return {
        ...state,
        pick: { id: action.id, identity: action.identity, name: cleanName(action.name), at: action.at },
      };
    case "pick-clear":
      return state.pick ? { ...state, pick: null } : state;
    case "buzzer-open":
      return { ...state, buzzer: { id: action.id, open: true, openedAt: action.at, presses: [] } };
    case "buzzer-press": {
      const buzzer = state.buzzer;
      if (!buzzer || !buzzer.open) return state;
      if (buzzer.presses.some((press) => press.identity === action.identity)) return state;
      if (buzzer.presses.length >= MAX_PRESSES) return state;
      const press = { identity: action.identity, name: cleanName(action.name), at: action.at };
      return { ...state, buzzer: { ...buzzer, presses: [...buzzer.presses, press] } };
    }
    case "buzzer-close":
      return state.buzzer?.open ? { ...state, buzzer: { ...state.buzzer, open: false } } : state;
    case "buzzer-clear":
      return state.buzzer ? { ...state, buzzer: null } : state;
    case "board-theme":
      return { ...state, boardTheme: action.theme };
    case "present-open":
      return {
        ...state,
        present: {
          materialId: action.materialId,
          name: cleanText(action.name, 160) || "File",
          kind: action.kind,
          page: 1,
          pages: action.kind === "image" ? 1 : null,
          at: action.at,
        },
      };
    case "present-page": {
      if (!state.present) return state;
      const max = state.present.pages ?? PRESENT_MAX_PAGES;
      const page = Math.min(Math.max(1, Math.floor(action.page)), max);
      return { ...state, present: { ...state.present, page } };
    }
    case "present-pages": {
      if (!state.present || state.present.materialId !== action.materialId) return state;
      const pages = Math.min(Math.max(1, Math.floor(action.pages)), PRESENT_MAX_PAGES);
      return { ...state, present: { ...state.present, pages, page: Math.min(state.present.page, pages) } };
    }
    case "present-close":
      return { ...state, present: null };
    case "celebrate":
      return { ...state, celebrate: { id: action.id, at: action.at } };
    case "star": {
      const current = state.stars[action.identity]?.count ?? 0;
      const count = Math.min(MAX_STARS_PER_STUDENT, Math.max(0, current + action.delta));
      if (count === current) return state;
      return {
        ...state,
        stars: { ...state.stars, [action.identity]: { name: cleanName(action.name), count } },
      };
    }
  }
}

export function normalizeActivity(value: unknown): ActivityState {
  const empty = emptyActivity();
  if (!value || typeof value !== "object") return empty;
  const raw = value as Partial<ActivityState>;
  return {
    hands: Array.isArray(raw.hands)
      ? raw.hands.filter((hand) => hand && typeof hand.identity === "string")
      : [],
    spotlight: raw.spotlight?.identity ? raw.spotlight : null,
    poll:
      raw.poll && typeof raw.poll.id === "string" && Array.isArray(raw.poll.options)
        ? { ...raw.poll, answers: raw.poll.answers ?? {} }
        : null,
    timer: raw.timer && typeof raw.timer.id === "string" ? raw.timer : null,
    pick: raw.pick?.identity ? raw.pick : null,
    buzzer:
      raw.buzzer && typeof raw.buzzer.id === "string"
        ? { ...raw.buzzer, presses: Array.isArray(raw.buzzer.presses) ? raw.buzzer.presses : [] }
        : null,
    stars: raw.stars && typeof raw.stars === "object" ? raw.stars : {},
    boardTheme: typeof raw.boardTheme === "string" ? raw.boardTheme : null,
    celebrate:
      raw.celebrate && typeof raw.celebrate.id === "string" && typeof raw.celebrate.at === "number"
        ? raw.celebrate
        : null,
    present:
      raw.present && typeof raw.present.materialId === "string" && typeof raw.present.page === "number"
        ? raw.present
        : null,
  };
}

/** What one person in the class may see of a poll. */
export type PollView = {
  id: string;
  question: string;
  options: string[];
  open: boolean;
  reveal: boolean;
  startedAt: number;
  /** Only once revealed, or for the tutor. */
  correct: number | null;
  kind: PollKind;
  /** Only once revealed, or for the tutor. */
  explain: string | null;
  /** Answers per option; only once revealed, or for the tutor. */
  counts: number[] | null;
  total: number;
  myChoice: number | null;
  /** Who answered what; tutor only. */
  answers: Array<{ name: string; choice: number }> | null;
};

export type ActivityView = Omit<ActivityState, "poll" | "hands"> & {
  /** Tutor: everyone's hand. Student: only their own. */
  hands: RaisedHand[];
  poll: PollView | null;
};

export function viewActivity(
  state: ActivityState,
  role: "tutor" | "student",
  identity: string
): ActivityView {
  const tutor = role === "tutor";
  let poll: PollView | null = null;
  if (state.poll) {
    const entries = Object.values(state.poll.answers);
    const counts = state.poll.options.map(
      (_option, index) => entries.filter((answer) => answer.choice === index).length
    );
    const showResults = tutor || state.poll.reveal;
    poll = {
      id: state.poll.id,
      question: state.poll.question,
      options: state.poll.options,
      open: state.poll.open,
      reveal: state.poll.reveal,
      startedAt: state.poll.startedAt,
      correct: showResults ? state.poll.correct : null,
      kind: state.poll.kind ?? "poll",
      explain: showResults ? (state.poll.explain ?? null) : null,
      counts: showResults ? counts : null,
      total: entries.length,
      myChoice: state.poll.answers[identity]?.choice ?? null,
      answers: tutor
        ? entries.map((answer) => ({ name: answer.name, choice: answer.choice }))
        : null,
    };
  }
  return {
    hands: tutor ? state.hands : state.hands.filter((hand) => hand.identity === identity),
    spotlight: state.spotlight,
    poll,
    timer: state.timer,
    pick: state.pick,
    buzzer: state.buzzer,
    stars: state.stars,
    boardTheme: state.boardTheme,
    celebrate: state.celebrate,
    present: state.present,
  };
}
