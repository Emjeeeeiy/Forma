import { dateOnlyInTimezone } from "@/lib/dashboard/stats";

/** Pure calendar helpers (unit-tested, no I/O). Dates are `YYYY-MM-DD`. */

export interface AttributableSession {
  scheduledDate: string | null;
  completedAt: string | null;
  startedAt: string | null;
  createdAt: string;
}

/**
 * The calendar day a session belongs to: its planned `scheduled_date` when
 * set (this is what drag-and-drop moves), otherwise the local date it was
 * completed/started in the user's timezone.
 */
export function attributionDate(session: AttributableSession, timezone: string): string {
  if (session.scheduledDate) return session.scheduledDate;
  return dateOnlyInTimezone(
    session.completedAt ?? session.startedAt ?? session.createdAt,
    timezone,
  );
}

/**
 * ISO timestamp for an occurrence on `date` at `time` (`HH:MM`[/`:SS`]),
 * defaulting to noon UTC when no time is given (keeps the local date stable
 * across UTC−12…+12). Malformed times fall back to noon.
 */
export function occurrenceTimestamp(date: string, time: string | null | undefined): string {
  const match = time ? /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(time) : null;
  if (match) {
    const [, hours, minutes, seconds] = match;
    return `${date}T${hours}:${minutes}:${seconds ?? "00"}Z`;
  }
  return `${date}T12:00:00Z`;
}

/** Parse `HH:MM`[/`:SS`] to minutes since midnight; null when malformed. */
export function timeToMinutes(time: string | null | undefined): number | null {
  if (!time) return null;
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(time);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Minutes since midnight for an instant in `timezone` (UTC fallback). */
export function minutesSinceMidnightInTimezone(
  isoTimestamp: string,
  timezone: string,
): number | null {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(date);
    const hour = Number(parts.find((p) => p.type === "hour")?.value);
    const minute = Number(parts.find((p) => p.type === "minute")?.value);
    if (Number.isNaN(hour) || Number.isNaN(minute)) return null;
    return (hour % 24) * 60 + minute;
  } catch {
    return date.getUTCHours() * 60 + date.getUTCMinutes();
  }
}

/** Duration in minutes between two ISO timestamps, clamped to [5, 720]; else fallback. */
export function durationMinutesBetween(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
  fallback = 60,
): number {
  if (!startIso || !endIso) return fallback;
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return fallback;
  return Math.min(720, Math.max(5, Math.round((end - start) / 60000)));
}

export interface TimedEventInput {
  id: string;
  startMinutes: number;
  durationMinutes: number;
}

export interface TimedEventLayout {
  column: number;
  columns: number;
  leftPercent: number;
  widthPercent: number;
}

/**
 * Google-Calendar-style overlap layout for one day: overlapping events are
 * grouped into clusters and split into equal-width columns (greedy interval
 * partitioning), so every event in a cluster gets the same width.
 */
export function layoutTimedEvents(
  events: readonly TimedEventInput[],
): Map<string, TimedEventLayout> {
  const result = new Map<string, TimedEventLayout>();
  const sorted = [...events].sort(
    (a, b) => a.startMinutes - b.startMinutes || b.durationMinutes - a.durationMinutes,
  );

  let cluster: TimedEventInput[] = [];
  let clusterEnd = -Infinity;
  const columnEnds: number[] = [];

  function flushCluster() {
    const columns = Math.max(1, columnEnds.length);
    for (const event of cluster) {
      const column = result.get(event.id)?.column ?? 0;
      result.set(event.id, {
        column,
        columns,
        leftPercent: (column * 100) / columns,
        widthPercent: 100 / columns,
      });
    }
    cluster = [];
    clusterEnd = -Infinity;
    columnEnds.length = 0;
  }

  for (const event of sorted) {
    const start = event.startMinutes;
    const end = start + Math.max(1, event.durationMinutes);
    if (cluster.length > 0 && start >= clusterEnd) {
      flushCluster();
    }
    // First column whose previous event has ended by this start.
    let column = columnEnds.findIndex((lastEnd) => lastEnd <= start);
    if (column < 0) {
      columnEnds.push(end);
      column = columnEnds.length - 1;
    } else {
      columnEnds[column] = end;
    }
    cluster.push(event);
    result.set(event.id, { column, columns: 1, leftPercent: 0, widthPercent: 100 });
    clusterEnd = Math.max(clusterEnd, end);
  }
  flushCluster();
  return result;
}

/** Group items by their `date` field, preserving input order within a day. */
export function groupByDate<T extends { date: string }>(items: readonly T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const list = map.get(item.date) ?? [];
    list.push(item);
    map.set(item.date, list);
  }
  return map;
}
