"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createExercise } from "@/lib/workouts/actions";
import type { MuscleGroupOption } from "@/lib/workouts/types";
import { createExerciseSchema, type CreateExerciseValues } from "@/lib/validations/workouts";

export function CreateExerciseForm({
  muscleGroups,
  onSuccess,
}: {
  muscleGroups: MuscleGroupOption[];
  onSuccess: () => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<CreateExerciseValues>({
    resolver: zodResolver(createExerciseSchema),
    mode: "onBlur",
    defaultValues: { difficulty: undefined, primaryMuscleGroupId: null },
  });

  async function onSubmit(values: CreateExerciseValues) {
    const result = await createExercise(values);
    if (!result.ok) {
      setError("root", { message: result.error });
      toast.error(result.error);
      return;
    }
    toast.success("Exercise added to your library");
    reset({
      name: "",
      equipment: "",
      difficulty: undefined,
      primaryMuscleGroupId: null,
      description: "",
      instructions: "",
    });
    onSuccess();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {errors.root ? (
        <p
          role="alert"
          className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          {errors.root.message}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Exercise name"
          placeholder="e.g. Cable Fly"
          error={errors.name?.message}
          {...register("name")}
        />
        <Input
          label="Equipment (optional)"
          placeholder="e.g. Dumbbell"
          error={errors.equipment?.message}
          {...register("equipment")}
        />
        <Select
          label="Difficulty (optional)"
          error={errors.difficulty?.message}
          defaultValue=""
          {...register("difficulty", {
            setValueAs: (value: string) => (value === "" ? undefined : value),
          })}
        >
          <option value="">Not set</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </Select>
        <Select
          label="Primary muscle group (optional)"
          error={errors.primaryMuscleGroupId?.message}
          defaultValue=""
          {...register("primaryMuscleGroupId", {
            setValueAs: (value: string) => (value === "" ? null : value),
          })}
        >
          <option value="">None</option>
          {muscleGroups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </Select>
      </div>
      <Textarea
        label="Description (optional)"
        rows={2}
        placeholder="What it targets, in one line"
        error={errors.description?.message}
        {...register("description")}
      />
      <Textarea
        label="Instructions (optional)"
        rows={3}
        placeholder="Form cues for future you"
        error={errors.instructions?.message}
        {...register("instructions")}
      />

      <div className="flex justify-end">
        <Button type="submit" loading={isSubmitting}>
          Add exercise
        </Button>
      </div>
    </form>
  );
}
