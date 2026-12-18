import type { ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { format } from "date-fns";
import { Play } from "lucide-react";

import { redirect } from "next/navigation";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  getDashboardData,
  type DashboardOccurrence,
  type DashboardSession,
} from "@/lib/dashboard/queries";
import { parseLocalDate } from "@/lib/workouts/stats";
import { formatNumber } from "@/lib/utils";
import { ConsistencyChart } from "./_components/consistency-chart";
import { VolumeChart } from "./_components/volume-chart";
import { WeightChart } from "./_components/weight-chart";

export const metadata: Metadata = { title: "Dashboard" };

function sessionTitle(session: DashboardSession): string {
  if (session.title?.trim()) return session.title;
  const local = parseLocalDate(session.dateStr);
  return local ? `Workout — ${format(local, "MMM d, yyyy")}` : "Workout";
}

function formatReminderTime(iso: string, timezone: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  } catch {
    return format(date, "EEE, MMM d · h:mm a");
  }
}

function KpiCard({ label, value, subtext }: { label: string; value: string; subtext?: string }) {
  return (
    <Card>
      <CardContent className="pt-5">
        <p className="text-xs font-medium tracking-wide text-muted uppercase">{label}</p>
        <p className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">{value}</p>
        {subtext ? <p className="mt-1 text-sm text-muted">{subtext}</p> : null}
      </CardContent>
    </Card>
  );
}

function WidgetEmpty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-sm text-muted">{children}</p>;
}

