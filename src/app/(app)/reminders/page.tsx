import type { Metadata } from "next";
import { Bell } from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";

export const metadata: Metadata = { title: "Reminders" };

export default function RemindersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Reminders</h1>
        <p className="mt-1 text-muted">Never miss a training day.</p>
      </div>
      <EmptyState
        icon={Bell}
        title="Reminders are next (Phase 5)"
        description="Upcoming-workout, rest-day and missed-workout reminders with custom times and on/off preferences will live here. The reminders table and per-user preferences (Settings) are prepared in supabase/migrations; delivery (in-app + browser notifications) comes with this phase."
      />
    </div>
  );
}
