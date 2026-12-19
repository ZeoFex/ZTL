"use client";

import { Check } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  COMMAND_ITEMS,
  COMMAND_SUBJECTS,
  COMMAND_WORDS,
  itemQuiz,
  meaningQuiz,
  type CommandQuiz,
} from "@/lib/command-words";
import { cn } from "@/lib/utils";

type Mode = "meaning" | "full" | "own";

const MODES: Array<{ key: Mode; label: string }> = [
  { key: "meaning", label: "What it means" },
  { key: "full", label: "Full-mark answer" },
  { key: "own", label: "Write your own" },
];

/**
 * Tutor: send a command-word drill. Students pick an answer; when the tutor
 * shows the results, everyone sees why the right answer earns full marks.
 */
export function CommandComposer({
  busy,
  onSend,
}: {
  busy: boolean;
  onSend: (quiz: CommandQuiz) => void;
}) {
  const [mode, setMode] = useState<Mode>("meaning");
  const [word, setWord] = useState("Explain");
  const [level, setLevel] = useState<"all" | "JHS" | "SHS">("all");
  const [subject, setSubject] = useState("all");
  const [itemId, setItemId] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState(["", "", ""]);
  const [correct, setCorrect] = useState<number | null>(null);
  const [why, setWhy] = useState("");

  const items = useMemo(
    () =>
      COMMAND_ITEMS.filter(
        (item) => (level === "all" || item.level === level) && (subject === "all" || item.subject === subject)
      ),
    [level, subject]
  );
  const chosen = COMMAND_ITEMS.find((item) => item.id === itemId) ?? null;

  const ownReady =
    question.trim().length > 0 &&
    answers.filter((answer) => answer.trim()).length >= 2 &&
    correct !== null &&
    answers[correct]?.trim();

  const send = () => {
    if (mode === "meaning") {
      const quiz = meaningQuiz(word);
      if (quiz) onSend(quiz);
    } else if (mode === "full" && chosen) {
      onSend(itemQuiz(chosen));
    } else if (mode === "own" && ownReady && correct !== null) {
      const kept = answers.map((answer) => answer.trim());
      onSend({
        question: question.trim(),
        options: kept.filter(Boolean),
        correct: kept.slice(0, correct).filter(Boolean).length,
        explain: why.trim() || "The right answer gives the point and explains it: Point → Explain → Example.",
      });
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1 text-[11px] font-medium">
        {MODES.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setMode(item.key)}
            className={cn(
              "rounded-lg px-1 py-1.5",
              mode === item.key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
            )}
            aria-pressed={mode === item.key}
          >
            {item.label}
          </button>
        ))}
      </div>

      {mode === "meaning" && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            Students choose what the word asks them to do. Examiners say many candidates state when asked to explain.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {COMMAND_WORDS.map((item) => (
              <button
                key={item.word}
                type="button"
                onClick={() => setWord(item.word)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs",
                  word === item.word ? "border-primary bg-primary text-primary-foreground" : "border-border"
                )}
                aria-pressed={word === item.word}
              >
                {item.word}
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === "full" && (
        <div className="space-y-2">
          <div className="flex gap-2">
            <select
              value={level}
              onChange={(event) => setLevel(event.target.value as typeof level)}
              className="h-8 rounded-lg border border-border bg-background px-2 text-xs"
              aria-label="Level"
            >
              <option value="all">All levels</option>
              <option value="JHS">JHS</option>
              <option value="SHS">SHS</option>
            </select>
            <select
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              className="h-8 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-xs"
              aria-label="Subject"
            >
              <option value="all">All subjects</option>
              {COMMAND_SUBJECTS.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
          <ul className="max-h-56 space-y-1 overflow-y-auto pr-1">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setItemId(item.id)}
                  className={cn(
                    "w-full rounded-lg border px-2.5 py-1.5 text-left text-xs",
                    itemId === item.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
                  )}
                  aria-pressed={itemId === item.id}
                >
                  <span className="font-semibold">{item.command}</span>
                  <span className="text-muted-foreground"> · {item.subject} · {item.level}</span>
                  <span className="mt-0.5 block leading-snug">{item.question}</span>
                </button>
              </li>
            ))}
            {items.length === 0 && <li className="text-xs text-muted-foreground">No questions for this choice yet.</li>}
          </ul>
        </div>
      )}

      {mode === "own" && (
        <div className="space-y-2">
          <Textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={300}
            placeholder="Question with its command word, e.g. Explain why iron rusts faster near the sea."
            className="min-h-16 text-sm"
          />
          <p className="text-xs text-muted-foreground">
            Write sample answers: one that only states, one that lists, one that explains. Tick the full-mark one.
          </p>
          {answers.map((answer, index) => (
            <div key={index} className="flex items-start gap-2">
              <button
                type="button"
                onClick={() => setCorrect(correct === index ? null : index)}
                className={cn(
                  "mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border",
                  correct === index ? "border-emerald-500 bg-emerald-500 text-white" : "border-border text-muted-foreground"
                )}
                aria-label={correct === index ? "Unmark full-mark answer" : "Mark as the full-mark answer"}
                aria-pressed={correct === index}
              >
                <Check className="h-4 w-4" />
              </button>
              <Textarea
                value={answer}
                maxLength={400}
                onChange={(event) => setAnswers(answers.map((item, i) => (i === index ? event.target.value : item)))}
                placeholder={`Sample answer ${index + 1}`}
                className="min-h-10 text-sm"
              />
            </div>
          ))}
          <Input
            value={why}
            onChange={(event) => setWhy(event.target.value)}
            maxLength={600}
            placeholder="Why it earns full marks (shown with the results)"
          />
        </div>
      )}

      <Button
        type="button"
        className="w-full rounded-full"
        disabled={busy || (mode === "full" && !chosen) || (mode === "own" && !ownReady)}
        onClick={send}
      >
        Send drill
      </Button>
    </div>
  );
}
