import type { Metadata } from "next";
import { Settings } from "lucide-react";

import { redirect } from "next/navigation";

import { EmptyState } from "@/components/feedback/empty-state";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const email = typeof claims?.email === "string" ? claims.email : null;
  const userId = typeof claims?.sub === "string" ? claims.sub : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Settings</h1>
        <p className="mt-1 text-muted">
          Body profile, fitness goals, measurements and preferences — all in one place.
        </p>
      </div>

      {email ? (
        <div className="rounded-2xl border border-border bg-surface p-5 text-sm">
          <p>
            <span className="text-muted">Email:&nbsp;</span>
            <span className="text-foreground">{email}</span>
          </p>
          {userId ? (
            <p className="mt-1 break-all">
              <span className="text-muted">User ID:&nbsp;</span>
              <span className="font-mono text-foreground">{userId}</span>
            </p>
          ) : null}
        </div>
      ) : null}

      <EmptyState
        icon={Settings}
        title="Profile & preferences forms are next"
        description="Editable profile details (height, date of birth, timezone), fitness goals, body measurements, and reminder preferences will live here. The underlying tables (profiles, fitness_goals, body_measurements) are prepared in supabase/migrations."
      />
    </div>
  );
}
