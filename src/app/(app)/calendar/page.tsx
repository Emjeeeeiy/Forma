import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";

export const metadata: Metadata = { title: "Calendar" };

export default function CalendarPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Calendar</h1>
        <p className="mt-1 text-muted">Your weekly and monthly gym schedule.</p>
      </div>
      <EmptyState
        icon={CalendarDays}
        title="Workout calendar is next (Phase 3)"
        description="This is where you'll assign muscle groups, routines and rest days to specific days — e.g. Monday Chest, Tuesday Arms, weekend Rest — in weekly and monthly views, with recurring schedules, rescheduling, and completed/missed tracking. The workout_schedules table is prepared in supabase/migrations."
      />
    </div>
  );
}
