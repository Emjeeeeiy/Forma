"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Plus, RotateCcw, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/feedback/empty-state";
import {
  addSessionExercise,
  addSet,
  completeWorkout,
  deleteSet,
  deleteWorkout,
  reopenWorkout,
  removeSessionExercise,
  updateSet,
  type ActionResult,
} from "@/lib/workouts/actions";
import { parseOptionalNumber } from "@/lib/workouts/stats";
import type {
  ExerciseSummary,
  SessionExerciseSummary,
  WorkoutSessionDetail,
  WorkoutSetSummary,
} from "@/lib/workouts/types";

type RunFn<T> = () => Promise<ActionResult<T>>;

function useActionRunner() {
  const router = useRouter();
  const [pendingKey, setPendingKey] = useState<string | null>(null);

  async function run<T>(key: string, action: RunFn<T>, successMessage?: string): Promise<boolean> {
    setPendingKey(key);
    try {
      const result = await action();
      if (!result.ok) {
        toast.error(result.error);
        return false;
      }
      if (successMessage) toast.success(successMessage);
      router.refresh();
      return true;
    } catch {
      toast.error("Something went wrong. Please try again.");
      return false;
    } finally {
      setPendingKey(null);
    }
  }

  return { pendingKey, run };
}

const numberInputClass =
  "h-10 w-full rounded-lg border border-border bg-surface-2 px-2 text-center text-sm text-foreground placeholder:text-muted focus:border-forma";

