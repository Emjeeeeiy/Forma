import type { Metadata } from "next";
import { ListChecks } from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";

export const metadata: Metadata = { title: "Programs" };

export default function ProgramsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Programs</h1>
        <p className="mt-1 text-muted">Structured training programs, built by you.</p>
      </div>
      <EmptyState
        icon={ListChecks}
        title="Workout programs are next (Phase 3)"
        description="Create custom programs by goal and experience level — assign exercises to days with sets, reps and target weights, then activate, pause or complete the program. Push/Pull/Legs, Upper/Lower, Full Body and beginner templates will be starting points. The workout_programs tables are prepared in supabase/migrations."
      />
    </div>
  );
}
