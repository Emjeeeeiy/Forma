import type { Metadata } from "next";
import Link from "next/link";
import { Bell, CalendarDays, ChartLine, Dumbbell, ListChecks, Play, Settings } from "lucide-react";

import { redirect } from "next/navigation";

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Dashboard" };

const SECTIONS = [
  {
    href: "/calendar",
    icon: CalendarDays,
    title: "Calendar",
    description: "Your weekly gym schedule — muscle groups, routines and rest days.",
  },
  {
    href: "/workouts",
    icon: Dumbbell,
    title: "Workouts",
    description: "Exercise library and session-by-session training log.",
  },
  {
    href: "/programs",
    icon: ListChecks,
    title: "Programs",
    description: "Structured training programs you create and follow.",
  },
  {
    href: "/progress",
    icon: ChartLine,
    title: "Progress",
    description: "Body weight, measurements, strength and training volume trends.",
  },
  {
    href: "/reminders",
    icon: Bell,
    title: "Reminders",
    description: "Upcoming-workout and missed-workout reminders.",
  },
  {
    href: "/settings",
    icon: Settings,
    title: "Settings",
    description: "Body profile, goals, measurements and preferences.",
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

      <div>
        <Link
          href="/workouts/new"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-forma px-5 text-base font-semibold text-background transition-colors hover:bg-forma-dark hover:text-white"
        >
          <Play className="size-4" aria-hidden />
          Start a workout
        </Link>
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
        Your exercise library and workout history live under{" "}
        <Link href="/workouts" className="font-medium text-forma-light hover:text-forma">
          Workouts
        </Link>
        . Calendar, programs, progress and reminders arrive in the next phases — see the README
        roadmap.
      </p>
    </div>
  );
}
