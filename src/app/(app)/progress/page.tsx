import type { Metadata } from "next";
import { ChartLine } from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";

export const metadata: Metadata = { title: "Progress" };

export default function ProgressPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Progress</h1>
        <p className="mt-1 text-muted">Weight, training volume and nutrition trends.</p>
      </div>
      <EmptyState
        icon={ChartLine}
        title="Progress charts are next"
        description="Once sessions, sets and meal logs exist, this page will chart your weight and measurements, training volume, and calorie/macro trends with Recharts. Recharts is already installed and ready for Client Components."
      />
    </div>
  );
}
