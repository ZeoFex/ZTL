"use client";

import { Minus, Plus, Target } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  ESSAY_PARTS,
  ESSAY_TOTAL,
  LOSS_REASONS,
  MAX_LOSS_COUNT,
  essayTotal,
  type EssayScores,
} from "@/lib/waec-marking";

export type Losses = Record<string, number>;

/** Tutor: tap a reason each time a mark is lost to it. */
export function LossPicker({ value, onChange }: { value: Losses; onChange: (value: Losses) => void }) {
  const set = (key: string, count: number) => {
    const next = { ...value };
    if (count <= 0) delete next[key];
    else next[key] = Math.min(MAX_LOSS_COUNT, count);
    onChange(next);
  };
  const total = Object.values(value).reduce((sum, count) => sum + count, 0);
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-slate-600">
        Marks lost to… <span className="font-normal text-slate-500">(tap each time; {total} so far)</span>
      </p>
      <div className="flex flex-wrap gap-1.5">
        {LOSS_REASONS.map((reason) => {
          const count = value[reason.key] ?? 0;
          return (
            <span
              key={reason.key}
              className={cn(
                "inline-flex items-center overflow-hidden rounded-full border text-xs",
                count > 0 ? "border-red-300 bg-red-50 text-red-800" : "border-slate-200 bg-white text-slate-600"
              )}
            >
              <button
                type="button"
                className="px-2.5 py-1 hover:bg-black/5"
                onClick={() => set(reason.key, count + 1)}
                title={reason.tip}
              >
                {reason.label}
                {count > 0 && <strong className="ml-1 tabular-nums">−{count}</strong>}
              </button>
              {count > 0 && (
                <button
                  type="button"
                  className="border-l border-red-200 px-1.5 py-1 hover:bg-black/5"
                  aria-label={`One less for ${reason.label}`}
                  onClick={() => set(reason.key, count - 1)}
                >
                  <Minus className="h-3 w-3" />
                </button>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}

const EMPTY_ESSAY: EssayScores = { content: 0, organisation: 0, expression: 0, mechanical: 0 };

/** Tutor: mark an essay on WAEC's split (Content, Organisation, Expression, Mechanical accuracy). */
export function EssayScorer({
  value,
  onChange,
}: {
  value: EssayScores | null;
  onChange: (value: EssayScores | null) => void;
}) {
  if (!value) {
    return (
      <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 underline" onClick={() => onChange(EMPTY_ESSAY)}>
        <Plus className="h-3.5 w-3.5" />
        Mark as an essay (WAEC split)
      </button>
    );
  }
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2.5">
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">Essay marks</span>
        <button type="button" className="text-slate-500 underline" onClick={() => onChange(null)}>
          Not an essay
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ESSAY_PARTS.map((part) => (
          <label key={part.key} className="text-[11px] text-slate-500">
            {part.label} /{part.max}
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              max={part.max}
              step={0.5}
              value={value[part.key]}
              onChange={(event) => {
                const raw = Number(event.target.value);
                const score = Number.isFinite(raw) ? Math.min(part.max, Math.max(0, raw)) : 0;
                onChange({ ...value, [part.key]: score });
              }}
              className="mt-0.5 h-8"
              data-no-emoji
            />
          </label>
        ))}
      </div>
      <p className="mt-1.5 text-xs font-semibold text-slate-700">
        Total {essayTotal(value)}/{ESSAY_TOTAL}
      </p>
    </div>
  );
}

/** Student: where this piece lost marks, with what to do next time. */
export function MarksLostView({
  losses,
  essay,
  tone = "emerald",
}: {
  losses: Losses | null | undefined;
  essay: EssayScores | null | undefined;
  tone?: "emerald" | "slate";
}) {
  const items = LOSS_REASONS.filter((reason) => losses?.[reason.key])
    .map((reason) => ({ ...reason, count: losses![reason.key] }))
    .sort((a, b) => b.count - a.count);
  if (items.length === 0 && !essay) return null;
  return (
    <div className={cn("mt-2 space-y-2", tone === "emerald" ? "text-emerald-950" : "text-slate-800")}>
      {essay && (
        <div className="flex flex-wrap gap-1.5 text-xs">
          {ESSAY_PARTS.map((part) => (
            <span key={part.key} className="rounded-full bg-white px-2 py-0.5 ring-1 ring-slate-200">
              {part.label} <strong>{essay[part.key]}</strong>/{part.max}
            </span>
          ))}
        </div>
      )}
      {items.length > 0 && (
        <div>
          <p className="text-xs font-semibold">Marks lost to</p>
          <ul className="mt-1 space-y-1 text-xs">
            {items.map((item) => (
              <li key={item.key}>
                <span className="mr-1 rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-800">
                  {item.label} −{item.count}
                </span>
                <span className="text-slate-600">{item.tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Student homework page: the habits costing the most marks lately. */
export function MarksLostSummary({
  items,
}: {
  items: Array<{ key: string; label: string; tip: string; count: number }>;
}) {
  if (items.length === 0) return null;
  const top = items.slice(0, 4);
  const max = Math.max(...top.map((item) => item.count));
  return (
    <section className="student-card mb-4 p-4">
      <div className="flex items-start gap-2">
        <Target className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
        <div>
          <h2 className="text-sm font-bold text-slate-900">Where your marks go</h2>
          <p className="text-xs text-slate-500">From your marked homework in the last 60 days</p>
        </div>
      </div>
      <ul className="mt-3 space-y-2">
        {top.map((item) => (
          <li key={item.key} className="text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-slate-800">{item.label}</span>
              <span className="tabular-nums text-xs text-slate-500">
                {item.count} mark{item.count === 1 ? "" : "s"}
              </span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-red-500" style={{ width: `${(item.count / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
        <strong>Fix this first:</strong> {top[0].tip}
      </p>
    </section>
  );
}
