import { format } from "date-fns";

import {
  addDaysDateOnly,
  isoDayOfWeek,
  startOfWeekDateOnly,
  type ScheduleOccurrence,
} from "@/lib/schedules/expand";
import { parseLocalDate } from "@/lib/workouts/stats";

/**
 * Pure dashboard transforms (unit-tested, no I/O). All dates are
 * `YYYY-MM-DD` strings in the user's timezone, computed by the server
 * queries layer — these helpers never deal with instants or timezones.
 */

export interface VolumeWeekPoint {
  /** Monday of the week, `YYYY-MM-DD`. */
  weekStart: string;
  /** Short axis label, e.g. "Dec 8". */
  label: string;
  volumeKg: number;
  sessions: number;
}

export interface ConsistencyWeekPoint {
  weekStart: string;
  label: string;
  scheduled: number;
  completed: number;
}

export interface WeightPoint {
  date: string;
  label: string;
  weightKg: number;
}

/** A completed session reduced to what matching/bucketing needs. */
export interface CompletedSessionRef {
  id: string;
  /** Linked `workout_schedules` id, when the session came from the calendar. */
  scheduleId: string | null;
  /** Local `YYYY-MM-DD` the session completed on. */
  date: string;
}

export interface MatchedOccurrence extends ScheduleOccurrence {
  isCompleted: boolean;
  matchedSessionId: string | null;
}

function weekLabel(weekStart: string): string {
  const date = parseLocalDate(weekStart);
  return date ? format(date, "MMM d") : weekStart;
}

/** The `weekCount` Mondays ending with the week containing `todayStr`, oldest first. */
export function recentWeekStarts(todayStr: string, weekCount: number): string[] {
  const currentMonday = startOfWeekDateOnly(todayStr);
  const starts: string[] = [];
  for (let index = weekCount - 1; index >= 0; index -= 1) {
    starts.push(addDaysDateOnly(currentMonday, -7 * index));
  }
  return starts;
}

export function bucketVolumeByWeek(
  sessions: readonly { date: string; volumeKg: number }[],
  todayStr: string,
  weekCount = 12,
): VolumeWeekPoint[] {
  const starts = recentWeekStarts(todayStr, weekCount);
  const byWeek = new Map(starts.map((weekStart) => [weekStart, { volumeKg: 0, sessions: 0 }]));

  for (const session of sessions) {
    const bucket = byWeek.get(startOfWeekDateOnly(session.date));
    if (!bucket) continue;
    bucket.volumeKg += session.volumeKg;
    bucket.sessions += 1;
  }

  return starts.map((weekStart) => {
    const bucket = byWeek.get(weekStart) ?? { volumeKg: 0, sessions: 0 };
    return {
      weekStart,
      label: weekLabel(weekStart),
      volumeKg: Math.round(bucket.volumeKg),
      sessions: bucket.sessions,
    };
  });
}

/**
 * Match completed sessions to scheduled occurrences, one-to-one.
 * Preference order per occurrence (processed chronologically): a session
 * explicitly linked to the same schedule on the same date wins; otherwise
 * any unused completed session that day counts (ad-hoc workouts satisfy
 * the day's plan). Rest days never need completion.
 */
export function matchOccurrences(
  occurrences: readonly ScheduleOccurrence[],
  completedSessions: readonly CompletedSessionRef[],
): MatchedOccurrence[] {
  const poolByDate = new Map<string, CompletedSessionRef[]>();
  for (const session of completedSessions) {
    const list = poolByDate.get(session.date) ?? [];
    list.push(session);
    poolByDate.set(session.date, list);
  }

  return occurrences.map((occurrence) => {
    if (occurrence.isRestDay) {
      return { ...occurrence, isCompleted: false, matchedSessionId: null };
    }
    const pool = poolByDate.get(occurrence.date) ?? [];
    const linkedIndex = pool.findIndex((s) => s.scheduleId === occurrence.scheduleId);
    const matchIndex = linkedIndex >= 0 ? linkedIndex : pool.length > 0 ? 0 : -1;
    if (matchIndex < 0) {
      return { ...occurrence, isCompleted: false, matchedSessionId: null };
    }
    const [matched] = pool.splice(matchIndex, 1);
    return { ...occurrence, isCompleted: true, matchedSessionId: matched?.id ?? null };
  });
}

