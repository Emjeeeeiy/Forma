import Link from "next/link";
import { Bell, CalendarDays, ChartLine, Dumbbell, ListChecks } from "lucide-react";

import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const FEATURES = [
  {
    icon: CalendarDays,
    title: "Workout calendar",
    description:
      "Assign muscle groups, routines and rest days to each day of your week — your gym schedule, at a glance.",
  },
  {
    icon: ListChecks,
    title: "Training programs",
    description: "Build custom programs by goal and level, from Push/Pull/Legs to your own split.",
  },
  {
    icon: Dumbbell,
    title: "Exercise library & tracking",
    description:
      "Log every session — sets, reps, weight in kg, rest times — and beat your personal records.",
  },
  {
    icon: ChartLine,
    title: "Progress trends",
    description:
      "Body weight, measurements, strength and training volume — charted from your real data.",
  },
  {
    icon: Bell,
    title: "Reminders",
    description: "Gentle nudges before workouts, on rest days, and when a session is missed.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-2" aria-label="Account">
          <Link href="/login">
            <Button variant="ghost" size="sm">
              Log in
            </Button>
          </Link>
          <Link href="/register">
            <Button size="sm">Get started</Button>
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto max-w-3xl px-4 pt-16 pb-12 text-center sm:px-6 sm:pt-24">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-sm text-forma-light">
            <Dumbbell className="size-4" aria-hidden />
            Train with intention
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Your fitness, <span className="text-forma">in shape</span>.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted">
            FORMA brings your workout calendar, training programs, session tracking and progress
            into one calm, private workspace.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/register" className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto">
                Create your account
              </Button>
            </Link>
            <Link href="/login" className="w-full sm:w-auto">
              <Button size="lg" variant="secondary" className="w-full sm:w-auto">
                Log in
              </Button>
            </Link>
          </div>
        </section>

        <section className="mx-auto grid w-full max-w-6xl gap-4 px-4 pb-20 sm:grid-cols-2 sm:px-6 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card key={feature.title}>
                <CardHeader>
                  <div className="mb-2 flex size-10 items-center justify-center rounded-xl bg-surface-2 text-forma">
                    <Icon className="size-5" aria-hidden />
                  </div>
                  <CardTitle>{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{feature.description}</CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-muted sm:flex-row sm:px-6">
          <Logo href="/" />
          <p>FORMA — workouts, programs, progress, reminders.</p>
        </div>
      </footer>
    </div>
  );
}
