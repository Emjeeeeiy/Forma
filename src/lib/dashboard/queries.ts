import type { SupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";
import type { Database, Tables } from "@/lib/supabase/database.types";
import { expandSchedules, startOfWeekDateOnly, addDaysDateOnly } from "@/lib/schedules/expand";
import { computeSessionTotals } from "@/lib/workouts/stats";
import type { WorkoutSessionSummary } from "@/lib/workouts/types";
import {
  bucketVolumeByWeek,
  computeConsistency,
  computeWeekStreak,
  dateOnlyInTimezone,
  matchOccurrences,
  summarizeWeights,
  toWeightSeries,
  todayInTimezone,
  type ConsistencyWeekPoint,
  type MatchedOccurrence,
  type VolumeWeekPoint,
  type WeightPoint,
} from "./stats";

/**
 * Dashboard aggregation (server-only). One call gathers everything the
 * dashboard widgets need, read-only against the existing schema:
 * workouts (Phase 2, live), schedules/programs (Phase 3 UI pending —
 * widgets stay in empty state until then), measurements/goals (Phase 4),
 * reminders (Phase 5). All queries are RLS-scoped to the signed-in user.
 */

type DbClient = SupabaseClient<Database>;
type SessionRow = Tables<"workout_sessions">;

export interface DashboardOccurrence extends MatchedOccurrence {
  displayLabel: string;
}

export interface DashboardSession extends WorkoutSessionSummary {
  scheduleId: string | null;
  /** Local YYYY-MM-DD the session is attributed to (in the user's timezone). */
  dateStr: string;
}

export interface ActiveProgramSummary {
  id: string;
  name: string;
  goal: string | null;
  experienceLevel: string | null;
  status: string;
  startDate: string | null;
  endDate: string | null;
  durationWeeks: number | null;
  /** 1-based week number from start_date; null when no start date. */
  weekNumber: number | null;
  sessionsThisWeek: number;
  sessionsLinkedTotal: number;
}

export interface NextReminder {
  id: string;
  title: string;
  body: string | null;
  reminderType: string;
  atIso: string;
}

export interface DashboardData {
  timezone: string;
  todayStr: string;
  kpis: {
    completedThisWeek: number;
    scheduledThisWeek: number;
    volumeLast30Kg: number;
    completedAllTime: number;
    latestWeightKg: number | null;
    weightDeltaKg: number | null;
    weekStreak: number;
  };
  todayOccurrences: DashboardOccurrence[];
  upcomingOccurrences: DashboardOccurrence[];
  activeProgram: ActiveProgramSummary | null;
  volumeWeeks: VolumeWeekPoint[];
  consistencyWeeks: ConsistencyWeekPoint[];
  weightSeries: WeightPoint[];
  weightGoalKg: number | null;
  recentSessions: DashboardSession[];
  nextReminders: NextReminder[];
  hasAnySessions: boolean;
  hasSchedule: boolean;
}

function assertNoError(error: { message: string } | null, context: string): void {
  if (error) throw new Error(`${context}: ${error.message}`);
}

interface SessionFetchOptions {
  createdAfterIso?: string;
  limit: number;
}

async function fetchDashboardSessions(
  supabase: DbClient,
  timezone: string,
  options: SessionFetchOptions,
): Promise<DashboardSession[]> {
  let query = supabase
    .from("workout_sessions")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(options.limit);
  if (options.createdAfterIso) {
    query = query.gte("created_at", options.createdAfterIso);
  }
  const { data: sessions, error } = await query;
  assertNoError(error, "Could not load workouts for the dashboard");
  if (!sessions || sessions.length === 0) return [];

  const sessionIds = sessions.map((s) => s.id);
  const { data: exerciseRows, error: exercisesError } = await supabase
    .from("workout_session_exercises")
    .select("id, workout_session_id")
    .in("workout_session_id", sessionIds);
  assertNoError(exercisesError, "Could not load workout exercises");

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
  const exerciseCountBySession = new Map<string, number>();
  for (const row of exerciseRowsList) {
    exerciseCountBySession.set(
      row.workout_session_id,
      (exerciseCountBySession.get(row.workout_session_id) ?? 0) + 1,
    );
    const list = setsBySession.get(row.workout_session_id) ?? [];
    list.push({ sets: setsByExercise.get(row.id) ?? [] });
    setsBySession.set(row.workout_session_id, list);
  }

  return sessions.map((row: SessionRow) => {
    const totals = computeSessionTotals(setsBySession.get(row.id) ?? []);
    const attributedIso = row.completed_at ?? row.started_at ?? row.created_at;
    return {
      id: row.id,
      title: row.title,
      status: row.status as WorkoutSessionSummary["status"],
      scheduledDate: row.scheduled_date,
      startedAt: row.started_at,
      completedAt: row.completed_at,
      createdAt: row.created_at,
      notes: row.notes,
      perceivedExertion: row.perceived_exertion,
      exerciseCount: exerciseCountBySession.get(row.id) ?? 0,
      setCount: totals.setCount,
      completedSetCount: totals.completedSetCount,
      totalVolumeKg: totals.totalVolumeKg,
      scheduleId: row.workout_schedule_id,
      dateStr: dateOnlyInTimezone(attributedIso, timezone),
    };
  });
}

function daysBetweenDateOnly(from: string, to: string): number {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.round((end - start) / 86_400_000);
}

export async function getDashboardData(): Promise<DashboardData> {
  const supabase: DbClient = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  const { data: profile } = userId
    ? await supabase.from("profiles").select("timezone").eq("id", userId).maybeSingle()
    : { data: null };
  const timezone = profile?.timezone ?? "UTC";
  const todayStr = todayInTimezone(timezone);
  const weekStart = startOfWeekDateOnly(todayStr);
  const rangeStartIso = `${addDaysDateOnly(todayStr, -140)}T00:00:00Z`;
  const consistencyStart = addDaysDateOnly(weekStart, -7 * 7);
  const upcomingEnd = addDaysDateOnly(todayStr, 14);

  const [
    rangeSessionsResult,
    recentSessionsResult,
    completedCountResult,
    schedulesResult,
    activeProgramResult,
    programsLiteResult,
    programDaysResult,
    muscleGroupsResult,
    measurementsResult,
    goalResult,
    remindersResult,
  ] = await Promise.all([
    fetchDashboardSessions(supabase, timezone, { createdAfterIso: rangeStartIso, limit: 500 }),
    fetchDashboardSessions(supabase, timezone, { limit: 5 }),
    supabase
      .from("workout_sessions")
      .select("id", { count: "exact", head: true })
      .eq("status", "completed"),
    supabase
      .from("workout_schedules")
      .select(
        "id, recurrence_type, day_of_week, scheduled_date, effective_from, recurrence_end_date, title, is_rest_day, scheduled_time, muscle_group_id, program_day_id, workout_program_id",
      )
      .limit(500),
    supabase
      .from("workout_programs")
      .select("*")
      .eq("status", "active")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("workout_programs").select("id, name").limit(200),
    supabase.from("program_days").select("id, title").limit(500),
    supabase.from("muscle_groups").select("id, name"),
    supabase
      .from("body_measurements")
      .select("measured_at, weight_kg")
      .order("measured_at", { ascending: false })
      .limit(31),
    supabase
      .from("fitness_goals")
      .select("target_value, target_unit")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("reminders")
      .select("id, title, body, reminder_type, next_trigger_at, remind_at")
      .eq("is_enabled", true)
      .order("next_trigger_at", { ascending: true, nullsFirst: false })
      .limit(10),
  ]);

  const rangeSessions = rangeSessionsResult;
  const recentSessions = recentSessionsResult;
  assertNoError(completedCountResult.error, "Could not count workouts");
  assertNoError(schedulesResult.error, "Could not load your schedule");
  assertNoError(activeProgramResult.error, "Could not load your active program");
  assertNoError(measurementsResult.error, "Could not load measurements");
  assertNoError(remindersResult.error, "Could not load reminders");

  // --- Schedule occurrences + matching -----------------------------------
  const muscleNameById = new Map((muscleGroupsResult.data ?? []).map((m) => [m.id, m.name]));
  const programNameById = new Map((programsLiteResult.data ?? []).map((p) => [p.id, p.name]));
  const programDayTitleById = new Map((programDaysResult.data ?? []).map((d) => [d.id, d.title]));

  const occurrences = expandSchedules(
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
    consistencyStart,
    upcomingEnd,
  );

  const completedRefs = rangeSessions
    .filter((s) => s.status === "completed")
    .map((s) => ({ id: s.id, scheduleId: s.scheduleId, date: s.dateStr }));

  const matched = matchOccurrences(occurrences, completedRefs);

  const toDashboardOccurrence = (occurrence: MatchedOccurrence): DashboardOccurrence => {
    const programDayTitle = occurrence.programDayId
      ? programDayTitleById.get(occurrence.programDayId)
      : null;
    const muscleName = occurrence.muscleGroupId
      ? muscleNameById.get(occurrence.muscleGroupId)
      : null;
    const programName = occurrence.workoutProgramId
      ? programNameById.get(occurrence.workoutProgramId)
      : null;
    const displayLabel =
      occurrence.title?.trim() ||
      programDayTitle?.trim() ||
      (occurrence.isRestDay ? "Rest day" : null) ||
      muscleName ||
      programName ||
      "Workout";
    return { ...occurrence, displayLabel };
  };

  const todayOccurrences = matched.filter((o) => o.date === todayStr).map(toDashboardOccurrence);
  const upcomingOccurrences = matched
    .filter((o) => o.date > todayStr)
    .slice(0, 5)
    .map(toDashboardOccurrence);

  const consistencyWeeks = computeConsistency(matched, todayStr, 8);
  const scheduledThisWeek = matched.filter(
    (o) => !o.isRestDay && o.date >= weekStart && o.date <= todayStr,
  ).length;

  // --- KPIs ---------------------------------------------------------------
  const completedSessions = rangeSessions.filter((s) => s.status === "completed");
  const completedThisWeek = completedSessions.filter(
    (s) => s.dateStr >= weekStart && s.dateStr <= todayStr,
  ).length;
  const volumeLast30Kg = completedSessions
    .filter((s) => s.dateStr >= addDaysDateOnly(todayStr, -29))
    .reduce((sum, s) => sum + s.totalVolumeKg, 0);

  const weightSeries = toWeightSeries(
    (measurementsResult.data ?? []).map((row) => ({
      measuredAt: row.measured_at,
      weightKg: row.weight_kg != null ? Number(row.weight_kg) : null,
    })),
  );
  const weightSummary = summarizeWeights(weightSeries);
  const goal = goalResult.data;
  const weightGoalKg =
    goal?.target_value != null && (goal.target_unit == null || goal.target_unit === "kg")
      ? Number(goal.target_value)
      : null;

  const volumeWeeks = bucketVolumeByWeek(
    completedSessions.map((s) => ({ date: s.dateStr, volumeKg: s.totalVolumeKg })),
    todayStr,
    12,
  );

  // --- Active program ------------------------------------------------------
  let activeProgram: ActiveProgramSummary | null = null;
  const programRow = activeProgramResult.data;
  if (programRow) {
    const { count: linkedCount } = await supabase
      .from("workout_sessions")
      .select("id", { count: "exact", head: true })
      .eq("workout_program_id", programRow.id);
    const weekNumber = programRow.start_date
      ? Math.max(1, Math.floor(daysBetweenDateOnly(programRow.start_date, todayStr) / 7) + 1)
      : null;
    const { count: thisWeekCount } = await supabase
      .from("workout_sessions")
      .select("id", { count: "exact", head: true })
      .eq("workout_program_id", programRow.id)
      .gte("created_at", `${weekStart}T00:00:00Z`);
    activeProgram = {
      id: programRow.id,
      name: programRow.name,
      goal: programRow.goal,
      experienceLevel: programRow.experience_level,
      status: programRow.status,
      startDate: programRow.start_date,
      endDate: programRow.end_date,
      durationWeeks: programRow.duration_weeks,
      weekNumber,
      sessionsThisWeek: thisWeekCount ?? 0,
      sessionsLinkedTotal: linkedCount ?? 0,
    };
  }

  // --- Reminders ------------------------------------------------------------
  const nowIso = new Date().toISOString();
  const nextReminders: NextReminder[] = (remindersResult.data ?? [])
    .map((row) => ({
      id: row.id,
      title: row.title,
      body: row.body,
      reminderType: row.reminder_type,
      atIso: row.next_trigger_at ?? row.remind_at ?? "",
    }))
    .filter((r) => r.atIso !== "" && r.atIso >= nowIso)
    .sort((a, b) => (a.atIso < b.atIso ? -1 : a.atIso > b.atIso ? 1 : 0))
    .slice(0, 3);

  return {
    timezone,
    todayStr,
    kpis: {
      completedThisWeek,
      scheduledThisWeek,
      volumeLast30Kg: Math.round(volumeLast30Kg),
      completedAllTime: completedCountResult.count ?? 0,
      latestWeightKg: weightSummary.latestKg,
      weightDeltaKg: weightSummary.deltaKg,
      weekStreak: computeWeekStreak(consistencyWeeks),
    },
    todayOccurrences,
    upcomingOccurrences,
    activeProgram,
    volumeWeeks,
    consistencyWeeks,
    weightSeries,
    weightGoalKg,
    recentSessions,
    nextReminders,
    hasAnySessions: (completedCountResult.count ?? 0) > 0 || rangeSessions.length > 0,
    hasSchedule: (schedulesResult.data ?? []).length > 0,
  };
}