export function computeConsistency(
  matchedOccurrences: readonly MatchedOccurrence[],
  todayStr: string,
  weekCount = 8,
): ConsistencyWeekPoint[] {
  const starts = recentWeekStarts(todayStr, weekCount);
  const byWeek = new Map(starts.map((s) => [s, { scheduled: 0, completed: 0 }]));

  for (const occurrence of matchedOccurrences) {
    if (occurrence.isRestDay) continue;
    const bucket = byWeek.get(startOfWeekDateOnly(occurrence.date));
    if (!bucket) continue;
    bucket.scheduled += 1;
    if (occurrence.isCompleted) bucket.completed += 1;
  }

  return starts.map((weekStart) => {
    const bucket = byWeek.get(weekStart) ?? { scheduled: 0, completed: 0 };
    return { weekStart, label: weekLabel(weekStart), ...bucket };
  });
}

/**
 * Consecutive-week streak: weeks (latest first) with ≥1 completion.
 * The current, still-running week never breaks the streak — if it has no
 * completion yet it is skipped and the count starts from last week.
 */
export function computeWeekStreak(points: readonly ConsistencyWeekPoint[]): number {
  let streak = 0;
  for (let index = points.length - 1; index >= 0; index -= 1) {
    const point = points[index];
    if (!point) continue;
    if (point.completed > 0) {
      streak += 1;
    } else if (index === points.length - 1) {
      continue; // current week in progress — grace
    } else {
      break;
    }
  }
  return streak;
}

export function toWeightSeries(
  measurements: readonly { measuredAt: string; weightKg: number | null }[],
  limit = 30,
): WeightPoint[] {
  return measurements
    .filter((m) => m.weightKg != null)
    .sort((a, b) => (a.measuredAt < b.measuredAt ? -1 : 1))
    .slice(-limit)
    .map((m) => {
      const date = new Date(m.measuredAt);
      return {
        date: m.measuredAt,
        label: Number.isNaN(date.getTime()) ? "" : format(date, "MMM d"),
        weightKg: m.weightKg as number,
      };
    });
}

export interface WeightSummary {
  latestKg: number | null;
  /** Latest minus previous measurement, kg; null with fewer than 2 points. */
  deltaKg: number | null;
}

export function summarizeWeights(series: readonly WeightPoint[]): WeightSummary {
  const latest = series[series.length - 1];
  const previous = series[series.length - 2];
  if (!latest) return { latestKg: null, deltaKg: null };
  return {
    latestKg: latest.weightKg,
    deltaKg: previous ? Math.round((latest.weightKg - previous.weightKg) * 10) / 10 : null,
  };
}

/** Today's `YYYY-MM-DD` in an IANA timezone (falls back to UTC for bad zones). */
export function todayInTimezone(timezone: string, now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const year = parts.find((p) => p.type === "year")?.value ?? "";
    const month = parts.find((p) => p.type === "month")?.value ?? "";
    const day = parts.find((p) => p.type === "day")?.value ?? "";
    if (year && month && day) return `${year}-${month}-${day}`;
  } catch {
    // Unknown timezone — fall through to UTC.
  }
  return now.toISOString().slice(0, 10);
}

/** `YYYY-MM-DD` of an ISO timestamp as seen in `timezone` (UTC fallback). */
export function dateOnlyInTimezone(isoTimestamp: string, timezone: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return isoTimestamp.slice(0, 10);
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const year = parts.find((p) => p.type === "year")?.value ?? "";
    const month = parts.find((p) => p.type === "month")?.value ?? "";
    const day = parts.find((p) => p.type === "day")?.value ?? "";
    if (year && month && day) return `${year}-${month}-${day}`;
  } catch {
    // Unknown timezone — fall through to UTC.
  }
  return date.toISOString().slice(0, 10);
}

export { isoDayOfWeek, startOfWeekDateOnly };