function OccurrenceRow({
  occurrence,
  isToday,
}: {
  occurrence: DashboardOccurrence;
  isToday: boolean;
}) {
  const time = occurrence.scheduledTime ? occurrence.scheduledTime.slice(0, 5) : null;
  const badge = occurrence.isRestDay
    ? { text: "Rest", className: "bg-surface-2 text-muted" }
    : occurrence.isCompleted
      ? { text: "Done", className: "bg-forma text-background" }
      : { text: isToday ? "Today" : "Upcoming", className: "bg-forma/15 text-forma-light" };

  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{occurrence.displayLabel}</p>
        <p className="text-xs text-muted">
          {isToday
            ? time
              ? `Today · ${time}`
              : "Today"
            : `${format(parseLocalDate(occurrence.date) ?? new Date(), "EEE, MMM d")}${time ? ` · ${time}` : ""}`}
        </p>
      </div>
      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${badge.className}`}>
        {badge.text}
      </span>
    </li>
  );
}

export default async function DashboardPage() {
  // The (app) layout already guards this; redirecting here too keeps the
  // page from touching Supabase when env vars are missing.
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const email = typeof data?.claims?.email === "string" ? data.claims.email : null;

  const dashboard = await getDashboardData();
  const { kpis } = dashboard;

  const weightSubtext =
    kpis.latestWeightKg == null
      ? "No weigh-ins yet"
      : kpis.weightDeltaKg == null
        ? "Latest measurement"
        : `${kpis.weightDeltaKg > 0 ? "+" : ""}${formatNumber(kpis.weightDeltaKg, 1)} kg vs last weigh-in`;

  const weekSubtext = [
    kpis.scheduledThisWeek > 0 ? `${kpis.scheduledThisWeek} scheduled` : null,
    kpis.weekStreak > 0 ? `${kpis.weekStreak}-week streak` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const programProgress =
    dashboard.activeProgram?.durationWeeks && dashboard.activeProgram.weekNumber
      ? Math.min(
          100,
          (dashboard.activeProgram.weekNumber / dashboard.activeProgram.durationWeeks) * 100,
        )
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {email ? "Welcome back" : "Dashboard"}
          </h1>
          <p className="mt-1 text-muted">
            {email ? (
              <>
                Signed in as <span className="text-foreground">{email}</span>. Here&apos;s your
                training at a glance.
              </>
            ) : (
              "Here's your training at a glance."
            )}
          </p>
        </div>
        <Link
          href="/workouts/new"
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-forma px-5 text-base font-semibold text-background transition-colors hover:bg-forma-dark hover:text-white"
        >
          <Play className="size-4" aria-hidden />
          Start a workout
        </Link>
      </div>

      {/* KPI strip */}
      <section aria-label="Training summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard
          label="This week"
          value={String(kpis.completedThisWeek)}
          subtext={weekSubtext || "completed sessions"}
        />
        <KpiCard
          label="Volume · 30 days"
          value={`${formatNumber(kpis.volumeLast30Kg, 0)} kg`}
          subtext="completed workouts"
        />
        <KpiCard
          label="Completed workouts"
          value={formatNumber(kpis.completedAllTime, 0)}
          subtext="all time"
        />
        <KpiCard
          label="Body weight"
          value={kpis.latestWeightKg != null ? `${formatNumber(kpis.latestWeightKg, 1)} kg` : "—"}
          subtext={weightSubtext}
        />
      </section>

      {/* Today / active program */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Today &amp; upcoming</CardTitle>
            <CardDescription>From your calendar schedule</CardDescription>
          </CardHeader>
          <CardContent className="pt-3">
            {!dashboard.hasSchedule ? (
              <WidgetEmpty>
                No schedule yet — plan workouts by day from the week calendar on the Workouts page.
                Meanwhile, workouts you start manually show up in your history below.
              </WidgetEmpty>
            ) : dashboard.todayOccurrences.length === 0 &&
              dashboard.upcomingOccurrences.length === 0 ? (
              <WidgetEmpty>Nothing scheduled in the next two weeks.</WidgetEmpty>
            ) : (
              <>
                {dashboard.todayOccurrences.length > 0 ? (
                  <ul className="divide-y divide-border">
                    {dashboard.todayOccurrences.map((occurrence) => (
                      <OccurrenceRow
                        key={`${occurrence.scheduleId}-${occurrence.date}`}
                        occurrence={occurrence}
                        isToday
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="py-2 text-sm text-muted">Nothing scheduled today.</p>
                )}
                {dashboard.upcomingOccurrences.length > 0 ? (
                  <>
                    <p className="mt-3 mb-1 text-xs font-medium tracking-wide text-muted uppercase">
                      Upcoming
                    </p>
                    <ul className="divide-y divide-border">
                      {dashboard.upcomingOccurrences.map((occurrence) => (
                        <OccurrenceRow
                          key={`${occurrence.scheduleId}-${occurrence.date}`}
                          occurrence={occurrence}
                          isToday={false}
                        />
                      ))}
                    </ul>
                  </>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Active program</CardTitle>
            <CardDescription>The structured plan you&apos;re following</CardDescription>
          </CardHeader>
          <CardContent className="pt-3">
            {!dashboard.activeProgram ? (
              <WidgetEmpty>
                No active program right now. Programs arrive in Phase 3 — reusable training plans
                with prescribed days and exercises.
              </WidgetEmpty>
            ) : (
              <div className="space-y-3 py-1">
                <div>
                  <p className="text-base font-semibold text-foreground">
                    {dashboard.activeProgram.name}
                  </p>
                  <p className="text-sm text-muted">
                    {[dashboard.activeProgram.goal, dashboard.activeProgram.experienceLevel]
                      .filter(Boolean)
                      .join(" · ") || "Custom program"}
                  </p>
                </div>
                {programProgress != null ? (
                  <div>
                    <div
                      className="h-2 overflow-hidden rounded-full bg-surface-2"
                      role="progressbar"
                      aria-valuenow={dashboard.activeProgram.weekNumber ?? 0}
                      aria-valuemax={dashboard.activeProgram.durationWeeks ?? 0}
                      aria-label={`Program week ${dashboard.activeProgram.weekNumber} of ${dashboard.activeProgram.durationWeeks}`}
                    >
                      <div
                        className="h-full rounded-full bg-forma"
                        style={{ width: `${programProgress}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-sm text-muted">
                      Week {dashboard.activeProgram.weekNumber} of{" "}
                      {dashboard.activeProgram.durationWeeks}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-muted">Open-ended program</p>
                )}
                <p className="text-sm text-muted">
                  {dashboard.activeProgram.sessionsThisWeek} session
                  {dashboard.activeProgram.sessionsThisWeek === 1 ? "" : "s"} this week ·{" "}
                  {dashboard.activeProgram.sessionsLinkedTotal}{" "}
                  {dashboard.activeProgram.sessionsLinkedTotal === 1 ? "workout" : "workouts"}{" "}
                  linked
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Volume + body weight charts */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Training volume</CardTitle>
            <CardDescription>Kilograms lifted per week, last 12 weeks</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {dashboard.hasAnySessions ? (
              <VolumeChart data={dashboard.volumeWeeks} />
            ) : (
              <WidgetEmpty>
                <span className="block text-center">
                  No completed workouts yet — finish a workout and your volume trend will appear
                  here.
                </span>
              </WidgetEmpty>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Body weight</CardTitle>
            <CardDescription>
              Latest weigh-ins{dashboard.weightGoalKg != null ? " vs goal" : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {dashboard.weightSeries.length > 0 ? (
              <WeightChart data={dashboard.weightSeries} goalKg={dashboard.weightGoalKg} />
            ) : (
              <WidgetEmpty>
                <span className="block text-center">
                  No weigh-ins yet — body tracking arrives with Progress (Phase 4).
                </span>
              </WidgetEmpty>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Consistency + recent/reminders */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Consistency</CardTitle>
            <CardDescription>Scheduled vs completed workouts, last 8 weeks</CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            {dashboard.hasSchedule ? (
              <>
                <ConsistencyChart data={dashboard.consistencyWeeks} />
                <div className="mt-2 flex items-center gap-6 text-xs text-muted">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block size-2.5 rounded-sm bg-[#3f3f46]" aria-hidden />
                    Scheduled
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span
                      className="inline-block size-2.5 rounded-full bg-forma-light"
                      aria-hidden
                    />
                    Completed
                  </span>
                </div>
              </>
            ) : (
              <WidgetEmpty>
                <span className="block text-center">
                  Consistency needs a schedule — plan workouts by day from the Workouts page week
                  calendar.
                </span>
              </WidgetEmpty>
            )}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader className="flex-row items-start justify-between">
              <div>
                <CardTitle>Recent activity</CardTitle>
                <CardDescription>Your latest logged workouts</CardDescription>
              </div>
              <Link
                href="/workouts"
                className="text-sm font-medium text-forma-light hover:text-forma"
              >
                View all
              </Link>
            </CardHeader>
            <CardContent className="pt-3">
              {dashboard.recentSessions.length === 0 ? (
                <WidgetEmpty>
                  No workouts logged yet.{" "}
                  <Link
                    href="/workouts/new"
                    className="font-medium text-forma-light hover:text-forma"
                  >
                    Start your first workout
                  </Link>
                </WidgetEmpty>
              ) : (
                <ul className="divide-y divide-border">
                  {dashboard.recentSessions.map((session) => (
                    <li key={session.id}>
                      <Link
                        href={`/workouts/${session.id}`}
                        className="group flex items-center justify-between gap-3 py-2.5"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-foreground group-hover:text-forma-light">
                            {sessionTitle(session)}
                          </span>
                          <span className="block text-xs text-muted">
                            {session.completedSetCount}/{session.setCount} sets ·{" "}
                            {formatNumber(session.totalVolumeKg, 0)} kg ·{" "}
                            {session.status.replace("_", " ")}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs text-muted">
                          {format(parseLocalDate(session.dateStr) ?? new Date(), "MMM d")}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Next reminders</CardTitle>
              <CardDescription>Upcoming workout nudges</CardDescription>
            </CardHeader>
            <CardContent className="pt-3">
              {dashboard.nextReminders.length === 0 ? (
                <WidgetEmpty>
                  No upcoming reminders. Reminder delivery arrives in Phase 5.
                </WidgetEmpty>
              ) : (
                <ul className="divide-y divide-border">
                  {dashboard.nextReminders.map((reminder) => (
                    <li key={reminder.id} className="py-2.5">
                      <p className="text-sm font-medium text-foreground">{reminder.title}</p>
                      <p className="text-xs text-muted">
                        {formatReminderTime(reminder.atIso, dashboard.timezone)}
                        {reminder.body ? ` · ${reminder.body}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
