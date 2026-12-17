import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NewWorkoutForm } from "../_components/new-workout-form";

export const metadata: Metadata = { title: "Start workout" };

export default function NewWorkoutPage() {
  return (
    <div className="space-y-6">
      <Link
        href="/workouts"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back to workouts
      </Link>

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Start a workout
        </h1>
        <p className="mt-1 text-muted">Give it a name, then add exercises and log your sets.</p>
      </div>

      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>New session</CardTitle>
          <CardDescription>Starts now and stays in progress until you complete it.</CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <NewWorkoutForm />
        </CardContent>
      </Card>
    </div>
  );
}
