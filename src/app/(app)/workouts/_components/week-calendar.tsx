"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Check, Moon, MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  deletePlanEntry,
  moveOccurrence,
  moveSessionToDate,
  setOccurrenceCompleted,
} from "@/lib/calendar/actions";
import type {
  CalendarDay,
  CalendarOccurrenceItem,
  CalendarSessionItem,
  WeekCalendarData,
} from "@/lib/calendar/queries";
import {
  completeWorkout,
  deleteWorkout,
  reopenWorkout,
  type ActionResult,
} from "@/lib/workouts/actions";
import { formatDurationSeconds, parseLocalDate } from "@/lib/workouts/stats";
import { formatNumber } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { AddEntryDialog } from "./add-entry-dialog";

/**
 * Week calendar, Kanban approach: one soft panel per day (Sunday first,
 * today's panel tinted green), workout cards stacked inside. Cards carry a
 * colored initial avatar, title + time subtitle, and meta chips; the ⋯ menu
 * holds move/delete so the card surface stays clean.
 */

interface DragPayload {
  kind: "occurrence" | "session";
  id: string;
  date: string;
  scheduledTime: string | null;
  recurrenceType?: string;
}

const STATUS_LABEL: Record<CalendarSessionItem["status"], string> = {
  planned: "Planned",
  in_progress: "In progress",
  completed: "Completed",
  skipped: "Skipped",
  cancelled: "Cancelled",
};

const AVATAR_CLASSES = [
  "bg-forma/20 text-forma-light",
  "bg-emerald-500/20 text-emerald-300",
  "bg-teal-500/20 text-teal-300",
  "bg-lime-500/20 text-lime-300",
  "bg-amber-500/20 text-amber-300",
  "bg-orange-500/20 text-orange-300",
];

function avatarClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_CLASSES[hash % AVATAR_CLASSES.length] ?? AVATAR_CLASSES[0];
}

function avatarLetter(label: string): string {
  return label.match(/[A-Za-z0-9]/)?.[0]?.toUpperCase() ?? "W";
}

function formatStartMinutes(startMinutes: number): string {
  const date = new Date();
  date.setHours(Math.floor(startMinutes / 60), startMinutes % 60, 0, 0);
  return format(date, "h:mm a");
}

function minutesToTimeString(startMinutes: number): string {
  const hours = String(Math.floor(startMinutes / 60)).padStart(2, "0");
  const minutes = String(startMinutes % 60).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function dayLabel(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  return date ? format(date, "EEE") : "";
}

function dayMonthLabel(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  return date ? format(date, "MMM d") : dateStr;
}

function fullDateLabel(dateStr: string): string {
  const date = parseLocalDate(dateStr);
  return date ? format(date, "EEE, MMM d") : dateStr;
}

function timeRangeLabel(startMinutes: number | null, durationMinutes: number): string | null {
  if (startMinutes == null) return null;
  return `${formatStartMinutes(startMinutes)} – ${formatStartMinutes(startMinutes + durationMinutes)}`;
}

/* ------------------------------------------------------------------ */
/* ⋯ menu (move to day / delete)                                       */
/* ------------------------------------------------------------------ */

function EventMenu({
  label,
  days,
  currentDate,
  disabled,
  onMove,
  onDelete,
}: {
  label: string;
  days: CalendarDay[];
  currentDate: string;
  disabled: boolean;
  onMove: (toDate: string) => void;
  onDelete?: () => void;
}) {
  function closeMenu(fromElement: Element) {
    fromElement.closest("details")?.removeAttribute("open");
  }

  return (
    <details className="group relative shrink-0">
      <summary
        className="flex size-7 cursor-pointer list-none items-center justify-center rounded-lg text-muted transition-colors hover:bg-background/50 hover:text-foreground [&::-webkit-details-marker]:hidden"
        aria-label={`Options for ${label}`}
        onClick={(event) => event.stopPropagation()}
      >
        <MoreHorizontal className="size-4" aria-hidden />
      </summary>
      <div className="invisible absolute top-8 right-0 z-40 w-44 space-y-2 rounded-xl border border-border bg-surface p-2 opacity-0 shadow-xl transition-opacity group-open:pointer-events-auto group-open:visible group-open:opacity-100">
        <select
          aria-label={`Move ${label} to another day`}
          className="h-9 w-full rounded-lg border border-border bg-surface-2 px-2 text-xs text-foreground disabled:opacity-50"
          value={currentDate}
          disabled={disabled}
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => {
            const toDate = event.target.value;
            closeMenu(event.currentTarget);
            if (toDate !== currentDate) onMove(toDate);
          }}
        >
          {days.map((day) => (
            <option key={day.date} value={day.date}>
              Move to {fullDateLabel(day.date)}
            </option>
          ))}
        </select>
        {onDelete ? (
          <button
            type="button"
            className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
            disabled={disabled}
            onClick={(event) => {
              closeMenu(event.currentTarget);
              onDelete();
            }}
          >
            <Trash2 className="size-3.5" aria-hidden />
            Delete
          </button>
        ) : null}
      </div>
    </details>
  );
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

function MetaChip({
  children,
  tone = "muted",
}: {
  children: ReactNode;
  tone?: "muted" | "accent" | "onGreen";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] leading-4 font-medium",
        tone === "muted" && "bg-background/60 text-muted",
        tone === "accent" && "bg-forma/15 text-forma-light",
        tone === "onGreen" && "bg-background/20 text-background",
      )}
    >
      {children}
    </span>
  );
}

