"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { createPlanEntry, createPlannedSession } from "@/lib/calendar/actions";
import { parseLocalDate } from "@/lib/workouts/stats";
import type { MuscleGroupOption } from "@/lib/workouts/types";

type Mode = "plan" | "log";

export function AddEntryDialog({
  date,
  muscleGroups,
  onClose,
}: {
  date: string;
  muscleGroups: MuscleGroupOption[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("plan");
  const [title, setTitle] = useState("");
  const [muscleGroupId, setMuscleGroupId] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");
  const [isRestDay, setIsRestDay] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const local = parseLocalDate(date);
  const heading = local ? format(local, "EEEE, MMM d") : date;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const result =
      mode === "plan"
        ? await createPlanEntry({
            date,
            title: title.trim() ? title : undefined,
            muscleGroupId: muscleGroupId ? muscleGroupId : null,
            scheduledTime: scheduledTime ? scheduledTime : null,
            isRestDay,
          })
        : await createPlannedSession({
            date,
            title: title.trim() ? title : undefined,
          });

    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      toast.error(result.error);
      return;
    }
    toast.success(mode === "plan" ? "Planned workout added" : "Workout added to this day");
    onClose();
    router.refresh();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={`Add workout on ${heading}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Add workout</h2>
            <p className="text-sm text-muted">{heading}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="px-2"
            onClick={onClose}
            aria-label="Close"
          >
            <X className="size-5" aria-hidden />
          </Button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2" role="tablist" aria-label="Entry type">
          <Button
            type="button"
            variant={mode === "plan" ? "primary" : "secondary"}
            size="sm"
            role="tab"
            aria-selected={mode === "plan"}
            onClick={() => setMode("plan")}
          >
            Plan workout
          </Button>
          <Button
            type="button"
            variant={mode === "log" ? "primary" : "secondary"}
            size="sm"
            role="tab"
            aria-selected={mode === "log"}
            onClick={() => setMode("log")}
          >
            Log workout
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <p
              role="alert"
              className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
            >
              {error}
            </p>
          ) : null}

          <Input
            label={mode === "plan" ? "Title" : "Title (optional)"}
            placeholder={isRestDay ? "Rest day" : "e.g. Push day — chest & triceps"}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            hint={
              mode === "plan"
                ? "Or pick a muscle group below instead of a title."
                : "A planned session you can open to log sets."
            }
          />

          {mode === "plan" ? (
            <>
              <Select
                label="Muscle group (optional)"
                value={muscleGroupId}
                onChange={(event) => setMuscleGroupId(event.target.value)}
              >
                <option value="">None</option>
                {muscleGroups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </Select>
              <Input
                label="Time (optional)"
                type="time"
                value={scheduledTime}
                onChange={(event) => setScheduledTime(event.target.value)}
              />
              <label className="flex items-center gap-2.5 text-sm font-medium text-foreground">
                <input
                  type="checkbox"
                  className="size-5 accent-[#22c55e]"
                  checked={isRestDay}
                  onChange={(event) => setIsRestDay(event.target.checked)}
                />
                Rest day
              </label>
            </>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {mode === "plan" ? "Add plan" : "Add workout"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
