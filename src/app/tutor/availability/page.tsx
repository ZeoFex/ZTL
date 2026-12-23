"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { TutorPageHeader } from "@/components/layout/tutor-page-header";
import { HourSeatsPicker, type PickedHour } from "@/components/tutor/hour-seats-picker";
import { Button } from "@/components/ui/button";
import {
  browserTimeZone,
  defaultHoursForDate,
  shiftViewerDate,
  viewerDate,
  WEEKDAY_NAMES,
  weekdayOfDate,
  zonedSlot,
  type OpenSlot,
} from "@/lib/availability";
import { cn } from "@/lib/utils";

type CalendarHour = { startsAt: string; seats: number; booked: boolean };

const weekOrder = [1, 2, 3, 4, 5, 6, 0];
const weekLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function monthKey(date: string) {
  return date.slice(0, 7);
}

function shiftMonth(key: string, by: number) {
  const [year, month] = key.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1 + by, 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Dates of the month laid out Monday-first, with blanks before the 1st. */
function monthCells(key: string) {
  const [year, month] = key.split("-").map(Number);
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const blanks = (first + 6) % 7;
  const cells: (string | null)[] = Array.from({ length: blanks }, () => null);
  for (let day = 1; day <= days; day += 1) {
    cells.push(`${key}-${String(day).padStart(2, "0")}`);
  }
  return cells;
}

function monthTitle(key: string) {
  const [year, month] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, 1))
  );
}

