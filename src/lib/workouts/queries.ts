import type { SupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";
import type { Database, Tables } from "@/lib/supabase/database.types";
import { computeSessionTotals } from "./stats";
import type {
  ExerciseSummary,
  MuscleGroupOption,
  SessionExerciseSummary,
  WorkoutSessionDetail,
  WorkoutSessionSummary,
  WorkoutSessionStatus,
} from "./types";

/**
 * Server-side workout queries (Phase 2). Import from Server Components only.
 * RLS scopes every row to the signed-in user; queries additionally rely on
 * that boundary instead of hand-filtering ownership where RLS already does.
 * Errors throw so the (app) error boundary surfaces them.
 */

type DbClient = SupabaseClient<Database>;
type ExerciseRow = Tables<"exercises">;
type SessionRow = Tables<"workout_sessions">;
type SessionExerciseRow = Tables<"workout_session_exercises">;
type WorkoutSetRow = Tables<"workout_sets">;

function assertNoError(error: { message: string } | null, context: string): void {
  if (error) throw new Error(`${context}: ${error.message}`);
}

export async function getMuscleGroups(): Promise<MuscleGroupOption[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("muscle_groups")
    .select("id, name, slug")
    .order("name", { ascending: true });
  assertNoError(error, "Could not load muscle groups");
  return data ?? [];
}

export async function getExercises(): Promise<ExerciseSummary[]> {
  const supabase: DbClient = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = typeof claimsData?.claims?.sub === "string" ? claimsData.claims.sub : null;

  const [exercisesResult, muscleGroupsResult, secondaryResult] = await Promise.all([
    supabase.from("exercises").select("*").order("name", { ascending: true }),
    supabase.from("muscle_groups").select("id, name"),
    supabase.from("exercise_secondary_muscles").select("exercise_id, muscle_group_id"),
  ]);
  assertNoError(exercisesResult.error, "Could not load exercises");
  assertNoError(muscleGroupsResult.error, "Could not load muscle groups");
  assertNoError(secondaryResult.error, "Could not load exercise muscles");

  const muscleNameById = new Map((muscleGroupsResult.data ?? []).map((m) => [m.id, m.name]));
  const secondaryByExercise = new Map<string, string[]>();
  for (const row of secondaryResult.data ?? []) {
    const name = muscleNameById.get(row.muscle_group_id);
    if (!name) continue;
    const list = secondaryByExercise.get(row.exercise_id) ?? [];
    list.push(name);
    secondaryByExercise.set(row.exercise_id, list);
  }

  return (exercisesResult.data ?? []).map((row: ExerciseRow) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    instructions: row.instructions,
    equipment: row.equipment,
    difficulty:
      row.difficulty === "beginner" ||
      row.difficulty === "intermediate" ||
      row.difficulty === "advanced"
        ? row.difficulty
        : null,
    isCustom: row.user_id != null && row.user_id === userId,
    primaryMuscleGroupId: row.primary_muscle_group_id,
    primaryMuscleGroupName: row.primary_muscle_group_id
      ? (muscleNameById.get(row.primary_muscle_group_id) ?? null)
      : null,
    secondaryMuscleGroupNames: secondaryByExercise.get(row.id) ?? [],
  }));
}

function summarizeSession(
  row: SessionRow,
  exercises: Pick<SessionExerciseSummary, "sets">[],
): WorkoutSessionSummary {
  const totals = computeSessionTotals(exercises);
  return {
    id: row.id,
    title: row.title,
    status: row.status as WorkoutSessionStatus,
    scheduledDate: row.scheduled_date,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    notes: row.notes,
    perceivedExertion: row.perceived_exertion,
    exerciseCount: totals.exerciseCount,
    setCount: totals.setCount,
    completedSetCount: totals.completedSetCount,
    totalVolumeKg: totals.totalVolumeKg,
  };
}

