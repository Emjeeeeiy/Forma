/** Pure workout statistics helpers (unit-tested, no I/O). */

/** Minimal set shape needed for totals; any object with these fields works. */
export interface SetTotalsInput {
  reps: number | null;
  weightKg: number | null;
  isCompleted: boolean;
}

export interface SessionTotals {
  exerciseCount: number;
  setCount: number;
  completedSetCount: number;
  /** Sum of reps × weight_kg over sets that have both values. */
  totalVolumeKg: number;
}

export function computeSessionTotals(
  exercises: readonly { sets: readonly SetTotalsInput[] }[],
): SessionTotals {
  let setCount = 0;
  let completedSetCount = 0;
  let totalVolumeKg = 0;

  for (const exercise of exercises) {
    for (const set of exercise.sets) {
      setCount += 1;
      if (set.isCompleted) completedSetCount += 1;
      if (set.reps != null && set.weightKg != null) {
        totalVolumeKg += set.reps * set.weightKg;
      }
    }
  }

  return {
    exerciseCount: exercises.length,
    setCount,
    completedSetCount,
    totalVolumeKg: Math.round(totalVolumeKg * 100) / 100,
  };
}

/** Format a duration in seconds as e.g. "45s", "12m", or "1h 05m". */
export function formatDurationSeconds(totalSeconds: number | null | undefined): string {
  if (totalSeconds == null || !Number.isFinite(totalSeconds) || totalSeconds < 0) return "—";
  const seconds = Math.round(totalSeconds);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${String(remainingMinutes).padStart(2, "0")}m`;
}

/** Duration between two ISO timestamps, or null when either is missing/invalid. */
export function durationSecondsBetween(
  startIso: string | null | undefined,
  endIso: string | null | undefined,
): number | null {
  if (!startIso || !endIso) return null;
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return Math.round((end - start) / 1000);
}

/** Parse a date-only `YYYY-MM-DD` string as a local Date (no UTC shift). */
export function parseLocalDate(dateOnly: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOnly);
  if (!match) return null;
  const [, year, month, day] = match;
  return new Date(Number(year), Number(month) - 1, Number(day));
}

/** Parse a form string into a number, or null when empty/invalid. */
export function parseOptionalNumber(
  value: string,
  options: { integer?: boolean } = {},
): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return null;
  return options.integer ? Math.trunc(parsed) : parsed;
}
