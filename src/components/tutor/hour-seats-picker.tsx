"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  formatSlotLabel,
  MIN_GAP_MINUTES,
  minutesFromClock,
  START_MINUTE_STEP,
} from "@/lib/availability";
import { BOOKING_TIME_SLOTS } from "@/lib/constants/time-slots";
import { cn } from "@/lib/utils";

export type PickedHour = { minutes: number; seats: number };

const CLOCK_HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const CLOCK_MINUTES = Array.from({ length: 60 / START_MINUTE_STEP }, (_, i) => i * START_MINUTE_STEP);

/**
 * 24 hour buttons, a "pick any time" clock (hour, minutes, AM/PM), and
 * "who can book each hour" (1-on-1 or a group with seats).
 * Used for calendar days and for the default weekly hours.
 */
export function HourSeatsPicker(props: {
  value: PickedHour[];
  onChange: (next: PickedHour[]) => void;
  classSize: number;
  booked?: Set<number>;
  suggested?: Set<number>;
}) {
  const { value, onChange, classSize } = props;
  const selected = new Set(value.map((hour) => hour.minutes));
  const seatsFor = (minutes: number) => value.find((hour) => hour.minutes === minutes)?.seats ?? 1;
  const groupDefault = Math.max(2, Math.min(5, classSize));

  const [clockHour, setClockHour] = useState(7);
  const [clockMinute, setClockMinute] = useState(30);
  const [clockPeriod, setClockPeriod] = useState<"AM" | "PM">("PM");
  const [clash, setClash] = useState<string | null>(null);

  const remove = (minutes: number) => {
    setClash(null);
    onChange(value.filter((hour) => hour.minutes !== minutes));
  };
  /** Adds a start time unless it overlaps another (classes last an hour). */
  const add = (minutes: number) => {
    const near = value.find((hour) => Math.abs(hour.minutes - minutes) < MIN_GAP_MINUTES);
    if (near) {
      setClash(
        near.minutes === minutes
          ? `${formatSlotLabel(minutes)} is already open.`
          : `${formatSlotLabel(minutes)} overlaps ${formatSlotLabel(near.minutes)}. Open times must be at least an hour apart.`
      );
      return;
    }
    setClash(null);
    onChange([...value, { minutes, seats: 1 }].sort((a, b) => a.minutes - b.minutes));
  };
  const toggle = (minutes: number) => (selected.has(minutes) ? remove(minutes) : add(minutes));
  const setSeats = (minutesList: number[], seats: number) =>
    onChange(
      value.map((hour) => (minutesList.includes(hour.minutes) ? { ...hour, seats } : hour))
    );

  return (
    <div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {BOOKING_TIME_SLOTS.map((label, hour) => {
          const minutes = hour * 60;
          const on = selected.has(minutes);
          const booked = props.booked?.has(minutes);
          const suggested = !on && props.suggested?.has(minutes);
          return (
            <Button
              key={label}
              type="button"
              variant={on ? "default" : "outline"}
              className={cn(
                "h-auto flex-col gap-0.5 rounded-xl py-2",
                on ? "tutor-gradient-btn" : "tutor-outline-btn",
                suggested && "border-dashed border-sky-400"
              )}
              onClick={() => toggle(minutes)}
              title={suggested ? "One of your default hours" : undefined}
            >
              <span className="text-sm">{label}</span>
              {on ? (
                <span className="rounded-full bg-white/25 px-1.5 text-[10px] font-semibold">
                  {booked ? "Booked" : seatsFor(minutes) <= 1 ? "1-on-1" : `Group ${seatsFor(minutes)}`}
                </span>
              ) : suggested ? (
                <span className="text-[10px] font-semibold text-sky-600">Default</span>
              ) : null}
            </Button>
          );
        })}
      </div>

      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
        <p className="text-sm font-semibold text-slate-900">Or pick any time</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <select
            aria-label="Hour"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm"
            value={clockHour}
            onChange={(event) => setClockHour(Number(event.target.value))}
          >
            {CLOCK_HOURS.map((hour) => (
              <option key={hour} value={hour}>
                {hour}
              </option>
            ))}
          </select>
          <span className="text-sm font-semibold text-slate-500">:</span>
          <select
            aria-label="Minutes"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm"
            value={clockMinute}
            onChange={(event) => setClockMinute(Number(event.target.value))}
          >
            {CLOCK_MINUTES.map((minute) => (
              <option key={minute} value={minute}>
                {String(minute).padStart(2, "0")}
              </option>
            ))}
          </select>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5" role="group" aria-label="AM or PM">
            {(["AM", "PM"] as const).map((period) => (
              <button
                key={period}
                type="button"
                aria-pressed={clockPeriod === period}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-semibold",
                  clockPeriod === period ? "bg-[#0071E3] text-white" : "text-slate-600"
                )}
                onClick={() => setClockPeriod(period)}
              >
                {period}
              </button>
            ))}
          </div>
          <Button
            type="button"
            size="sm"
            className="tutor-gradient-btn rounded-lg"
            onClick={() => add(minutesFromClock(clockHour, clockMinute, clockPeriod))}
          >
            <Plus className="mr-1 h-4 w-4" />
            Add {formatSlotLabel(minutesFromClock(clockHour, clockMinute, clockPeriod))}
          </Button>
        </div>
        {clash ? <p className="mt-2 text-xs font-medium text-amber-700">{clash}</p> : null}
      </div>

      {value.length > 0 ? (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-900">Who can book each hour</h4>
              <p className="text-xs text-slate-500">
                1-on-1: one student, then the hour closes. Group: students share one class up to the seats you set.
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="tutor-outline-btn rounded-xl"
                onClick={() => setSeats(value.map((hour) => hour.minutes), 1)}
              >
                All 1-on-1
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="tutor-outline-btn rounded-xl"
                disabled={classSize < 2}
                onClick={() => setSeats(value.map((hour) => hour.minutes), groupDefault)}
              >
                All group
              </Button>
            </div>
          </div>
          <ul className="mt-3 divide-y divide-slate-100">
            {value.map(({ minutes, seats }) => {
              const group = seats > 1;
              return (
                <li key={minutes} className="flex flex-wrap items-center gap-3 py-2.5">
                  <span className="w-20 text-sm font-semibold text-slate-800">{formatSlotLabel(minutes)}</span>
                  <div className="inline-flex rounded-xl border border-slate-200 p-0.5">
                    <button
                      type="button"
                      className={cn(
                        "rounded-lg px-3 py-1 text-xs font-semibold",
                        !group ? "bg-[#0071E3] text-white" : "text-slate-600"
                      )}
                      onClick={() => setSeats([minutes], 1)}
                    >
                      1-on-1
                    </button>
                    <button
                      type="button"
                      disabled={classSize < 2}
                      className={cn(
                        "rounded-lg px-3 py-1 text-xs font-semibold disabled:opacity-40",
                        group ? "bg-[#0071E3] text-white" : "text-slate-600"
                      )}
                      onClick={() => setSeats([minutes], group ? seats : groupDefault)}
                    >
                      Group
                    </button>
                  </div>
                  {group ? (
                    <label className="flex items-center gap-2 text-xs text-slate-600">
                      Up to
                      <input
                        type="number"
                        min={2}
                        max={classSize}
                        aria-label={`Seats at ${formatSlotLabel(minutes)}`}
                        className="h-8 w-20 rounded-lg border border-slate-200 px-2 text-sm"
                        value={seats}
                        onChange={(event) => {
                          const next = Number(event.target.value);
                          if (!Number.isFinite(next)) return;
                          setSeats([minutes], Math.min(Math.max(2, Math.floor(next)), classSize));
                        }}
                      />
                      students
                    </label>
                  ) : (
                    <span className="text-xs text-slate-500">Private lesson</span>
                  )}
                  {props.booked?.has(minutes) ? (
                    <span className="text-xs font-semibold text-emerald-600">A student has booked this hour</span>
                  ) : (
                    <button
                      type="button"
                      className="ml-auto rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      aria-label={`Remove ${formatSlotLabel(minutes)}`}
                      onClick={() => remove(minutes)}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