interface CardHandlers {
  pendingKey: string | null;
  onDragStart: (payload: DragPayload) => void;
  onDragEnd: () => void;
  onToggleOccurrence: (occurrence: CalendarOccurrenceItem, completed: boolean) => void;
  onToggleSession: (session: CalendarSessionItem, completed: boolean) => void;
  onMoveOccurrence: (occurrence: CalendarOccurrenceItem, toDate: string) => void;
  onMoveSession: (session: CalendarSessionItem, toDate: string) => void;
  onDeleteOccurrence: (occurrence: CalendarOccurrenceItem) => void;
  onDeleteSession: (session: CalendarSessionItem) => void;
}

function OccurrenceCard({
  occurrence,
  days,
  handlers,
}: {
  occurrence: CalendarOccurrenceItem;
  days: CalendarDay[];
  handlers: CardHandlers;
}) {
  const key = `occurrence-${occurrence.scheduleId}-${occurrence.date}`;
  const isRest = occurrence.isRestDay;
  const toggleKey = `toggle-${key}`;
  const range = timeRangeLabel(occurrence.startMinutes, occurrence.durationMinutes);

  if (isRest) {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-border bg-background/40 px-3 py-2.5 text-muted">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-2">
          <Moon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 text-left">
          <p className="truncate text-sm font-semibold">{occurrence.displayLabel}</p>
          <p className="text-xs">Rest day{range ? ` · ${range}` : ""}</p>
        </div>
      </div>
    );
  }

  const statusText = occurrence.isCompleted
    ? "Completed"
    : occurrence.sessionStatus
      ? STATUS_LABEL[occurrence.sessionStatus]
      : "Planned";

  return (
    <div
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "move";
        handlers.onDragStart({
          kind: "occurrence",
          id: occurrence.scheduleId,
          date: occurrence.date,
          scheduledTime:
            occurrence.startMinutes != null ? minutesToTimeString(occurrence.startMinutes) : null,
          recurrenceType: occurrence.recurrenceType,
        });
      }}
      onDragEnd={handlers.onDragEnd}
      className={cn(
        "cursor-grab rounded-xl border p-3 shadow-sm transition-colors active:cursor-grabbing",
        occurrence.isCompleted
          ? "border-forma bg-forma text-background"
          : "border-border bg-surface-2 hover:border-forma/50",
      )}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
            occurrence.isCompleted
              ? "bg-background/25 text-background"
              : avatarClass(occurrence.displayLabel),
          )}
          aria-hidden
        >
          {occurrence.isCompleted ? (
            <Check className="size-4" />
          ) : (
            avatarLetter(occurrence.displayLabel)
          )}
        </span>
        <div className="min-w-0 flex-1 text-left">
          <div className="flex items-start justify-between gap-1">
            {occurrence.sessionId ? (
              <Link
                href={`/workouts/${occurrence.sessionId}`}
                className={cn(
                  "text-sm leading-snug font-semibold",
                  occurrence.isCompleted
                    ? "text-background"
                    : "text-foreground hover:text-forma-light",
                )}
              >
                {occurrence.displayLabel}
              </Link>
            ) : (
              <p className="text-sm leading-snug font-semibold text-foreground">
                {occurrence.displayLabel}
              </p>
            )}
            <EventMenu
              label={occurrence.displayLabel}
              days={days}
              currentDate={occurrence.date}
              disabled={handlers.pendingKey === toggleKey}
              onMove={(toDate) => handlers.onMoveOccurrence(occurrence, toDate)}
              onDelete={
                occurrence.recurrenceType === "once" && !occurrence.sessionId
                  ? () => handlers.onDeleteOccurrence(occurrence)
                  : undefined
              }
            />
          </div>

          <p
            className={cn(
              "mt-0.5 text-xs",
              occurrence.isCompleted ? "text-background/75" : "text-muted",
            )}
          >
            {range ?? "Any time"}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <MetaChip tone={occurrence.isCompleted ? "onGreen" : "muted"}>{statusText}</MetaChip>
            <MetaChip tone={occurrence.isCompleted ? "onGreen" : "accent"}>
              {formatDurationSeconds(occurrence.durationMinutes * 60)}
            </MetaChip>
            {occurrence.recurrenceType === "weekly" ? (
              <MetaChip tone={occurrence.isCompleted ? "onGreen" : "muted"}>Weekly</MetaChip>
            ) : null}
          </div>

          <label
            className={cn(
              "mt-2.5 flex cursor-pointer items-center gap-1.5 text-xs font-medium",
              occurrence.isCompleted ? "text-background" : "text-muted hover:text-foreground",
            )}
          >
            <input
              type="checkbox"
              className="size-4 accent-[#16a34a]"
              checked={occurrence.isCompleted}
              disabled={handlers.pendingKey === toggleKey}
              aria-label={`Mark ${occurrence.displayLabel} complete`}
              onChange={(event) => handlers.onToggleOccurrence(occurrence, event.target.checked)}
            />
            {occurrence.isCompleted ? "Completed" : "Mark complete"}
          </label>
        </div>
      </div>
    </div>
  );
}

