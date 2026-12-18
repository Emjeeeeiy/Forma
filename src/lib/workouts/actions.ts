"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import {
  addSessionExerciseSchema,
  addSetSchema,
  completeSessionSchema,
  createExerciseSchema,
  createSessionSchema,
  exerciseIdSchema,
  sessionExerciseIdSchema,
  sessionIdSchema,
  setIdSchema,
  updateSetSchema,
  type AddSessionExerciseValues,
  type AddSetValues,
  type CompleteSessionValues,
  type CreateExerciseValues,
  type CreateSessionValues,
  type UpdateSetValues,
} from "@/lib/validations/workouts";

/**
 * Workout mutations (Phase 2). Every action:
 * 1. verifies the caller with `auth.getClaims()` (never trusts the UI),
 * 2. re-validates input with the shared Zod schemas,
 * 3. writes through RLS-scoped queries (ownership enforced in Postgres),
 * 4. revalidates the affected routes.
 * Actions return `{ ok }` results instead of throwing so client forms can
 * show toasts; unexpected failures surface as a generic error message.
 */

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });
const fail = (error: string): ActionResult<never> => ({ ok: false, error });

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Guarantee the caller's `profiles` row exists (id = auth user id).
 *
 * The `on_auth_user_created` trigger creates profiles for new sign-ups, but
 * accounts registered *before* that migration was applied have no profile
 * row — and every user-owned insert (`exercises`, `workout_sessions`, …)
 * carries `user_id -> profiles(id)`, so those inserts fail FK checks.
 * Upserting with `ignoreDuplicates` self-heals such accounts on their next
 * mutation. RLS (`profiles_insert_own`) permits inserting only your own row.
 */
async function ensureProfile(supabase: ServerClient, userId: string): Promise<void> {
  await supabase
    .from("profiles")
    .upsert({ id: userId }, { onConflict: "id", ignoreDuplicates: true });
}

async function requireUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (typeof userId !== "string") return null;
  await ensureProfile(supabase, userId);
  return userId;
}

function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the form and try again.";
}

function nullableText(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function friendlyDbError(message: string, duplicateHint: string, inUseHint: string): string {
  if (message.includes("duplicate key") || message.includes("unique")) return duplicateHint;
  if (message.includes("foreign key")) return inUseHint;
  return message;
}

export async function createExercise(
  input: CreateExerciseValues,
): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId();
  if (!userId) return fail("You must be signed in to add an exercise.");

  const parsed = createExerciseSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exercises")
    .insert({
      user_id: userId,
      name: parsed.data.name,
      equipment: nullableText(parsed.data.equipment),
      difficulty: parsed.data.difficulty ?? null,
      primary_muscle_group_id: parsed.data.primaryMuscleGroupId ?? null,
      description: nullableText(parsed.data.description),
      instructions: nullableText(parsed.data.instructions),
    })
    .select("id")
    .single();

  if (error) {
    return fail(
      friendlyDbError(
        error.message,
        "You already have an exercise with this name.",
        "That exercise could not be saved.",
      ),
    );
  }

  revalidatePath("/workouts");
  return ok({ id: data.id });
}

export async function deleteExercise(
  input: z.infer<typeof exerciseIdSchema>,
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return fail("You must be signed in to delete an exercise.");

  const parsed = exerciseIdSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase
    .from("exercises")
    .delete()
    .eq("id", parsed.data.exerciseId)
    .eq("user_id", userId);

  if (error) {
    return fail(
      friendlyDbError(
        error.message,
        "This exercise could not be deleted.",
        "This exercise is used in a workout or program, so it cannot be deleted.",
      ),
    );
  }

  revalidatePath("/workouts");
  return ok(undefined);
}

export async function createWorkout(
  input: CreateSessionValues,
): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId();
  if (!userId) return fail("You must be signed in to start a workout.");

  const parsed = createSessionSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_sessions")
    .insert({
      user_id: userId,
      title: nullableText(parsed.data.title),
      scheduled_date: parsed.data.scheduledDate ?? null,
      notes: nullableText(parsed.data.notes),
      status: "in_progress",
      started_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error) return fail(error.message);

  revalidatePath("/workouts");
  return ok({ id: data.id });
}

export async function deleteWorkout(input: z.infer<typeof sessionIdSchema>): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return fail("You must be signed in to delete a workout.");

  const parsed = sessionIdSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase
    .from("workout_sessions")
    .delete()
    .eq("id", parsed.data.sessionId)
    .eq("user_id", userId);

  if (error) return fail(error.message);

  revalidatePath("/workouts");
  return ok(undefined);
}

async function assertOwnSession(sessionId: string, userId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("workout_sessions")
    .select("id")
    .eq("id", sessionId)
    .eq("user_id", userId)
    .maybeSingle();
  return data != null;
}

export async function addSessionExercise(input: AddSessionExerciseValues): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return fail("You must be signed in to edit this workout.");

  const parsed = addSessionExerciseSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  if (!(await assertOwnSession(parsed.data.sessionId, userId))) {
    return fail("Workout not found.");
  }

  const supabase = await createClient();
  const { count, error: countError } = await supabase
    .from("workout_session_exercises")
    .select("id", { count: "exact", head: true })
    .eq("workout_session_id", parsed.data.sessionId);
  if (countError) return fail(countError.message);

  const { error } = await supabase.from("workout_session_exercises").insert({
    workout_session_id: parsed.data.sessionId,
    exercise_id: parsed.data.exerciseId,
    sort_order: count ?? 0,
  });
  if (error) return fail(error.message);

  revalidatePath(`/workouts/${parsed.data.sessionId}`);
  revalidatePath("/workouts");
  return ok(undefined);
}

