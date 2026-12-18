"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { requireCurrentUserId } from "@/lib/auth/server-user";
import {
  createPlanEntrySchema,
  createPlannedSessionSchema,
  deletePlanEntrySchema,
  moveOccurrenceSchema,
  moveSessionDateSchema,
  toggleOccurrenceSchema,
  type CreatePlanEntryValues,
  type CreatePlannedSessionValues,
  type MoveOccurrenceValues,
  type MoveSessionDateValues,
  type ToggleOccurrenceValues,
} from "@/lib/validations/workouts";
import { occurrenceTimestamp } from "./stats";

/**
 * Calendar mutations (merged Workouts page). Same contract as workout
 * actions: verify claims server-side, Zod-validate, write through RLS,
 * revalidate. Drag-and-drop and the completion checkbox call these.
 */

type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });
const fail = (error: string): ActionResult<never> => ({ ok: false, error });

function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the form and try again.";
}

function nullableText(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function revalidateCalendar(): void {
  revalidatePath("/workouts");
  revalidatePath("/dashboard");
}

export async function createPlanEntry(
  input: CreatePlanEntryValues,
): Promise<ActionResult<{ id: string }>> {
  const userId = await requireCurrentUserId();
  if (!userId) return fail("You must be signed in to plan a workout.");

  const parsed = createPlanEntrySchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const title = nullableText(parsed.data.title);
  const isRestDay = parsed.data.isRestDay ?? false;
  if (!isRestDay && !title && !parsed.data.muscleGroupId) {
    return fail("Give the planned workout a title or pick a muscle group.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_schedules")
    .insert({
      user_id: userId,
      recurrence_type: "once",
      scheduled_date: parsed.data.date,
      scheduled_time: parsed.data.scheduledTime ?? null,
      title,
      muscle_group_id: parsed.data.muscleGroupId ?? null,
      is_rest_day: isRestDay,
    })
    .select("id")
    .single();
  if (error) return fail(error.message);

  revalidateCalendar();
  return ok({ id: data.id });
}

export async function createPlannedSession(
  input: CreatePlannedSessionValues,
): Promise<ActionResult<{ id: string }>> {
  const userId = await requireCurrentUserId();
  if (!userId) return fail("You must be signed in to add a workout.");

  const parsed = createPlannedSessionSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_sessions")
    .insert({
      user_id: userId,
      title: nullableText(parsed.data.title),
      scheduled_date: parsed.data.date,
      status: "planned",
    })
    .select("id")
    .single();
  if (error) return fail(error.message);

  revalidateCalendar();
  return ok({ id: data.id });
}

export async function moveSessionToDate(input: MoveSessionDateValues): Promise<ActionResult> {
  const userId = await requireCurrentUserId();
  if (!userId) return fail("You must be signed in to move this workout.");

  const parsed = moveSessionDateSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase
    .from("workout_sessions")
    .update({ scheduled_date: parsed.data.toDate })
    .eq("id", parsed.data.sessionId)
    .eq("user_id", userId);
  if (error) return fail(error.message);

  revalidateCalendar();
  return ok(undefined);
}

export async function moveOccurrence(input: MoveOccurrenceValues): Promise<ActionResult> {
  const userId = await requireCurrentUserId();
  if (!userId) return fail("You must be signed in to move this workout.");

  const parsed = moveOccurrenceSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const supabase = await createClient();

  if (parsed.data.recurrenceType === "once") {
    const { error } = await supabase
      .from("workout_schedules")
      .update({
        scheduled_date: parsed.data.toDate,
        scheduled_time: parsed.data.scheduledTime ?? null,
      })
      .eq("id", parsed.data.scheduleId)
      .eq("user_id", userId)
      .eq("recurrence_type", "once");
    if (error) return fail(error.message);
    revalidateCalendar();
    return ok(undefined);
  }

  // Weekly template: moving a single occurrence must not rewrite the whole
  // recurring plan, so create a one-off entry on the target day instead.
  const { data: rule, error: fetchError } = await supabase
    .from("workout_schedules")
    .select("*")
    .eq("id", parsed.data.scheduleId)
    .eq("user_id", userId)
    .maybeSingle();
  if (fetchError) return fail(fetchError.message);
  if (!rule) return fail("Planned workout not found.");

  const { error } = await supabase.from("workout_schedules").insert({
    user_id: userId,
    recurrence_type: "once",
    scheduled_date: parsed.data.toDate,
    scheduled_time: parsed.data.scheduledTime ?? null,
    title: rule.title,
    muscle_group_id: rule.muscle_group_id,
    program_day_id: rule.program_day_id,
    workout_program_id: rule.workout_program_id,
    is_rest_day: rule.is_rest_day,
    notes: rule.notes,
  });
  if (error) return fail(error.message);

  revalidateCalendar();
  return ok(undefined);
}

export async function deletePlanEntry(
  input: z.infer<typeof deletePlanEntrySchema>,
): Promise<ActionResult> {
  const userId = await requireCurrentUserId();
  if (!userId) return fail("You must be signed in to remove this plan.");

  const parsed = deletePlanEntrySchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const supabase = await createClient();
  const { data: rule } = await supabase
    .from("workout_schedules")
    .select("recurrence_type")
    .eq("id", parsed.data.scheduleId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!rule) return fail("Planned workout not found.");
  if (rule.recurrence_type === "weekly") {
    return fail("That's a recurring weekly plan — it can't be removed for just one week yet.");
  }

  const { error } = await supabase
    .from("workout_schedules")
    .delete()
    .eq("id", parsed.data.scheduleId)
    .eq("user_id", userId);
  if (error) return fail(error.message);

  revalidateCalendar();
  return ok(undefined);
}

export async function setOccurrenceCompleted(input: ToggleOccurrenceValues): Promise<ActionResult> {
  const userId = await requireCurrentUserId();
  if (!userId) return fail("You must be signed in to update this workout.");

  const parsed = toggleOccurrenceSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const supabase = await createClient();
  const { scheduleId, date, completed } = parsed.data;

  if (!completed) {
    if (!parsed.data.sessionId) return fail("No logged workout to uncheck.");
    const { error } = await supabase
      .from("workout_sessions")
      .update({ status: "in_progress", completed_at: null })
      .eq("id", parsed.data.sessionId)
      .eq("user_id", userId);
    if (error) return fail(error.message);
    revalidateCalendar();
    return ok(undefined);
  }

  const timestamp = occurrenceTimestamp(date, parsed.data.scheduledTime ?? null);

  // Prefer the session the client already linked; otherwise find or create
  // the session backing this occurrence.
  let sessionId = parsed.data.sessionId ?? null;
  if (!sessionId) {
    const { data: existing } = await supabase
      .from("workout_sessions")
      .select("id, started_at")
      .eq("user_id", userId)
      .eq("workout_schedule_id", scheduleId)
      .eq("scheduled_date", date)
      .maybeSingle();
    if (existing) {
      sessionId = existing.id;
      const { error } = await supabase
        .from("workout_sessions")
        .update({
          status: "completed",
          started_at: existing.started_at ?? timestamp,
          completed_at: timestamp,
        })
        .eq("id", existing.id);
      if (error) return fail(error.message);
      revalidateCalendar();
      return ok(undefined);
    }
  }

  if (sessionId) {
    const { data: existing } = await supabase
      .from("workout_sessions")
      .select("started_at")
      .eq("id", sessionId)
      .eq("user_id", userId)
      .maybeSingle();
    const { error } = await supabase
      .from("workout_sessions")
      .update({
        status: "completed",
        started_at: existing?.started_at ?? timestamp,
        completed_at: timestamp,
        scheduled_date: date,
      })
      .eq("id", sessionId)
      .eq("user_id", userId);
    if (error) return fail(error.message);
    revalidateCalendar();
    return ok(undefined);
  }

  const { error } = await supabase.from("workout_sessions").insert({
    user_id: userId,
    workout_schedule_id: scheduleId,
    scheduled_date: date,
    title: nullableText(parsed.data.label),
    status: "completed",
    started_at: timestamp,
    completed_at: timestamp,
  });
  if (error) return fail(error.message);

  revalidateCalendar();
  return ok(undefined);
}