function SessionCard({
  session,
  days,
  handlers,
}: {
  session: CalendarSessionItem;
  days: CalendarDay[];
  handlers: CardHandlers;
}) {
  const isCompleted = session.status === "completed";
  const title = session.title?.trim() ? session.title : "Workout";
  const toggleKey = `toggle-session-${session.id}`;
  const range = timeRangeLabel(session.startMinutes, session.durationMinutes);

  return (
    <div
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "move";
        handlers.onDragStart({
          kind: "session",
          id: session.id,
          date: session.date,
          scheduledTime: null,
        });
      }}
      onDragEnd={handlers.onDragEnd}
      className={cn(
        "cursor-grab rounded-xl border p-3 shadow-sm transition-colors active:cursor-grabbing",
        isCompleted
          ? "border-forma bg-forma text-background"
          : "border-border bg-surface-2 hover:border-forma/50",
      )}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={cn(
            "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
            isCompleted ? "bg-background/25 text-background" : avatarClass(title),
          )}
          aria-hidden
        >
          {isCompleted ? <Check className="size-4" /> : avatarLetter(title)}
        </span>
        <div className="min-w-0 flex-1 text-left">
          <div className="flex items-start justify-between gap-1">
            <Link
              href={`/workouts/${session.id}`}
              className={cn(
                "text-sm leading-snug font-semibold",
                isCompleted ? "text-background" : "text-foreground hover:text-forma-light",
              )}
            >
              {title}
            </Link>
            <EventMenu
              label={title}
              days={days}
              currentDate={session.date}
              disabled={handlers.pendingKey === toggleKey}
              onMove={(toDate) => handlers.onMoveSession(session, toDate)}
              onDelete={() => handlers.onDeleteSession(session)}
            />
          </div>

          <p className={cn("mt-0.5 text-xs", isCompleted ? "text-background/75" : "text-muted")}>
            {range ?? "Any time"}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <MetaChip tone={isCompleted ? "onGreen" : "muted"}>
              {STATUS_LABEL[session.status]}
            </MetaChip>
            <MetaChip tone={isCompleted ? "onGreen" : "accent"}>
              {session.completedSetCount}/{session.setCount} sets
            </MetaChip>
            {session.totalVolumeKg > 0 ? (
              <MetaChip tone={isCompleted ? "onGreen" : "muted"}>
                {formatNumber(session.totalVolumeKg, 0)} kg
              </MetaChip>
            ) : null}
          </div>

          <label
            className={cn(
              "mt-2.5 flex cursor-pointer items-center gap-1.5 text-xs font-medium",
              isCompleted ? "text-background" : "text-muted hover:text-foreground",
            )}
          >
            <input
              type="checkbox"
              className="size-4 accent-[#16a34a]"
              checked={isCompleted}
              disabled={handlers.pendingKey === toggleKey}
              aria-label={`Mark ${title} complete`}
              onChange={(event) => handlers.onToggleSession(session, event.target.checked)}
            />
            {isCompleted ? "Completed" : "Mark complete"}
          </label>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Week calendar: Kanban day panels                                    */
