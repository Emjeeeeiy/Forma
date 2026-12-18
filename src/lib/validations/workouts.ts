import { z } from "zod";

/**
 * Shared Zod schemas for workout features (Phase 2).
 * Used with zodResolver in client forms and re-validated inside every
 * Server Action — client validation is UX, server validation is the boundary.
 */

const optionalText = (max: number, message?: string) =>
  z.string().trim().max(max, message).optional();

const nullableCount = (label: string, max: number) =>
  z
    .number({ error: `${label} must be a number` })
    .int(`${label} must be a whole number`)
    .min(0, `${label} cannot be negative`)
    .max(max, `${label} looks too large`)
    .nullable()
    .optional();

export const createExerciseSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80, "Name is too long"),
  equipment: optionalText(80),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]).optional(),
  primaryMuscleGroupId: z.uuid("Pick a muscle group").nullable().optional(),
  description: optionalText(500),
  instructions: optionalText(2000),
});

export const createSessionSchema = z.object({
  title: optionalText(120),
  scheduledDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid date")
    .nullable()
    .optional(),
  notes: optionalText(1000),
});

export const addSessionExerciseSchema = z.object({
  sessionId: z.uuid(),
  exerciseId: z.uuid(),
});

export const addSetSchema = z.object({
  sessionExerciseId: z.uuid(),
  reps: nullableCount("Reps", 100000),
  weightKg: z
    .number({ error: "Weight must be a number" })
    .min(0, "Weight cannot be negative")
    .max(10000, "Weight looks too large")
    .nullable()
    .optional(),
  restSeconds: nullableCount("Rest", 86400),
});

export const updateSetSchema = addSetSchema.omit({ sessionExerciseId: true }).extend({
  setId: z.uuid(),
  isCompleted: z.boolean().optional(),
});

export const completeSessionSchema = z.object({
  sessionId: z.uuid(),
  perceivedExertion: z
    .number()
    .int()
    .min(1, "Rate the effort from 1 to 10")
    .max(10, "Rate the effort from 1 to 10")
    .nullable()
    .optional(),
});

const dateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid date");

const timeOfDaySchema = z
  .string()
  .regex(/^\d{2}:\d{2}(:\d{2})?$/, "Pick a valid time")
  .nullable()
  .optional();

export const createPlanEntrySchema = z.object({
  date: dateOnlySchema,
  title: optionalText(120),
  muscleGroupId: z.uuid().nullable().optional(),
  scheduledTime: timeOfDaySchema,
  isRestDay: z.boolean().optional(),
});

export const createPlannedSessionSchema = z.object({
  date: dateOnlySchema,
  title: optionalText(120),
});

export const moveOccurrenceSchema = z.object({
  scheduleId: z.uuid(),
  fromDate: dateOnlySchema,
  toDate: dateOnlySchema,
  recurrenceType: z.enum(["weekly", "once"]),
  /** Target start time; null = all-day. Always sent by the calendar UI. */
  scheduledTime: timeOfDaySchema,
});

export const moveSessionDateSchema = z.object({
  sessionId: z.uuid(),
  toDate: dateOnlySchema,
});

export const toggleOccurrenceSchema = z.object({
  scheduleId: z.uuid(),
  date: dateOnlySchema,
  scheduledTime: timeOfDaySchema,
  label: optionalText(120),
  completed: z.boolean(),
  sessionId: z.uuid().nullable().optional(),
});

export const deletePlanEntrySchema = z.object({ scheduleId: z.uuid() });

export const sessionIdSchema = z.object({ sessionId: z.uuid() });
export const sessionExerciseIdSchema = z.object({ sessionExerciseId: z.uuid() });
export const setIdSchema = z.object({ setId: z.uuid() });
export const exerciseIdSchema = z.object({ exerciseId: z.uuid() });

export type CreateExerciseValues = z.infer<typeof createExerciseSchema>;
export type CreateSessionValues = z.infer<typeof createSessionSchema>;
export type AddSessionExerciseValues = z.infer<typeof addSessionExerciseSchema>;
export type AddSetValues = z.infer<typeof addSetSchema>;
export type UpdateSetValues = z.infer<typeof updateSetSchema>;
export type CompleteSessionValues = z.infer<typeof completeSessionSchema>;
export type CreatePlanEntryValues = z.infer<typeof createPlanEntrySchema>;
export type CreatePlannedSessionValues = z.infer<typeof createPlannedSessionSchema>;
export type MoveOccurrenceValues = z.infer<typeof moveOccurrenceSchema>;
export type MoveSessionDateValues = z.infer<typeof moveSessionDateSchema>;
export type ToggleOccurrenceValues = z.infer<typeof toggleOccurrenceSchema>;
