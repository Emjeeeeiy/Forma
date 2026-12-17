"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Dumbbell, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/feedback/empty-state";
import { deleteExercise } from "@/lib/workouts/actions";
import type { ExerciseSummary, MuscleGroupOption } from "@/lib/workouts/types";
import { cn } from "@/lib/utils";
import { CreateExerciseForm } from "./create-exercise-form";

type SourceFilter = "all" | "global" | "yours";

const DIFFICULTY_LABEL: Record<NonNullable<ExerciseSummary["difficulty"]>, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export function ExerciseLibrary({
  exercises,
  muscleGroups,
}: {
  exercises: ExerciseSummary[];
  muscleGroups: MuscleGroupOption[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [muscleFilter, setMuscleFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [showCreate, setShowCreate] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return exercises.filter((exercise) => {
      if (sourceFilter === "global" && exercise.isCustom) return false;
      if (sourceFilter === "yours" && !exercise.isCustom) return false;
      if (muscleFilter !== "all" && exercise.primaryMuscleGroupId !== muscleFilter) {
        const group = muscleGroups.find((g) => g.id === muscleFilter);
        if (!group || !exercise.secondaryMuscleGroupNames.includes(group.name)) return false;
      }
      if (!needle) return true;
      const haystack = [
        exercise.name,
        exercise.equipment ?? "",
        exercise.primaryMuscleGroupName ?? "",
        ...exercise.secondaryMuscleGroupNames,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [exercises, query, muscleFilter, sourceFilter, muscleGroups]);

  async function handleDelete(exercise: ExerciseSummary) {
    if (!window.confirm(`Delete "${exercise.name}" from your library? This cannot be undone.`)) {
      return;
    }
    setDeletingId(exercise.id);
    const result = await deleteExercise({ exerciseId: exercise.id });
    setDeletingId(null);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Exercise deleted");
    router.refresh();
  }

  return (
    <section aria-label="Exercise library" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Exercise library</h2>
          <p className="text-sm text-muted" aria-live="polite">
            {filtered.length} of {exercises.length} exercises
          </p>
        </div>
        <Button
          type="button"
          variant={showCreate ? "secondary" : "primary"}
          size="sm"
          onClick={() => setShowCreate((value) => !value)}
        >
          {showCreate ? (
            <X className="size-4" aria-hidden />
          ) : (
            <Plus className="size-4" aria-hidden />
          )}
          {showCreate ? "Cancel" : "Add your own"}
        </Button>
      </div>

      {showCreate ? (
        <Card>
          <CardHeader>
            <CardTitle>New exercise</CardTitle>
            <CardDescription>
              Saved to your library — global exercises stay read-only.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <CreateExerciseForm
              muscleGroups={muscleGroups}
              onSuccess={() => {
                setShowCreate(false);
                router.refresh();
              }}
            />
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-[1fr_12rem_10rem]">
        <Input
          label="Search exercises"
          placeholder="Search by name, equipment, muscle…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Select
          label="Muscle group"
          value={muscleFilter}
          onChange={(event) => setMuscleFilter(event.target.value)}
        >
          <option value="all">All muscles</option>
          {muscleGroups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </Select>
        <Select
          label="Source"
          value={sourceFilter}
          onChange={(event) => setSourceFilter(event.target.value as SourceFilter)}
        >
          <option value="all">All</option>
          <option value="global">Library</option>
          <option value="yours">Yours</option>
        </Select>
      </div>

      {exercises.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="No exercises yet"
          description="Your library is empty. Add your own exercises above — or, if the shared global library should be here, the one-time seed may not have been run yet (see README Setup)."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No exercises match your filters"
          description="Try a different search term, muscle group, or source filter."
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {filtered.map((exercise) => (
            <li key={exercise.id}>
              <Card className="h-full">
                <CardHeader className="flex-row items-start justify-between gap-3">
                  <div>
                    <CardTitle>{exercise.name}</CardTitle>
                    <CardDescription>
                      {exercise.primaryMuscleGroupName ?? "Muscle group not set"}
                      {exercise.equipment ? ` · ${exercise.equipment}` : ""}
                    </CardDescription>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs font-medium",
                        exercise.isCustom
                          ? "bg-forma/15 text-forma-light"
                          : "bg-surface-2 text-muted",
                      )}
                    >
                      {exercise.isCustom ? "Yours" : "Library"}
                    </span>
                    {exercise.difficulty ? (
                      <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs text-muted">
                        {DIFFICULTY_LABEL[exercise.difficulty]}
                      </span>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 pt-3">
                  {exercise.description ? (
                    <p className="line-clamp-2 text-sm text-muted">{exercise.description}</p>
                  ) : null}
                  {exercise.secondaryMuscleGroupNames.length > 0 ? (
                    <p className="text-xs text-muted">
                      Also works: {exercise.secondaryMuscleGroupNames.join(", ")}
                    </p>
                  ) : null}
                  {exercise.isCustom ? (
                    <div className="pt-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        loading={deletingId === exercise.id}
                        onClick={() => handleDelete(exercise)}
                        className="px-2 text-danger hover:bg-danger/10"
                      >
                        <Trash2 className="size-4" aria-hidden />
                        Delete
                      </Button>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
