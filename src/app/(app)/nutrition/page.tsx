import type { Metadata } from "next";
import { Apple } from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";

export const metadata: Metadata = { title: "Nutrition" };

export default function NutritionPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Nutrition</h1>
        <p className="mt-1 text-muted">Meal plans, food library and daily logging.</p>
      </div>
      <EmptyState
        icon={Apple}
        title="Meal planning is next"
        description="This section will hold your meal plans, planned meals, food items and daily meal logs. The database tables are already prepared in supabase/migrations — connect a Supabase project to start building this feature."
      />
    </div>
  );
}