export async function getWorkoutSessions(limit = 50): Promise<WorkoutSessionSummary[]> {
  const supabase: DbClient = await createClient();
  const { data: sessions, error } = await supabase
    .from("workout_sessions")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  assertNoError(error, "Could not load workout history");
  if (!sessions || sessions.length === 0) return [];

  const sessionExercises = await getSessionExercisesForSessions(
    supabase,
    sessions.map((s) => s.id),
  );
  return sessions.map((row: SessionRow) => {
    const forSession = sessionExercises.get(row.id) ?? [];
    return summarizeSession(
      row,
      forSession.map((e) => ({ sets: e.sets })),
    );
  });
}

async function getSessionExercisesForSessions(
  supabase: DbClient,
  sessionIds: string[],
): Promise<Map<string, SessionExerciseSummary[]>> {
  const result = new Map<string, SessionExerciseSummary[]>();
  const { data: exerciseRows, error } = await supabase
    .from("workout_session_exercises")
    .select("*")
    .in("workout_session_id", sessionIds)
    .order("sort_order", { ascending: true });
  assertNoError(error, "Could not load workout sessions");

  const rows = exerciseRows ?? [];
  if (rows.length === 0) return result;

  const { data: setRows, error: setsError } = await supabase
    .from("workout_sets")
    .select("*")
    .in(
      "workout_session_exercise_id",
      rows.map((r) => r.id),
    )
    .order("set_number", { ascending: true });
  assertNoError(setsError, "Could not load workout sets");

  const setsByExercise = groupSets(setRows ?? []);
  const nameByExerciseId = await getExerciseNames(
    supabase,
    rows.map((r) => r.exercise_id),
  );

  for (const row of rows) {
    const list = result.get(row.workout_session_id) ?? [];
    list.push(toSessionExerciseSummary(row, nameByExerciseId, setsByExercise));
    result.set(row.workout_session_id, list);
  }
  return result;
}

function groupSets(rows: WorkoutSetRow[]): Map<string, SessionExerciseSummary["sets"]> {
  const map = new Map<string, SessionExerciseSummary["sets"]>();
  for (const row of rows) {
    const list = map.get(row.workout_session_exercise_id) ?? [];
    list.push({
      id: row.id,
      setNumber: row.set_number,
      reps: row.reps,
      weightKg: row.weight_kg != null ? Number(row.weight_kg) : null,
      restSeconds: row.rest_seconds,
      durationSeconds: row.duration_seconds,
      isCompleted: row.is_completed,
    });
    map.set(row.workout_session_exercise_id, list);
  }
  return map;
}

async function getExerciseNames(
  supabase: DbClient,
  exerciseIds: string[],
): Promise<Map<string, string>> {
  const uniqueIds = [...new Set(exerciseIds)];
  if (uniqueIds.length === 0) return new Map();
  const { data, error } = await supabase.from("exercises").select("id, name").in("id", uniqueIds);
  assertNoError(error, "Could not load exercises");
  return new Map((data ?? []).map((row) => [row.id, row.name]));
}

function toSessionExerciseSummary(
  row: SessionExerciseRow,
  nameByExerciseId: Map<string, string>,
  setsByExercise: Map<string, SessionExerciseSummary["sets"]>,
): SessionExerciseSummary {
  return {
    id: row.id,
    exerciseId: row.exercise_id,
    exerciseName: nameByExerciseId.get(row.exercise_id) ?? "Unknown exercise",
    sortOrder: row.sort_order,
    sets: setsByExercise.get(row.id) ?? [],
  };
}

export async function getWorkoutSessionDetail(
  sessionId: string,
): Promise<WorkoutSessionDetail | null> {
  const supabase: DbClient = await createClient();
  const { data: session, error } = await supabase
    .from("workout_sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle();
  assertNoError(error, "Could not load workout");
  if (!session) return null;

  const bySession = await getSessionExercisesForSessions(supabase, [session.id]);
  const exercises = bySession.get(session.id) ?? [];
  const summary = summarizeSession(
    session,
    exercises.map((e) => ({ sets: e.sets })),
  );
  return { ...summary, exercises };
}
