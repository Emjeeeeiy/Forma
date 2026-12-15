import type { Metadata } from "next";
import { UserRound } from "lucide-react";

import { redirect } from "next/navigation";

import { EmptyState } from "@/components/feedback/empty-state";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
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
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Profile &amp; goals
        </h1>
        <p className="mt-1 text-muted">Your body profile, fitness goals and measurements.</p>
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
        icon={UserRound}
        title="Body profile form is next"
        description="Editable profile details, fitness goals and body measurements will live here. The profiles, fitness_goals and body_measurements tables (with Row Level Security) are prepared in supabase/migrations — connect a Supabase project to start building this feature."
      />
    </div>
  );
}
