/**
 * Schedule occurrence expansion (shared by Dashboard now, Calendar in Phase 3).
 *
 * `workout_schedules` stores *rules*: weekly entries repeat on an ISO weekday
 * (1 = Mon … 7 = Sun), optionally bounded by `effective_from` /
 * `recurrence_end_date`; one-off entries carry a concrete `scheduled_date`.
 * This module expands those rules into concrete date-only occurrences
 * (`YYYY-MM-DD`) for a requested inclusive range. All arithmetic is done on
 * date-only strings via UTC midnights, so results never shift with the
 * viewer's timezone or DST transitions.
 */

/** Minimal schedule-rule shape needed for expansion. */
export interface ScheduleRule {
  id: string;
  recurrenceType: "weekly" | "once" | string;
  dayOfWeek: number | null;
  scheduledDate: string | null;
  effectiveFrom: string | null;
  recurrenceEndDate: string | null;
  title: string | null;
  isRestDay: boolean;
  scheduledTime: string | null;
  muscleGroupId: string | null;
  programDayId: string | null;
  workoutProgramId: string | null;
}

export interface ScheduleOccurrence {
  /** The originating `workout_schedules` row id. */
  scheduleId: string;
  /** Concrete date, `YYYY-MM-DD`. */
  date: string;
  /** ISO weekday of `date` (1 = Mon … 7 = Sun). */
  dayOfWeek: number;
  title: string | null;
  isRestDay: boolean;
  scheduledTime: string | null;
  muscleGroupId: string | null;
  programDayId: string | null;
  workoutProgramId: string | null;
}

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isDateOnlyString(value: string): boolean {
  return DATE_ONLY_PATTERN.test(value);
}

/** Parse `YYYY-MM-DD` as a UTC midnight; returns null for malformed input. */
function parseDateOnly(value: string): Date | null {
  const match = DATE_ONLY_PATTERN.exec(value);
  if (!match) return null;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  // Reject overflow dates the regex allows, e.g. 2026-02-31.
  if (
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() !== Number(month) - 1 ||
    date.getUTCDate() !== Number(day)
  ) {
    return null;
  }
  return date;
}

function formatDateOnly(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysDateOnly(dateOnly: string, days: number): string {
  const date = parseDateOnly(dateOnly);
  if (!date) return dateOnly;
  date.setUTCDate(date.getUTCDate() + days);
  return formatDateOnly(date);
}

/** ISO weekday (1 = Mon … 7 = Sun) for a `YYYY-MM-DD` date. Falls back to 1. */
export function isoDayOfWeek(dateOnly: string): number {
  const date = parseDateOnly(dateOnly);
  if (!date) return 1;
  const jsDay = date.getUTCDay(); // 0 = Sun … 6 = Sat
  return ((jsDay + 6) % 7) + 1;
}

/** Monday of the week containing `dateOnly` (weeks run Mon–Sun). */
export function startOfWeekDateOnly(dateOnly: string): string {
  return addDaysDateOnly(dateOnly, -(isoDayOfWeek(dateOnly) - 1));
}

/** Sunday of the week containing `dateOnly` (weeks run Sun–Sat, as displayed in the calendar). */
export function startOfWeekSundayDateOnly(dateOnly: string): string {
  return addDaysDateOnly(dateOnly, -(isoDayOfWeek(dateOnly) % 7));
}

/**
 * Expand schedule rules into occurrences within `[rangeStart, rangeEnd]`
 * (inclusive, `YYYY-MM-DD`), sorted by date then schedule id.
 */
export function expandSchedules(
  rules: readonly ScheduleRule[],
  rangeStart: string,
  rangeEnd: string,
): ScheduleOccurrence[] {
  if (!parseDateOnly(rangeStart) || !parseDateOnly(rangeEnd) || rangeStart > rangeEnd) {
    return [];
  }

  const occurrences: ScheduleOccurrence[] = [];

  for (const rule of rules) {
    if (rule.recurrenceType === "once") {
      const date = rule.scheduledDate;
      if (!date || !parseDateOnly(date)) continue;
      if (date < rangeStart || date > rangeEnd) continue;
      if (rule.effectiveFrom && date < rule.effectiveFrom) continue;
      if (rule.recurrenceEndDate && date > rule.recurrenceEndDate) continue;
      occurrences.push(toOccurrence(rule, date));
      continue;
    }

    if (rule.recurrenceType !== "weekly" || rule.dayOfWeek == null) continue;

    let cursor = rangeStart;
    // Iterate day-by-day: ranges here are weeks-to-months, so this stays cheap.
    while (cursor <= rangeEnd) {
      if (
        isoDayOfWeek(cursor) === rule.dayOfWeek &&
        (!rule.effectiveFrom || cursor >= rule.effectiveFrom) &&
        (!rule.recurrenceEndDate || cursor <= rule.recurrenceEndDate)
      ) {
        occurrences.push(toOccurrence(rule, cursor));
      }
      cursor = addDaysDateOnly(cursor, 1);
    }
  }

  occurrences.sort((a, b) =>
    a.date === b.date ? a.scheduleId.localeCompare(b.scheduleId) : a.date < b.date ? -1 : 1,
  );
  return occurrences;
}

function toOccurrence(rule: ScheduleRule, date: string): ScheduleOccurrence {
  return {
    scheduleId: rule.id,
    date,
    dayOfWeek: isoDayOfWeek(date),
    title: rule.title,
    isRestDay: rule.isRestDay,
    scheduledTime: rule.scheduledTime,
    muscleGroupId: rule.muscleGroupId,
    programDayId: rule.programDayId,
    workoutProgramId: rule.workoutProgramId,
  };
}