function dayTitle(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export default function TutorAvailabilityPage() {
  const [timeZone, setTimeZone] = useState("UTC");
  const [hours, setHours] = useState<CalendarHour[]>([]);
  const [defaults, setDefaults] = useState<OpenSlot[]>([]);
  const [daysAhead, setDaysAhead] = useState(120);
  const [month, setMonth] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [draft, setDraft] = useState<PickedHour[]>([]);
  const [defaultDay, setDefaultDay] = useState(1);
  const [defaultDraft, setDefaultDraft] = useState<Record<number, PickedHour[]>>({});
  const [showDefaults, setShowDefaults] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [classSize, setClassSize] = useState(50);
  const [requestLimit, setRequestLimit] = useState("51");
  const [requestNote, setRequestNote] = useState("");
  const [requestPending, setRequestPending] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);

  const today = useMemo(() => viewerDate(new Date(), timeZone), [timeZone]);
  const lastDay = useMemo(() => shiftViewerDate(today, daysAhead, timeZone), [today, daysAhead, timeZone]);

  /** Open hours per day in the tutor's clock, as minutes from midnight. */
  const byDate = useMemo(() => {
    const map = new Map<string, (PickedHour & { booked: boolean })[]>();
    for (const hour of hours) {
      const start = new Date(hour.startsAt);
      const date = viewerDate(start, timeZone);
      const list = map.get(date) ?? [];
      list.push({ minutes: zonedSlot(start, timeZone).minutes, seats: hour.seats, booked: hour.booked });
      map.set(date, list);
    }
    for (const list of map.values()) list.sort((a, b) => a.minutes - b.minutes);
    return map;
  }, [hours, timeZone]);

  const load = useCallback(async () => {
    const response = await fetch("/api/tutor/open-hours", { credentials: "same-origin" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : "Could not load your calendar");
    const zone = data.timeZone || browserTimeZone();
    setTimeZone(zone);
    setHours(data.hours ?? []);
    setDefaults(data.defaults ?? []);
    if (typeof data.classSize === "number") setClassSize(data.classSize);
    if (typeof data.daysAhead === "number") setDaysAhead(data.daysAhead);
    const nextDefaults: Record<number, PickedHour[]> = {};
    for (const slot of (data.defaults ?? []) as OpenSlot[]) {
      nextDefaults[slot.dayOfWeek] = [
        ...(nextDefaults[slot.dayOfWeek] ?? []),
        { minutes: slot.minutes, seats: slot.seats ?? 1 },
      ];
    }
    setDefaultDraft(nextDefaults);
    setMonth((current) => current || monthKey(viewerDate(new Date(), zone)));
  }, []);

  useEffect(() => {
    load()
      .catch((error) => toast.error(error instanceof Error ? error.message : "Could not load your calendar"))
      .finally(() => setLoading(false));
    fetch("/api/tutor/participant-limit", { credentials: "same-origin" })
      .then((response) => response.json())
      .then((data) => {
        if (typeof data.limit === "number") setRequestLimit(String(data.limit + 1));
        if (data.pending) setRequestPending(`Asked for ${data.pending.requestedLimit} participants`);
      })
      .catch(() => undefined);
  }, [load]);

  const pickDate = (date: string) => {
    const next = picked.includes(date) ? picked.filter((item) => item !== date) : [...picked, date].sort();
    setPicked(next);
    // One day picked: start from what is already open on it.
    if (next.length === 1) {
      setDraft((byDate.get(next[0]) ?? []).map(({ minutes, seats }) => ({ minutes, seats })));
    } else if (picked.length === 0 && next.length > 0) {
      setDraft([]);
    }
  };

  const save = async (groups: { dates: string[]; hours: PickedHour[] }[], done: string) => {
    setSaving(true);
    try {
      for (const group of groups) {
        if (group.dates.length === 0) continue;
        const response = await fetch("/api/tutor/open-hours", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ timeZone, dates: group.dates, hours: group.hours }),
        });
        const json = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(json.error ?? "Could not save your hours");
      }
      await load();
      setPicked([]);
      setDraft([]);
      toast.success(done);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save your hours");
    } finally {
      setSaving(false);
    }
  };

  const fillWithDefaults = () => {
    const groups = new Map<number, string[]>();
    for (const date of picked) {
      const weekday = weekdayOfDate(date);
      groups.set(weekday, [...(groups.get(weekday) ?? []), date]);
    }
    const missing = [...groups.keys()].filter(
      (weekday) => !defaults.some((slot) => slot.dayOfWeek === weekday)
    );
    if (missing.length === groups.size) {
      toast.error("You have no default hours for these days. Set them under Default hours below.");
      return;
    }
    void save(
      [...groups.entries()]
        .filter(([weekday]) => !missing.includes(weekday))
        .map(([, dates]) => ({ dates, hours: defaultHoursForDate(dates[0], defaults) })),
      missing.length > 0
        ? "Default hours added. Some days had no default hours and were left as they were."
        : "Default hours added to the days you picked."
    );
  };

  const saveDefaults = async () => {
    setSaving(true);
    try {
      const slots = weekOrder.flatMap((day) =>
        (defaultDraft[day] ?? []).map((hour) => ({ dayOfWeek: day, minutes: hour.minutes, seats: hour.seats }))
      );
      const response = await fetch("/api/tutor/availability", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ timeZone, slots }),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(json.error ?? "Could not save your default hours");
      setDefaults(slots);
      toast.success("Default hours saved. Use them when you pick days on the calendar.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save your default hours");
    } finally {
      setSaving(false);
    }
  };

  const single = picked.length === 1 ? picked[0] : null;
  const bookedOnSingle = new Set(
    single ? (byDate.get(single) ?? []).filter((hour) => hour.booked).map((hour) => hour.minutes) : []
  );
  const suggested = new Set(single ? defaultHoursForDate(single, defaults).map((hour) => hour.minutes) : []);
  const upcoming = [...byDate.entries()].filter(([date]) => date >= today).slice(0, 8);

  return (
    <>
      <TutorPageHeader
        title="Availability"
        description={`Pick days on the calendar, then the hours you will teach. Students can book only those hours. Times use ${timeZone}.`}
      />

      <section className="tutor-card mb-6 p-5 sm:p-6">
        <h2 className="text-base font-bold text-slate-900">Need a larger class?</h2>
        <p className="mt-1 text-sm text-slate-500">
          An admin sets your participant limit. It is {classSize} for meetings and booking hours.
          {requestPending ? ` ${requestPending}.` : " Ask if you need more."}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            type="number"
            min={classSize + 1}
            max={500}
            className="h-10 w-28 rounded-xl border border-slate-200 px-3 text-sm"
            value={requestLimit}
            onChange={(event) => setRequestLimit(event.target.value)}
          />
          <input
            className="h-10 min-w-48 flex-1 rounded-xl border border-slate-200 px-3 text-sm"
            placeholder="Why you need more seats"
            value={requestNote}
            onChange={(event) => setRequestNote(event.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            className="tutor-outline-btn rounded-xl"
            disabled={requesting}
            onClick={() => {
              setRequesting(true);
              fetch("/api/tutor/participant-limit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({ requestedLimit: Number(requestLimit), note: requestNote }),
              })
                .then(async (response) => {
                  const json = await response.json();
                  if (!response.ok) throw new Error(json.error ?? "Could not send the request");
                  setRequestPending(`Asked for ${requestLimit} participants`);
                  toast.success("Request sent to the admins");
                })
                .catch((error) => toast.error(error instanceof Error ? error.message : "Could not send the request"))
                .finally(() => setRequesting(false));
            }}
          >
            {requesting ? "Sending…" : "Request more"}
          </Button>
        </div>
      </section>

      {loading ? (
        <p className="text-sm text-slate-500">Loading your calendar…</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="tutor-card p-5 sm:p-6 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Previous month"
                disabled={month <= monthKey(today)}
                onClick={() => setMonth((current) => shiftMonth(current, -1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <h3 className="text-base font-bold text-slate-900">{month ? monthTitle(month) : ""}</h3>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Next month"
                disabled={month >= monthKey(lastDay)}
                onClick={() => setMonth((current) => shiftMonth(current, 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400">
              {weekLabels.map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {(month ? monthCells(month) : []).map((date, index) => {
                if (!date) return <span key={`blank-${index}`} />;
                const disabled = date < today || date > lastDay;
                const count = byDate.get(date)?.length ?? 0;
                const on = picked.includes(date);
                return (
                  <button
                    key={date}
                    type="button"
                    disabled={disabled}
                    onClick={() => pickDate(date)}
                    aria-pressed={on}
                    aria-label={`${dayTitle(date)}${count ? `, ${count} open hours` : ""}`}
                    className={cn(
                      "flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition",
                      disabled && "cursor-not-allowed text-slate-300",
                      !disabled && !on && "text-slate-700 hover:bg-sky-50",
                      on && "bg-[#0071E3] font-bold text-white",
                      date === today && !on && "ring-1 ring-[#0071E3]"
                    )}
                  >
                    {Number(date.slice(8))}
                    {count > 0 ? (
                      <span
                        className={cn(
                          "mt-0.5 rounded-full px-1 text-[9px] font-semibold leading-tight",
                          on ? "bg-white/25 text-white" : "bg-emerald-100 text-emerald-700"
                        )}
                      >
                        {count}h
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Tap one or more days. Green numbers show the hours already open.
            </p>

            {upcoming.length > 0 ? (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h4 className="text-sm font-bold text-slate-900">Coming up</h4>
                <ul className="mt-2 space-y-1 text-xs text-slate-600">
                  {upcoming.map(([date, list]) => (
                    <li key={date}>
                      <button type="button" className="text-left hover:underline" onClick={() => {
                        setMonth(monthKey(date));
                        setPicked([date]);
                        setDraft(list.map(({ minutes, seats }) => ({ minutes, seats })));
                      }}>
                        <span className="font-semibold text-slate-800">{dayTitle(date)}</span>: {list.length} hour
                        {list.length === 1 ? "" : "s"}
                        {list.some((hour) => hour.booked) ? " (some booked)" : ""}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          <div className="tutor-card p-5 sm:p-6 lg:col-span-3">
            {picked.length === 0 ? (
              <div className="py-10 text-center">
                <h3 className="text-base font-bold text-slate-900">Pick a day on the calendar</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Then choose the hours you will teach that day. You can pick several days and set them all at once.
                </p>
              </div>
            ) : (
              <>
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {single ? dayTitle(single) : `${picked.length} days picked`}
                    </h3>
                    <p className="text-sm text-slate-500">
                      {single
                        ? "Tap the hours you will teach. Dashed hours are your default hours for this weekday."
                        : `${picked.map((date) => dayTitle(date).split(",")[0]?.slice(0, 3) + " " + Number(date.slice(8))).join(", ")}. The hours you choose replace what is open on these days.`}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setPicked([]);
                      setDraft([]);
                    }}
                  >
                    Clear
                  </Button>
                </div>

                <div className="mb-4 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="tutor-outline-btn rounded-xl"
                    disabled={saving || defaults.length === 0}
                    onClick={fillWithDefaults}
                    title={defaults.length === 0 ? "Set default hours below first" : undefined}
                  >
                    Use my default hours
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="tutor-outline-btn rounded-xl"
                    disabled={saving}
                    onClick={() =>
                      void save([{ dates: picked, hours: [] }], picked.length === 1 ? "Day closed." : "Days closed.")
                    }
                  >
                    Close {picked.length === 1 ? "this day" : "these days"}
                  </Button>
                </div>

                <HourSeatsPicker
                  value={draft}
                  onChange={setDraft}
                  classSize={classSize}
                  booked={bookedOnSingle}
                  suggested={suggested}
                />

                {bookedOnSingle.size > 0 ? (
                  <p className="mt-3 text-xs text-slate-500">
                    Closing a booked hour stops new bookings. The class already booked still goes ahead.
                  </p>
                ) : null}

                <div className="mt-5 flex justify-end">
                  <Button
                    className="tutor-gradient-btn rounded-xl"
                    disabled={saving}
                    onClick={() =>
                      void save(
                        [{ dates: picked, hours: draft }],
                        draft.length === 0
                          ? "Saved. No hours are open on the days you picked."
                          : "Saved. Students can now book these hours."
                      )
                    }
                  >
                    {saving ? "Saving…" : picked.length === 1 ? "Save this day" : `Save ${picked.length} days`}
                  </Button>
                </div>
              </>
            )}
          </div>

          <div className="tutor-card p-5 sm:p-6 lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">Default hours</h3>
                <p className="text-sm text-slate-500">
                  Optional. Hours you usually teach on each weekday. They do not open anything on their own: use
                  &ldquo;Use my default hours&rdquo; on the days you pick.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="tutor-outline-btn rounded-xl"
                onClick={() => setShowDefaults((value) => !value)}
              >
                {showDefaults ? "Hide" : defaults.length > 0 ? "Edit default hours" : "Set default hours"}
              </Button>
            </div>
            {showDefaults ? (
              <div className="mt-4 grid gap-4 lg:grid-cols-4">
                <div className="space-y-1">
                  {weekOrder.map((day) => (
                    <Button
                      key={day}
                      variant={defaultDay === day ? "default" : "ghost"}
                      className={cn("w-full justify-start rounded-xl", defaultDay === day && "tutor-gradient-btn")}
                      onClick={() => setDefaultDay(day)}
                    >
                      {WEEKDAY_NAMES[day]}
                      <span className="ml-auto text-xs opacity-70">{(defaultDraft[day] ?? []).length} hours</span>
                    </Button>
                  ))}
                </div>
                <div className="lg:col-span-3">
                  <HourSeatsPicker
                    value={defaultDraft[defaultDay] ?? []}
                    onChange={(next) => setDefaultDraft((current) => ({ ...current, [defaultDay]: next }))}
                    classSize={classSize}
                  />
                  <div className="mt-4 flex justify-end">
                    <Button className="tutor-gradient-btn rounded-xl" disabled={saving} onClick={saveDefaults}>
                      {saving ? "Saving…" : "Save default hours"}
                    </Button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
}
