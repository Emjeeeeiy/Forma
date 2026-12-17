"use client";

import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createWorkout } from "@/lib/workouts/actions";
import { createSessionSchema, type CreateSessionValues } from "@/lib/validations/workouts";

function todayLocalDate(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function NewWorkoutForm() {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<CreateSessionValues>({
    resolver: zodResolver(createSessionSchema),
    mode: "onBlur",
    defaultValues: { scheduledDate: todayLocalDate() },
  });

  async function onSubmit(values: CreateSessionValues) {
    const result = await createWorkout({
      ...values,
      scheduledDate: values.scheduledDate ? values.scheduledDate : null,
    });
    if (!result.ok) {
      setError("root", { message: result.error });
      toast.error(result.error);
      return;
    }
    toast.success("Workout started — add your first exercise");
    router.push(`/workouts/${result.data.id}`);
    router.refresh();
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

      <Input
        label="Title (optional)"
        placeholder="e.g. Push day — chest, shoulders, triceps"
        hint="Leave blank and we'll name it after the date."
        error={errors.title?.message}
        {...register("title")}
      />
      <Input
        label="Scheduled date"
        type="date"
        error={errors.scheduledDate?.message}
        {...register("scheduledDate", {
          setValueAs: (value: string) => (value === "" ? null : value),
        })}
      />
      <Textarea
        label="Notes (optional)"
        rows={3}
        placeholder="Anything to remember about this session…"
        error={errors.notes?.message}
        {...register("notes")}
      />

      <Button type="submit" size="lg" loading={isSubmitting} className="w-full sm:w-auto">
        Start workout
      </Button>
    </form>
  );
}
