/**
 * Shared workout types (Phase 2). Plain serializable shapes consumed by both
 * Server Components (queries) and Client Components (forms/editors), so this
 * module must not import server-only code.
 */

export interface MuscleGroupOption {
  id: string;
  name: string;
  slug: string;
}

export interface ExerciseSummary {
  id: string;
  name: string;
  description: string | null;
  instructions: string | null;
  equipment: string | null;
  difficulty: "beginner" | "intermediate" | "advanced" | null;
  /** True for user-created exercises; false for the shared global library. */
  isCustom: boolean;
  primaryMuscleGroupId: string | null;
  primaryMuscleGroupName: string | null;
  secondaryMuscleGroupNames: string[];
}

export type WorkoutSessionStatus =
  "planned" | "in_progress" | "completed" | "skipped" | "cancelled";

export interface WorkoutSetSummary {
  id: string;
  setNumber: number;
  reps: number | null;
  weightKg: number | null;
  restSeconds: number | null;
  durationSeconds: number | null;
  isCompleted: boolean;
}

export interface SessionExerciseSummary {
  id: string;
  exerciseId: string;
  exerciseName: string;
  sortOrder: number;
  sets: WorkoutSetSummary[];
}

export interface WorkoutSessionSummary {
  id: string;
  title: string | null;
  status: WorkoutSessionStatus;
  scheduledDate: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  notes: string | null;
  perceivedExertion: number | null;
  exerciseCount: number;
  setCount: number;
  completedSetCount: number;
  /** Sum of reps × weight_kg over sets that have both. */
  totalVolumeKg: number;
}

export interface WorkoutSessionDetail extends WorkoutSessionSummary {
  exercises: SessionExerciseSummary[];
}