/* ------------------------------------------------------------------ */

type DayEntry =
  | { kind: "occurrence"; startMinutes: number | null; occurrence: CalendarOccurrenceItem }
  | { kind: "session"; startMinutes: number | null; session: CalendarSessionItem };

function dayEntries(day: CalendarDay): DayEntry[] {
  const entries: DayEntry[] = [
    ...day.occurrences.map((occurrence) => ({
      kind: "occurrence" as const,
      startMinutes: occurrence.startMinutes,
      occurrence,
    })),
    ...day.sessions.map((session) => ({
      kind: "session" as const,
      startMinutes: session.startMinutes,
      session,
    })),
  ];
  return entries.sort((a, b) => (a.startMinutes ?? -1) - (b.startMinutes ?? -1));
}

export function WeekCalendar({ data }: { data: WeekCalendarData }) {
  const router = useRouter();
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [addDate, setAddDate] = useState<string | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const dragPayloadRef = useRef<DragPayload | null>(null);

  async function run(
    key: string,
    action: () => Promise<ActionResult<unknown>>,
    successMessage?: string,
  ): Promise<void> {
    setPendingKey(key);
    try {
      const result = await action();
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (successMessage) toast.success(successMessage);
      router.refresh();
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setPendingKey(null);
    }
  }

  function movePayload(payload: DragPayload, toDate: string) {
    if (payload.date === toDate) return;
    const toLabel = fullDateLabel(toDate);
    if (payload.kind === "session") {
      void run(
        `move-session-${payload.id}`,
        () => moveSessionToDate({ sessionId: payload.id, toDate }),
        `Moved to ${toLabel}`,
      );
    } else {
      const isWeekly = payload.recurrenceType === "weekly";
      void run(
        `move-occurrence-${payload.id}-${payload.date}`,
        () =>
          moveOccurrence({
            scheduleId: payload.id,
            fromDate: payload.date,
            toDate,
            recurrenceType: isWeekly ? "weekly" : "once",
            scheduledTime: payload.scheduledTime,
          }),
        isWeekly
          ? `Added a one-off workout on ${toLabel} (weekly plan unchanged)`
          : `Moved to ${toLabel}`,
      );
    }
  }

  const handlers: CardHandlers = {
    pendingKey,
    onDragStart: (payload) => {
      dragPayloadRef.current = payload;
    },
    onDragEnd: () => {
      dragPayloadRef.current = null;
      setDragOverDate(null);
    },
    onToggleOccurrence: (occurrence, completed) => {
      void run(`toggle-occurrence-${occurrence.scheduleId}-${occurrence.date}`, () =>
        setOccurrenceCompleted({
          scheduleId: occurrence.scheduleId,
          date: occurrence.date,
          scheduledTime: occurrence.scheduledTime,
          label: occurrence.displayLabel,
          completed,
          sessionId: occurrence.sessionId,
        }),
      );
    },
    onToggleSession: (session, completed) => {
      void run(`toggle-session-${session.id}`, () =>
        completed
          ? completeWorkout({ sessionId: session.id })
          : reopenWorkout({ sessionId: session.id }),
      );
    },
    onMoveOccurrence: (occurrence, toDate) =>
      movePayload(
        {
          kind: "occurrence",
          id: occurrence.scheduleId,
          date: occurrence.date,
          scheduledTime:
            occurrence.startMinutes != null ? minutesToTimeString(occurrence.startMinutes) : null,
          recurrenceType: occurrence.recurrenceType,
        },
        toDate,
      ),
    onMoveSession: (session, toDate) =>
      movePayload(
        { kind: "session", id: session.id, date: session.date, scheduledTime: null },
        toDate,
      ),
    onDeleteOccurrence: (occurrence) => {
      if (!window.confirm(`Remove "${occurrence.displayLabel}" from this day?`)) return;
      void run(
        `delete-occurrence-${occurrence.scheduleId}-${occurrence.date}`,
        () => deletePlanEntry({ scheduleId: occurrence.scheduleId }),
        "Removed",
      );
    },
    onDeleteSession: (session) => {
      if (!window.confirm("Delete this workout and its sets? This cannot be undone.")) return;
      void run(
        `delete-session-${session.id}`,
        () => deleteWorkout({ sessionId: session.id }),
        "Workout deleted",
      );
    },
  };

  const plannedMinutes = data.days.reduce((sum, day) => {
    const occMinutes = day.occurrences
      .filter((o) => !o.isRestDay)
      .reduce((s, o) => s + o.durationMinutes, 0);
    const sessionMinutes = day.sessions.reduce((s, sItem) => s + sItem.durationMinutes, 0);
    return sum + occMinutes + sessionMinutes;
  }, 0);
  const workoutDays = data.days.filter(
    (day) => day.occurrences.some((o) => !o.isRestDay) || day.sessions.length > 0,
  ).length;

  return (
    <>
      <p className="text-sm">
        <span className="font-semibold text-foreground">
          {formatDurationSeconds(plannedMinutes * 60)} planned this week
        </span>
        <span className="text-forma-light">
          {" · "}
          {workoutDays} workout day{workoutDays === 1 ? "" : "s"}
        </span>
      </p>

      <div className="grid items-start gap-2.5 md:grid-cols-7">
        {data.days.map((day) => {
          const isToday = day.date === data.todayStr;
          const isDragOver = dragOverDate === day.date;
          const entries = dayEntries(day);
          const count = entries.length;
          return (
            <section
              key={day.date}
              aria-label={fullDateLabel(day.date)}
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                setDragOverDate(day.date);
              }}
              onDragLeave={() =>
                setDragOverDate((current) => (current === day.date ? null : current))
              }
              onDrop={(event) => {
                event.preventDefault();
                const payload = dragPayloadRef.current;
                setDragOverDate(null);
                dragPayloadRef.current = null;
                if (payload) movePayload(payload, day.date);
              }}
              className={cn(
                "min-h-40 rounded-2xl border p-2 transition-colors",
                isToday ? "border-forma/40 bg-forma/10" : "border-border/70 bg-surface",
                isDragOver && "bg-forma/15 ring-1 ring-forma/60 ring-inset",
              )}
            >
              {/* Column header: day · count · date */}
              <header className="flex items-baseline gap-1.5 px-1.5 pt-1 pb-2">
                <h3
                  className={cn(
                    "text-sm font-semibold",
                    isToday ? "text-forma-light" : "text-foreground",
                  )}
                >
                  {dayLabel(day.date)}
                </h3>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-px text-[10px] leading-4 font-medium",
                    isToday ? "bg-forma text-background" : "bg-surface-2 text-muted",
                  )}
                >
                  {count}
                </span>
                {isToday ? (
                  <span className="text-[11px] font-medium text-forma-light">Today</span>
                ) : null}
                <span className="ms-auto text-[11px] text-muted">{dayMonthLabel(day.date)}</span>
              </header>

              <div className="space-y-2">
                {entries.map((entry) =>
                  entry.kind === "occurrence" ? (
                    <OccurrenceCard
                      key={`occ-${entry.occurrence.scheduleId}-${entry.occurrence.date}`}
                      occurrence={entry.occurrence}
                      days={data.days}
                      handlers={handlers}
                    />
                  ) : (
                    <SessionCard
                      key={`session-${entry.session.id}`}
                      session={entry.session}
                      days={data.days}
                      handlers={handlers}
                    />
                  ),
                )}
                {entries.length === 0 ? (
                  <p className="px-1 py-3 text-center text-xs text-muted">No workouts</p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => setAddDate(day.date)}
                className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium text-muted transition-colors hover:bg-background/40 hover:text-forma-light"
                aria-label={`Add workout on ${fullDateLabel(day.date)}`}
              >
                <Plus className="size-3.5" aria-hidden />
                Add workout
              </button>
            </section>
          );
        })}
      </div>

      <p className="text-xs text-muted">
        Drag a workout onto another day to reschedule it, or use its ⋯ menu. Checking “Mark
        complete” finishes the workout.
      </p>

      {addDate ? (
        <AddEntryDialog
          date={addDate}
          muscleGroups={data.muscleGroups}
          onClose={() => setAddDate(null)}
        />
      ) : null}
    </>
  );
}
