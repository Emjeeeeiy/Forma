import type { Metadata } from "next";
import Link from "next/link";
import { format } from "date-fns";
import { Dumbbell, Play } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/feedback/empty-state";
import { getExercises, getMuscleGroups, getWorkoutSessions } from "@/lib/workouts/queries";
import { parseLocalDate } from "@/lib/workouts/stats";
import type { WorkoutSessionSummary } from "@/lib/workouts/types";
import { formatNumber } from "@/lib/utils";
import { ExerciseLibrary } from "./_components/exercise-library";

export const metadata: Metadata = { title: "Workouts" };

const STATUS_LABEL: Record<WorkoutSessionSummary["status"], string> = {
  planned: "Planned",
  in_progress: "In progress",
  completed: "Completed",
  skipped: "Skipped",
  cancelled: "Cancelled",
};

const STATUS_CLASS: Record<WorkoutSessionSummary["status"], string> = {
  planned: "bg-surface-2 text-muted",
  in_progress: "bg-forma/15 text-forma-light",
  completed: "bg-forma text-background",
  skipped: "bg-warning/15 text-warning",
  cancelled: "bg-danger/15 text-danger",
};

function sessionDateLabel(session: WorkoutSessionSummary): string {
  if (session.scheduledDate) {
    const local = parseLocalDate(session.scheduledDate);
    if (local) return format(local, "EEE, MMM d, yyyy");
  }
  const timestamp = session.startedAt ?? session.createdAt;
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? "Unknown date" : format(date, "EEE, MMM d, yyyy");
}

function sessionTitle(session: WorkoutSessionSummary): string {
  return session.title?.trim() ? session.title : `Workout — ${sessionDateLabel(session)}`;
}

export default async function WorkoutsPage() {
  const [exercises, muscleGroups, sessions] = await Promise.all([
    getExercises(),
    getMuscleGroups(),
    getWorkoutSessions(),
  ]);

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Workouts
          </h1>
          <p className="mt-1 text-muted">
            Exercise library and your logged sessions — sets, reps, weight in kg and rest.
          </p>
        </div>
        <Link
          href="/workouts/new"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-forma px-5 text-base font-semibold text-background transition-colors hover:bg-forma-dark hover:text-white"
        >
          <Play className="size-4" aria-hidden />
          Start workout
        </Link>
      </div>

      <section aria-label="Workout history" className="space-y-4">
        <h2 className="text-lg font-semibold text-foreground">History</h2>
        {sessions.length === 0 ? (
          <EmptyState
            icon={Dumbbell}
            title="No workouts logged yet"
            description="Start your first workout to begin tracking sets, reps and weights. Everything you log here is private to your account."
            action={
              <Link
                href="/workouts/new"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-forma px-5 text-base font-semibold text-background transition-colors hover:bg-forma-dark hover:text-white"
              >
                <Play className="size-4" aria-hidden />
                Start your first workout
              </Link>
            }
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {sessions.map((session) => (
              <li key={session.id}>
                <Link href={`/workouts/${session.id}`} className="group block h-full">
                  <Card className="h-full transition-colors group-hover:border-forma/60">
                    <CardHeader className="flex-row items-start justify-between gap-3">
                      <div>
                        <CardTitle className="group-hover:text-forma-light">
                          {sessionTitle(session)}
                        </CardTitle>
                        <CardDescription>{sessionDateLabel(session)}</CardDescription>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_CLASS[session.status]}`}
                      >
                        {STATUS_LABEL[session.status]}
                      </span>
                    </CardHeader>
                    <CardContent className="pt-3">
                      <p className="text-sm text-muted">
                        {session.exerciseCount} exercise{session.exerciseCount === 1 ? "" : "s"} ·{" "}
                        {session.completedSetCount}/{session.setCount} sets ·{" "}
                        {formatNumber(session.totalVolumeKg, 0)} kg volume
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ExerciseLibrary exercises={exercises} muscleGroups={muscleGroups} />
    </div>
  );
}
