import type { Metadata } from "next";
import { ChartLine } from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";

export const metadata: Metadata = { title: "Progress" };

export default function ProgressPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Progress</h1>
        <p className="mt-1 text-muted">Body weight, measurements, strength and consistency.</p>
      </div>
      <EmptyState
        icon={ChartLine}
        title="Progress charts are next (Phase 4)"
        description="Once sessions and measurements are logged, this page will chart body weight & measurements, strength progression per exercise, training volume, personal-record improvements, and weekly/monthly workout consistency — always from your actual recorded data. Recharts is already installed."
      />
    </div>
  );
}
