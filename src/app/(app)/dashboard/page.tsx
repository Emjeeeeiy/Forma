import type { Metadata } from "next";
import Link from "next/link";
import { Apple, CalendarDays, ChartLine, Dumbbell } from "lucide-react";

import { redirect } from "next/navigation";

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Dashboard" };

const SECTIONS = [
  {
    href: "/workouts",
    icon: Dumbbell,
    title: "Workouts",
    description: "Your weekly plan, exercise library and session history.",
  },
  {
    href: "/nutrition",
    icon: Apple,
    title: "Nutrition",
    description: "Meal plans, today's meals and your food log.",
  },
  {
    href: "/progress",
    icon: ChartLine,
    title: "Progress",
    description: "Weight, volume and nutrition trends over time.",
  },
  {
    href: "/profile",
    icon: CalendarDays,
    title: "Profile & goals",
    description: "Body profile, fitness goals and measurements.",
  },
];

export default async function DashboardPage() {
  // The (app) layout already guards this; redirecting here too keeps the
  // page from touching Supabase when env vars are missing.
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims?.email === "string" ? data.claims.email : null;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {email ? `Welcome back` : "Dashboard"}
        </h1>
        <p className="mt-1 text-muted">
          {email ? (
            <>
              Signed in as <span className="text-foreground">{email}</span>. Here&apos;s your Forma
              workspace.
            </>
          ) : (
            "Here's your Forma workspace."
          )}
        </p>
      </div>

      <section aria-label="Your Forma sections" className="grid gap-4 sm:grid-cols-2">
        {SECTIONS.map((section) => {
          const Icon = section.icon;
          return (
            <Link key={section.href} href={section.href} className="group">
              <Card className="h-full transition-colors group-hover:border-forma/60">
                <CardHeader>
                  <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-surface-2 text-forma">
                    <Icon className="size-5" aria-hidden />
                  </div>
                  <CardTitle className="group-hover:text-forma-light">{section.title}</CardTitle>
                  <CardDescription>{section.description}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          );
        })}
      </section>

      <p className="text-sm text-muted">
        The database schema (profiles, workout plans, sessions, meals) is prepared in{" "}
        <code className="font-mono">supabase/migrations/</code> — link a Supabase project and run
        the migrations to start storing your data. See the README.
      </p>
    </div>
  );
}
