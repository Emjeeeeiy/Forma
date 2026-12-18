import type { SupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";
import type { Database, Tables } from "@/lib/supabase/database.types";
import {
  expandSchedules,
  isDateOnlyString,
  startOfWeekSundayDateOnly,
  addDaysDateOnly,
  type ScheduleOccurrence,
} from "@/lib/schedules/expand";
import { matchOccurrences, todayInTimezone, type MatchedOccurrence } from "@/lib/dashboard/stats";
import { computeSessionTotals } from "@/lib/workouts/stats";
import type { MuscleGroupOption, WorkoutSessionStatus } from "@/lib/workouts/types";
import {
  attributionDate,
  durationMinutesBetween,
  minutesSinceMidnightInTimezone,
  timeToMinutes,
} from "./stats";

/**
 * Week-calendar queries (server-only). One week at a time (Mon–Sun):
 * schedule occurrences expanded from `workout_schedules`, merged with the
 * week's `workout_sessions` (by scheduled date or activity date), with
 * completion state resolved — a linked session wins, then any same-day
 * completed session, mirroring the dashboard matching rules.
 */

type DbClient = SupabaseClient<Database>;
type SessionRow = Tables<"workout_sessions">;

export interface CalendarOccurrenceItem extends ScheduleOccurrence {
  recurrenceType: string;
  displayLabel: string;
  isCompleted: boolean;
  /** Linked/matched session id, when one backs this occurrence. */
  sessionId: string | null;
  sessionStatus: WorkoutSessionStatus | null;
  /** Minutes since midnight (local), or null = all-day lane. */
  startMinutes: number | null;
  durationMinutes: number;
}

export interface CalendarSessionItem {
  id: string;
  title: string | null;
  status: WorkoutSessionStatus;
  /** Attribution date (scheduled date, else completion/start date). */
  date: string;
  scheduledDate: string | null;
  /** Minutes since midnight (local start), or null = all-day lane. */
  startMinutes: number | null;
  durationMinutes: number;
  exerciseCount: number;
  setCount: number;
  completedSetCount: number;
  totalVolumeKg: number;
}

export interface CalendarDay {
  date: string;
  occurrences: CalendarOccurrenceItem[];
  sessions: CalendarSessionItem[];
}

export interface WeekCalendarData {
  timezone: string;
  todayStr: string;
  weekStart: string;
  weekEnd: string;
  days: CalendarDay[];
  muscleGroups: MuscleGroupOption[];
}

function assertNoError(error: { message: string } | null, context: string): void {
  if (error) throw new Error(`${context}: ${error.message}`);
}

interface SessionTotals {
  exerciseCount: number;
  setCount: number;
  completedSetCount: number;
  totalVolumeKg: number;
}

async function fetchSessionTotals(
  supabase: DbClient,
  sessionIds: string[],
): Promise<Map<string, SessionTotals>> {
  const totals = new Map<string, SessionTotals>();
  if (sessionIds.length === 0) return totals;

  const { data: exerciseRows, error } = await supabase
    .from("workout_session_exercises")
    .select("id, workout_session_id")
    .in("workout_session_id", sessionIds);
  assertNoError(error, "Could not load workout exercises");
  const exerciseRowsList = exerciseRows ?? [];

  const setsByExercise = new Map<
    string,
    { reps: number | null; weightKg: number | null; isCompleted: boolean }[]
  >();
  if (exerciseRowsList.length > 0) {
    const { data: setRows, error: setsError } = await supabase
      .from("workout_sets")
      .select("workout_session_exercise_id, reps, weight_kg, is_completed")
      .in(
        "workout_session_exercise_id",
        exerciseRowsList.map((r) => r.id),
      );
    assertNoError(setsError, "Could not load workout sets");
    for (const row of setRows ?? []) {
      const list = setsByExercise.get(row.workout_session_exercise_id) ?? [];
      list.push({
        reps: row.reps,
        weightKg: row.weight_kg != null ? Number(row.weight_kg) : null,
        isCompleted: row.is_completed,
      });
      setsByExercise.set(row.workout_session_exercise_id, list);
    }
  }

  const setsBySession = new Map<
    string,
    { sets: { reps: number | null; weightKg: number | null; isCompleted: boolean }[] }[]
  >();
  const countBySession = new Map<string, number>();
  for (const row of exerciseRowsList) {
    countBySession.set(
      row.workout_session_id,
      (countBySession.get(row.workout_session_id) ?? 0) + 1,
    );
    const list = setsBySession.get(row.workout_session_id) ?? [];
    list.push({ sets: setsByExercise.get(row.id) ?? [] });
    setsBySession.set(row.workout_session_id, list);
  }

  for (const sessionId of sessionIds) {
    const computed = computeSessionTotals(setsBySession.get(sessionId) ?? []);
    totals.set(sessionId, {
      exerciseCount: countBySession.get(sessionId) ?? 0,
      setCount: computed.setCount,
      completedSetCount: computed.completedSetCount,
      totalVolumeKg: computed.totalVolumeKg,
    });
  }
  return totals;
}

const STATUS_PRIORITY: Record<string, number> = {
  completed: 0,
  in_progress: 1,
  planned: 2,
  skipped: 3,
  cancelled: 4,
};

export async function getWeekCalendar(
  requestedWeekStart?: string | null,
): Promise<WeekCalendarData> {
  const supabase: DbClient = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  const { data: profile } = userId
    ? await supabase.from("profiles").select("timezone").eq("id", userId).maybeSingle()
    : { data: null };
  const timezone = profile?.timezone ?? "UTC";
  const todayStr = todayInTimezone(timezone);
  // Display weeks run Sunday–Saturday (the dashboard's Mon–Sun consistency
  // buckets are computed separately in lib/dashboard/stats).
  const weekStart =
    requestedWeekStart && isDateOnlyString(requestedWeekStart)
      ? startOfWeekSundayDateOnly(requestedWeekStart)
      : startOfWeekSundayDateOnly(todayStr);
  const weekEnd = addDaysDateOnly(weekStart, 6);

  const [
    schedulesResult,
    scheduledSessionsResult,
    createdSessionsResult,
    muscleGroupsResult,
    programDaysResult,
    programsResult,
  ] = await Promise.all([
    supabase
      .from("workout_schedules")
      .select(
        "id, recurrence_type, day_of_week, scheduled_date, effective_from, recurrence_end_date, title, is_rest_day, scheduled_time, muscle_group_id, program_day_id, workout_program_id",
      )
      .limit(500),
    supabase
      .from("workout_sessions")
      .select("*")
      .gte("scheduled_date", weekStart)
      .lte("scheduled_date", weekEnd)
      .limit(500),
    supabase
      .from("workout_sessions")
      .select("*")
      .gte("created_at", `${weekStart}T00:00:00Z`)
      .lt("created_at", `${addDaysDateOnly(weekEnd, 1)}T00:00:00Z`)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("muscle_groups").select("id, name, slug").order("name", { ascending: true }),
    supabase.from("program_days").select("id, title").limit(500),
    supabase.from("workout_programs").select("id, name").limit(200),
  ]);

  assertNoError(schedulesResult.error, "Could not load your schedule");
  assertNoError(scheduledSessionsResult.error, "Could not load this week's workouts");
  assertNoError(createdSessionsResult.error, "Could not load this week's workouts");
  assertNoError(muscleGroupsResult.error, "Could not load muscle groups");

  const sessionsById = new Map<string, SessionRow>();
  for (const row of [
    ...(scheduledSessionsResult.data ?? []),
    ...(createdSessionsResult.data ?? []),
  ]) {
    sessionsById.set(row.id, row);
  }
  const sessions = [...sessionsById.values()];
  const totalsBySession = await fetchSessionTotals(
    supabase,
    sessions.map((s) => s.id),
  );

  const muscleNameById = new Map((muscleGroupsResult.data ?? []).map((m) => [m.id, m.name]));
  const programDayTitleById = new Map((programDaysResult.data ?? []).map((d) => [d.id, d.title]));
  const programNameById = new Map((programsResult.data ?? []).map((p) => [p.id, p.name]));

  const rawOccurrences = expandSchedules(
    (schedulesResult.data ?? []).map((row) => ({
      id: row.id,
      recurrenceType: row.recurrence_type,
      dayOfWeek: row.day_of_week,
      scheduledDate: row.scheduled_date,
      effectiveFrom: row.effective_from,
      recurrenceEndDate: row.recurrence_end_date,
      title: row.title,
      isRestDay: row.is_rest_day,
      scheduledTime: row.scheduled_time,
      muscleGroupId: row.muscle_group_id,
      programDayId: row.program_day_id,
      workoutProgramId: row.workout_program_id,
    })),
    weekStart,
    weekEnd,
  );

  const labelFor = (occurrence: ScheduleOccurrence): string =>
    occurrence.title?.trim() ||
    (occurrence.programDayId ? programDayTitleById.get(occurrence.programDayId)?.trim() : null) ||
    (occurrence.isRestDay ? "Rest day" : null) ||
    (occurrence.muscleGroupId ? muscleNameById.get(occurrence.muscleGroupId) : null) ||
    (occurrence.workoutProgramId ? programNameById.get(occurrence.workoutProgramId) : null) ||
    "Workout";

  const recurrenceByScheduleId = new Map(
    (schedulesResult.data ?? []).map((row) => [row.id, row.recurrence_type]),
  );

  const usedSessionIds = new Set<string>();
  const items: CalendarOccurrenceItem[] = rawOccurrences.map((occurrence) => ({
    ...occurrence,
    recurrenceType: recurrenceByScheduleId.get(occurrence.scheduleId) ?? "once",
    displayLabel: labelFor(occurrence),
    isCompleted: false,
    sessionId: null,
    sessionStatus: null,
    startMinutes: timeToMinutes(occurrence.scheduledTime),
    durationMinutes: 60,
  }));

  // Pass 1: sessions explicitly linked to this schedule on this date.
  const sessionsByScheduleDate = new Map<string, SessionRow[]>();
  for (const session of sessions) {
    if (!session.workout_schedule_id || !session.scheduled_date) continue;
    const key = `${session.workout_schedule_id}@${session.scheduled_date}`;
    const list = sessionsByScheduleDate.get(key) ?? [];
    list.push(session);
    sessionsByScheduleDate.set(key, list);
  }
  for (const item of items) {
    if (item.isRestDay) continue;
    const candidates = (sessionsByScheduleDate.get(`${item.scheduleId}@${item.date}`) ?? [])
      .filter((s) => !usedSessionIds.has(s.id))
      .sort((a, b) => (STATUS_PRIORITY[a.status] ?? 99) - (STATUS_PRIORITY[b.status] ?? 99));
    const linked = candidates[0];
    if (!linked) continue;
    usedSessionIds.add(linked.id);
    item.sessionId = linked.id;
    item.sessionStatus = linked.status as WorkoutSessionStatus;
    item.isCompleted = linked.status === "completed";
  }

  // Pass 2: remaining occurrences may be satisfied by any same-day completed session.
  const unassigned = items.filter((i) => i.sessionId == null);
  const completedRefs = sessions
    .filter((s) => s.status === "completed" && !usedSessionIds.has(s.id))
    .map((s) => ({
      id: s.id,
      scheduleId: s.workout_schedule_id,
      date: attributionDate(
        {
          scheduledDate: s.scheduled_date,
          completedAt: s.completed_at,
          startedAt: s.started_at,
          createdAt: s.created_at,
        },
        timezone,
      ),
    }));
  const matched: MatchedOccurrence[] = matchOccurrences(unassigned, completedRefs);
  for (const match of matched) {
    if (!match.isCompleted || !match.matchedSessionId) continue;
    const target = items.find(
      (i) => i.scheduleId === match.scheduleId && i.date === match.date && i.sessionId == null,
    );
    if (!target) continue;
    target.isCompleted = true;
    target.sessionId = match.matchedSessionId;
    target.sessionStatus = "completed";
    usedSessionIds.add(match.matchedSessionId);
  }

  // Resolve timed placement + durations now that sessions are linked:
  // scheduled time wins, else the linked session's local start time.
  for (const item of items) {
    const linked = item.sessionId ? sessionsById.get(item.sessionId) : undefined;
    if (item.startMinutes == null && linked?.started_at) {
      item.startMinutes = minutesSinceMidnightInTimezone(linked.started_at, timezone);
    }
    if (linked) {
      item.durationMinutes = durationMinutesBetween(linked.started_at, linked.completed_at);
    }
  }

  const standaloneSessions: CalendarSessionItem[] = sessions
    .filter((s) => !usedSessionIds.has(s.id))
    .map((s) => {
      const totals = totalsBySession.get(s.id) ?? {
        exerciseCount: 0,
        setCount: 0,
        completedSetCount: 0,
        totalVolumeKg: 0,
      };
      return {
        id: s.id,
        title: s.title,
        status: s.status as WorkoutSessionStatus,
        date: attributionDate(
          {
            scheduledDate: s.scheduled_date,
            completedAt: s.completed_at,
            startedAt: s.started_at,
            createdAt: s.created_at,
          },
          timezone,
        ),
        scheduledDate: s.scheduled_date,
        startMinutes: s.started_at ? minutesSinceMidnightInTimezone(s.started_at, timezone) : null,
        durationMinutes: durationMinutesBetween(s.started_at, s.completed_at),
        exerciseCount: totals.exerciseCount,
        setCount: totals.setCount,
        completedSetCount: totals.completedSetCount,
        totalVolumeKg: totals.totalVolumeKg,
      };
    })
    .filter((s) => s.date >= weekStart && s.date <= weekEnd);

  const days: CalendarDay[] = Array.from({ length: 7 }, (_, index) => {
    const date = addDaysDateOnly(weekStart, index);
    return {
      date,
      occurrences: items.filter((i) => i.date === date),
      sessions: standaloneSessions.filter((s) => s.date === date),
    };
  });

  return {
    timezone,
    todayStr,
    weekStart,
    weekEnd,
    days,
    muscleGroups: muscleGroupsResult.data ?? [],
  };
}