export async function removeSessionExercise(
  input: z.infer<typeof sessionExerciseIdSchema>,
): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return fail("You must be signed in to edit this workout.");

  const parsed = sessionExerciseIdSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const supabase = await createClient();
  // Resolve the parent session first so we can revalidate its route.
  const { data: parent } = await supabase
    .from("workout_session_exercises")
    .select("workout_session_id")
    .eq("id", parsed.data.sessionExerciseId)
    .maybeSingle();
  if (!parent) return fail("Exercise not found in this workout.");

  const { error } = await supabase
    .from("workout_session_exercises")
    .delete()
    .eq("id", parsed.data.sessionExerciseId);
  if (error) return fail(error.message);

  revalidatePath(`/workouts/${parent.workout_session_id}`);
  revalidatePath("/workouts");
  return ok(undefined);
}

export async function addSet(input: AddSetValues): Promise<ActionResult<{ id: string }>> {
  const userId = await requireUserId();
  if (!userId) return fail("You must be signed in to edit this workout.");

  const parsed = addSetSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const supabase = await createClient();
  const { count, error: countError } = await supabase
    .from("workout_sets")
    .select("id", { count: "exact", head: true })
    .eq("workout_session_exercise_id", parsed.data.sessionExerciseId);
  if (countError) return fail(countError.message);

  const { data, error } = await supabase
    .from("workout_sets")
    .insert({
      workout_session_exercise_id: parsed.data.sessionExerciseId,
      set_number: (count ?? 0) + 1,
      reps: parsed.data.reps ?? null,
      weight_kg: parsed.data.weightKg ?? null,
      rest_seconds: parsed.data.restSeconds ?? null,
    })
    .select("id, workout_session_exercise_id")
    .single();
  if (error) return fail(error.message);

  await revalidateSessionExercise(data.workout_session_exercise_id);
  return ok({ id: data.id });
}

export async function updateSet(input: UpdateSetValues): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return fail("You must be signed in to edit this workout.");

  const parsed = updateSetSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_sets")
    .update({
      reps: parsed.data.reps ?? null,
      weight_kg: parsed.data.weightKg ?? null,
      rest_seconds: parsed.data.restSeconds ?? null,
      is_completed: parsed.data.isCompleted ?? false,
    })
    .eq("id", parsed.data.setId)
    .select("workout_session_exercise_id")
    .single();
  if (error) return fail(error.message);

  await revalidateSessionExercise(data.workout_session_exercise_id);
  return ok(undefined);
}

export async function deleteSet(input: z.infer<typeof setIdSchema>): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return fail("You must be signed in to edit this workout.");

  const parsed = setIdSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const supabase = await createClient();
  const { data: target, error: targetError } = await supabase
    .from("workout_sets")
    .select("workout_session_exercise_id")
    .eq("id", parsed.data.setId)
    .maybeSingle();
  if (targetError) return fail(targetError.message);
  if (!target) return fail("Set not found.");

  const { error } = await supabase.from("workout_sets").delete().eq("id", parsed.data.setId);
  if (error) return fail(error.message);

  // Renumber remaining sets sequentially (two passes to respect the
  // unique (session_exercise, set_number) constraint).
  const { data: remaining } = await supabase
    .from("workout_sets")
    .select("id")
    .eq("workout_session_exercise_id", target.workout_session_exercise_id)
    .order("set_number", { ascending: true });

  if (remaining && remaining.length > 0) {
    for (const [index, row] of remaining.entries()) {
      await supabase
        .from("workout_sets")
        .update({ set_number: 1000 + index + 1 })
        .eq("id", row.id);
    }
    for (const [index, row] of remaining.entries()) {
      await supabase
        .from("workout_sets")
        .update({ set_number: index + 1 })
        .eq("id", row.id);
    }
  }

  await revalidateSessionExercise(target.workout_session_exercise_id);
  return ok(undefined);
}

async function revalidateSessionExercise(sessionExerciseId: string): Promise<void> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("workout_session_exercises")
    .select("workout_session_id")
    .eq("id", sessionExerciseId)
    .maybeSingle();
  if (data) {
    revalidatePath(`/workouts/${data.workout_session_id}`);
    revalidatePath("/workouts");
  }
}

export async function completeWorkout(input: CompleteSessionValues): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return fail("You must be signed in to finish this workout.");

  const parsed = completeSessionSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const supabase = await createClient();
  const { data: session, error: fetchError } = await supabase
    .from("workout_sessions")
    .select("started_at, created_at")
    .eq("id", parsed.data.sessionId)
    .eq("user_id", userId)
    .maybeSingle();
  if (fetchError) return fail(fetchError.message);
  if (!session) return fail("Workout not found.");

  const nowIso = new Date().toISOString();
  const { error } = await supabase
    .from("workout_sessions")
    .update({
      status: "completed",
      completed_at: nowIso,
      started_at: session.started_at ?? session.created_at ?? nowIso,
      perceived_exertion: parsed.data.perceivedExertion ?? null,
    })
    .eq("id", parsed.data.sessionId)
    .eq("user_id", userId);
  if (error) return fail(error.message);

  revalidatePath(`/workouts/${parsed.data.sessionId}`);
  revalidatePath("/workouts");
  return ok(undefined);
}

export async function reopenWorkout(input: z.infer<typeof sessionIdSchema>): Promise<ActionResult> {
  const userId = await requireUserId();
  if (!userId) return fail("You must be signed in to edit this workout.");

  const parsed = sessionIdSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase
    .from("workout_sessions")
    .update({ status: "in_progress", completed_at: null, perceived_exertion: null })
    .eq("id", parsed.data.sessionId)
    .eq("user_id", userId);
  if (error) return fail(error.message);

  revalidatePath(`/workouts/${parsed.data.sessionId}`);
  revalidatePath("/workouts");
  return ok(undefined);
}
