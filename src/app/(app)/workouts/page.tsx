import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";

export const metadata: Metadata = { title: "Workouts" };

export default function WorkoutsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Workouts</h1>
        <p className="mt-1 text-muted">Weekly plans, exercise library and workout sessions.</p>
      </div>
      <EmptyState
        icon={CalendarDays}
        title="Workout planning is next"
        description="This section will hold your workout plans (muscle_groups, exercises, plans, days), scheduled sessions, and set-by-set logging. The database tables are already prepared in supabase/migrations — connect a Supabase project to start building this feature."
      />
    </div>
  );
}