function SetRowEditor({
  set,
  disabled,
  onSave,
  onDelete,
}: {
  set: WorkoutSetSummary;
  disabled: boolean;
  onSave: (values: {
    reps: number | null;
    weightKg: number | null;
    restSeconds: number | null;
    isCompleted: boolean;
  }) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [reps, setReps] = useState(set.reps != null ? String(set.reps) : "");
  const [weightKg, setWeightKg] = useState(set.weightKg != null ? String(set.weightKg) : "");
  const [restSeconds, setRestSeconds] = useState(
    set.restSeconds != null ? String(set.restSeconds) : "",
  );
  const [isCompleted, setIsCompleted] = useState(set.isCompleted);
  const [saving, setSaving] = useState(false);

  const dirty =
    parseOptionalNumber(reps, { integer: true }) !== set.reps ||
    parseOptionalNumber(weightKg) !== set.weightKg ||
    parseOptionalNumber(restSeconds, { integer: true }) !== set.restSeconds ||
    isCompleted !== set.isCompleted;

  async function handleSave() {
    setSaving(true);
    await onSave({
      reps: parseOptionalNumber(reps, { integer: true }),
      weightKg: parseOptionalNumber(weightKg),
      restSeconds: parseOptionalNumber(restSeconds, { integer: true }),
      isCompleted,
    });
    setSaving(false);
  }

  return (
    <div className="grid grid-cols-[2rem_1fr_1fr_1fr_auto] items-center gap-2 sm:grid-cols-[2.5rem_1fr_1fr_1fr_2.5rem_auto_auto]">
      <span className="text-center text-sm font-medium text-muted">{set.setNumber}</span>
      <label className="sr-only" htmlFor={`reps-${set.id}`}>
        Reps for set {set.setNumber}
      </label>
      <input
        id={`reps-${set.id}`}
        className={numberInputClass}
        type="number"
        inputMode="numeric"
        min={0}
        placeholder="—"
        value={reps}
        disabled={disabled}
        onChange={(event) => setReps(event.target.value)}
      />
      <label className="sr-only" htmlFor={`weight-${set.id}`}>
        Weight in kg for set {set.setNumber}
      </label>
      <input
        id={`weight-${set.id}`}
        className={numberInputClass}
        type="number"
        inputMode="decimal"
        min={0}
        step="0.5"
        placeholder="—"
        value={weightKg}
        disabled={disabled}
        onChange={(event) => setWeightKg(event.target.value)}
      />
      <label className="sr-only" htmlFor={`rest-${set.id}`}>
        Rest seconds for set {set.setNumber}
      </label>
      <input
        id={`rest-${set.id}`}
        className={numberInputClass}
        type="number"
        inputMode="numeric"
        min={0}
        placeholder="—"
        value={restSeconds}
        disabled={disabled}
        onChange={(event) => setRestSeconds(event.target.value)}
      />
      <label
        className="hidden items-center justify-center sm:flex"
        title={`Mark set ${set.setNumber} complete`}
      >
        <span className="sr-only">Completed</span>
        <input
          type="checkbox"
          className="size-5 accent-[#22c55e]"
          checked={isCompleted}
          disabled={disabled}
          onChange={(event) => setIsCompleted(event.target.checked)}
        />
      </label>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="px-2.5"
          disabled={disabled || !dirty}
          loading={saving}
          onClick={handleSave}
          aria-label={`Save set ${set.setNumber}`}
        >
          <Check className="size-4" aria-hidden />
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="px-2.5 text-danger hover:bg-danger/10"
          disabled={disabled}
          onClick={onDelete}
          aria-label={`Delete set ${set.setNumber}`}
        >
          <Trash2 className="size-4" aria-hidden />
        </Button>
      </div>
    </div>
  );
}

function AddSetForm({
  sessionExerciseId,
  defaultReps,
  defaultWeightKg,
  defaultRestSeconds,
}: {
  sessionExerciseId: string;
  defaultReps: number | null;
  defaultWeightKg: number | null;
  defaultRestSeconds: number | null;
}) {
  const { pendingKey, run } = useActionRunner();
  const [reps, setReps] = useState(defaultReps != null ? String(defaultReps) : "");
  const [weightKg, setWeightKg] = useState(defaultWeightKg != null ? String(defaultWeightKg) : "");
  const [restSeconds, setRestSeconds] = useState(
    defaultRestSeconds != null ? String(defaultRestSeconds) : "",
  );

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    await run(
      `add-set-${sessionExerciseId}`,
      () =>
        addSet({
          sessionExerciseId,
          reps: parseOptionalNumber(reps, { integer: true }),
          weightKg: parseOptionalNumber(weightKg),
          restSeconds: parseOptionalNumber(restSeconds, { integer: true }),
        }),
      "Set added",
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-[2rem_1fr_1fr_1fr_auto] items-center gap-2 sm:grid-cols-[2.5rem_1fr_1fr_1fr_2.5rem_auto]"
    >
      <span className="text-center text-sm text-muted" aria-hidden>
        +
      </span>
      <input
        className={numberInputClass}
        type="number"
        inputMode="numeric"
        min={0}
        placeholder="Reps"
        aria-label="Reps for new set"
        value={reps}
        onChange={(event) => setReps(event.target.value)}
      />
      <input
        className={numberInputClass}
        type="number"
        inputMode="decimal"
        min={0}
        step="0.5"
        placeholder="Kg"
        aria-label="Weight in kg for new set"
        value={weightKg}
        onChange={(event) => setWeightKg(event.target.value)}
      />
      <input
        className={numberInputClass}
        type="number"
        inputMode="numeric"
        min={0}
        placeholder="Rest s"
        aria-label="Rest seconds for new set"
        value={restSeconds}
        onChange={(event) => setRestSeconds(event.target.value)}
      />
      <span className="hidden sm:block" aria-hidden />
      <Button
        type="submit"
        size="sm"
        variant="secondary"
        loading={pendingKey === `add-set-${sessionExerciseId}`}
      >
        <Plus className="size-4" aria-hidden />
        Add set
      </Button>
    </form>
  );
}

function SessionExerciseCard({
  sessionExercise,
  editable,
}: {
  sessionExercise: SessionExerciseSummary;
  editable: boolean;
}) {
  const { pendingKey, run } = useActionRunner();
  const lastSet = sessionExercise.sets[sessionExercise.sets.length - 1];

  function handleRemove() {
    if (!window.confirm(`Remove "${sessionExercise.exerciseName}" from this workout?`)) return;
    void run(
      `remove-exercise-${sessionExercise.id}`,
      () => removeSessionExercise({ sessionExerciseId: sessionExercise.id }),
      "Exercise removed",
    );
  }

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div>
          <CardTitle>{sessionExercise.exerciseName}</CardTitle>
          <CardDescription>
            {sessionExercise.sets.length} set{sessionExercise.sets.length === 1 ? "" : "s"}
          </CardDescription>
        </div>
        {editable ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="px-2 text-danger hover:bg-danger/10"
            loading={pendingKey === `remove-exercise-${sessionExercise.id}`}
            onClick={handleRemove}
            aria-label={`Remove ${sessionExercise.exerciseName}`}
          >
            <X className="size-4" aria-hidden />
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-2 pt-4">
        <div
          className="grid grid-cols-[2rem_1fr_1fr_1fr_auto] gap-2 text-xs font-medium tracking-wide text-muted uppercase sm:grid-cols-[2.5rem_1fr_1fr_1fr_2.5rem_auto_auto]"
          aria-hidden
        >
          <span className="text-center">Set</span>
          <span className="text-center">Reps</span>
          <span className="text-center">Kg</span>
          <span className="text-center">Rest</span>
          <span className="hidden text-center sm:block">Done</span>
          <span className="sm:col-span-2" />
        </div>

        {sessionExercise.sets.length === 0 ? (
          <p className="py-2 text-sm text-muted">No sets yet — add your first set below.</p>
        ) : (
          sessionExercise.sets.map((set) => (
            <SetRowEditor
              key={`${set.id}-${set.reps}-${set.weightKg}-${set.restSeconds}-${set.isCompleted}`}
              set={set}
              disabled={!editable}
              onSave={async (values) => {
                await run(`save-set-${set.id}`, () => updateSet({ setId: set.id, ...values }));
              }}
              onDelete={async () => {
                await run(
                  `delete-set-${set.id}`,
                  () => deleteSet({ setId: set.id }),
                  "Set deleted",
                );
              }}
            />
          ))
        )}

        {editable ? (
          <AddSetForm
            sessionExerciseId={sessionExercise.id}
            defaultReps={lastSet?.reps ?? null}
            defaultWeightKg={lastSet?.weightKg ?? null}
            defaultRestSeconds={lastSet?.restSeconds ?? null}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}

export function SessionDetailEditor({
  session,
  library,
}: {
  session: WorkoutSessionDetail;
  library: ExerciseSummary[];
}) {
  const router = useRouter();
  const { pendingKey, run } = useActionRunner();
  const [pickerQuery, setPickerQuery] = useState("");
  const [perceivedExertion, setPerceivedExertion] = useState("");
  const [deleting, setDeleting] = useState(false);

  const editable = session.status === "in_progress" || session.status === "planned";
  const isCompleted = session.status === "completed";

  const pickerResults = useMemo(() => {
    const needle = pickerQuery.trim().toLowerCase();
    const pool = needle
      ? library.filter(
          (exercise) =>
            exercise.name.toLowerCase().includes(needle) ||
            (exercise.primaryMuscleGroupName ?? "").toLowerCase().includes(needle),
        )
      : library;
    return pool.slice(0, 8);
  }, [library, pickerQuery]);

  async function handleComplete() {
    const exertion = parseOptionalNumber(perceivedExertion, { integer: true });
    await run(
      "complete",
      () =>
        completeWorkout({
          sessionId: session.id,
          perceivedExertion: exertion,
        }),
      "Workout completed — nice work",
    );
  }

  async function handleReopen() {
    await run("reopen", () => reopenWorkout({ sessionId: session.id }), "Workout reopened");
  }

  async function handleDelete() {
    if (!window.confirm("Delete this workout and all its sets? This cannot be undone.")) return;
    // Bypasses the shared runner: on success we navigate away from this
    // route instead of refreshing it.
    setDeleting(true);
    const result = await deleteWorkout({ sessionId: session.id });
    if (!result.ok) {
      setDeleting(false);
      toast.error(result.error);
      return;
    }
    toast.success("Workout deleted");
    router.push("/workouts");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Completion controls */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-4 pt-5">
          {isCompleted ? (
            <>
              <p className="flex items-center gap-2 text-sm font-medium text-forma-light">
                <Check className="size-5" aria-hidden />
                Completed
                {session.perceivedExertion != null
                  ? ` · effort ${session.perceivedExertion}/10`
                  : ""}
              </p>
              <div className="ms-auto">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={pendingKey === "reopen"}
                  onClick={handleReopen}
                >
                  <RotateCcw className="size-4" aria-hidden />
                  Reopen workout
                </Button>
              </div>
            </>
          ) : editable ? (
            <>
              <div className="w-44">
                <Select
                  label="Effort (1–10, optional)"
                  value={perceivedExertion}
                  onChange={(event) => setPerceivedExertion(event.target.value)}
                >
                  <option value="">Not rated</option>
                  {Array.from({ length: 10 }, (_, index) => (
                    <option key={index + 1} value={index + 1}>
                      {index + 1}
                    </option>
                  ))}
                </Select>
              </div>
              <Button type="button" loading={pendingKey === "complete"} onClick={handleComplete}>
                <Check className="size-4" aria-hidden />
                Complete workout
              </Button>
            </>
          ) : null}
        </CardContent>
      </Card>

      {/* Add exercise picker */}
      {editable ? (
        <Card>
          <CardHeader>
            <CardTitle>Add exercise</CardTitle>
            <CardDescription>
              Pick from your library. New exercises can be created on the Workouts page.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            <Input
              label="Search the library"
              placeholder="Search by name or muscle…"
              value={pickerQuery}
              onChange={(event) => setPickerQuery(event.target.value)}
            />
            {library.length === 0 ? (
              <p className="text-sm text-muted">
                Your library is empty. Add exercises from the{" "}
                <Link href="/workouts" className="font-medium text-forma-light hover:text-forma">
                  Workouts page
                </Link>{" "}
                first.
              </p>
            ) : pickerResults.length === 0 ? (
              <p className="text-sm text-muted">No exercises match “{pickerQuery}”.</p>
            ) : (
              <ul className="divide-y divide-border">
                {pickerResults.map((exercise) => (
                  <li key={exercise.id}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:text-forma-light disabled:opacity-50"
                      disabled={pendingKey === `add-exercise-${exercise.id}`}
                      onClick={() =>
                        void run(
                          `add-exercise-${exercise.id}`,
                          () =>
                            addSessionExercise({
                              sessionId: session.id,
                              exerciseId: exercise.id,
                            }),
                          `${exercise.name} added`,
                        )
                      }
                    >
                      <span>
                        <span className="block text-sm font-medium text-foreground">
                          {exercise.name}
                        </span>
                        <span className="block text-xs text-muted">
                          {exercise.primaryMuscleGroupName ?? "Muscle group not set"}
                          {exercise.equipment ? ` · ${exercise.equipment}` : ""}
                        </span>
                      </span>
                      <Plus className="size-4 shrink-0 text-forma" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Logged exercises */}
      {session.exercises.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No exercises logged yet"
          description={
            editable
              ? "Add your first exercise above, then log sets with reps, weight and rest."
              : "This workout has no logged exercises."
          }
        />
      ) : (
        <div className="space-y-4">
          {session.exercises.map((sessionExercise) => (
            <SessionExerciseCard
              key={sessionExercise.id}
              sessionExercise={sessionExercise}
              editable={editable}
            />
          ))}
        </div>
      )}

      {/* Danger zone */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-danger/40 bg-danger/5 px-5 py-4">
        <div>
          <p className="text-sm font-semibold text-foreground">Delete this workout</p>
          <p className="text-sm text-muted">Removes the session and all its sets permanently.</p>
        </div>
        <Button type="button" variant="danger" size="sm" loading={deleting} onClick={handleDelete}>
          <Trash2 className="size-4" aria-hidden />
          Delete workout
        </Button>
      </div>
    </div>
  );
}
