import type { Metadata } from "next";
import { Dumbbell } from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";

export const metadata: Metadata = { title: "Workouts" };

export default function WorkoutsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Workouts</h1>
        <p className="mt-1 text-muted">Exercise library and session-by-session training log.</p>
      </div>
      <EmptyState
        icon={Dumbbell}
        title="Workout tracking is next (Phase 2)"
        description="This section will hold the exercise library and your logged sessions — exercises with sets, reps, weight in kg, rest times and duration, plus personal records and full history. The exercises, workout_sessions and workout_sets tables are prepared in supabase/migrations."
      />
    </div>
  );
}
