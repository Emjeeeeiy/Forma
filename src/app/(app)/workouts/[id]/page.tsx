import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft } from "lucide-react";

import { getExercises, getWorkoutSessionDetail } from "@/lib/workouts/queries";
import {
  durationSecondsBetween,
  formatDurationSeconds,
  parseLocalDate,
} from "@/lib/workouts/stats";
import type { WorkoutSessionSummary } from "@/lib/workouts/types";
import { formatNumber } from "@/lib/utils";
import { SessionDetailEditor } from "../_components/session-detail-editor";

export const metadata: Metadata = { title: "Workout" };

const STATUS_LABEL: Record<WorkoutSessionSummary["status"], string> = {
  planned: "Planned",
  in_progress: "In progress",
  completed: "Completed",
  skipped: "Skipped",
  cancelled: "Cancelled",
};

function formatTimestamp(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : format(date, "EEE, MMM d, yyyy · h:mm a");
}

export default async function WorkoutDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [session, library] = await Promise.all([getWorkoutSessionDetail(id), getExercises()]);
  if (!session) notFound();

  const scheduledLabel = session.scheduledDate
    ? (() => {
        const local = parseLocalDate(session.scheduledDate);
        return local ? format(local, "EEEE, MMM d, yyyy") : session.scheduledDate;
      })()
    : null;
  const startedLabel = formatTimestamp(session.startedAt);
  const completedLabel = formatTimestamp(session.completedAt);
  const duration = formatDurationSeconds(
    durationSecondsBetween(session.startedAt, session.completedAt),
  );

  const metaBits = [
    scheduledLabel ? `Scheduled ${scheduledLabel}` : null,
    startedLabel && !completedLabel ? `Started ${startedLabel}` : null,
    completedLabel ? `Completed ${completedLabel}` : null,
    completedLabel && duration !== "—" ? `Duration ${duration}` : null,
  ].filter((bit): bit is string => bit != null);

  return (
    <div className="space-y-6">
      <Link
        href="/workouts"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to workouts
      </Link>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {session.title?.trim() ? session.title : "Untitled workout"}
          </h1>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
              session.status === "completed"
                ? "bg-forma text-background"
                : session.status === "in_progress"
                  ? "bg-forma/15 text-forma-light"
                  : "bg-surface-2 text-muted"
            }`}
          >
            {STATUS_LABEL[session.status]}
          </span>
        </div>
        {metaBits.length > 0 ? <p className="text-sm text-muted">{metaBits.join(" · ")}</p> : null}
        <p className="text-sm text-muted">
          {session.exerciseCount} exercise{session.exerciseCount === 1 ? "" : "s"} ·{" "}
          {session.completedSetCount}/{session.setCount} sets completed ·{" "}
          {formatNumber(session.totalVolumeKg, 0)} kg total volume
        </p>
        {session.notes ? (
          <p className="max-w-2xl text-sm text-foreground">{session.notes}</p>
        ) : null}
      </div>

      <SessionDetailEditor session={session} library={library} />
    </div>
  );
}
