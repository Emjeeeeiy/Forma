"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/feedback/skeleton";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import { updatePasswordSchema, type UpdatePasswordValues } from "@/lib/validations/auth";

type SessionState = "checking" | "ready" | "missing";

/**
 * Landing page for the password-recovery email link.
 * The browser client exchanges the recovery code from the URL and emits a
 * PASSWORD_RECOVERY auth event; we wait for that (or an existing session)
 * before allowing the password change.
 */
export default function UpdatePasswordPage() {
  const router = useRouter();
  const [sessionState, setSessionState] = useState<SessionState>(() =>
    isSupabaseConfigured() ? "checking" : "missing",
  );
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<UpdatePasswordValues>({
    resolver: zodResolver(updatePasswordSchema),
    mode: "onBlur",
  });

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      return;
    }

    const supabase = createClient();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) {
        setSessionState("ready");
      }
    });

    supabase.auth.getSession().then(({ data }) => {
      setSessionState((current) =>
        data.session ? "ready" : current === "ready" ? current : "missing",
      );
    });

    return () => subscription.unsubscribe();
  }, []);

  async function onSubmit(values: UpdatePasswordValues) {
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: values.password });

    if (error) {
      setError("root", { message: error.message });
      toast.error(error.message);
      return;
    }

    toast.success("Password updated");
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center px-4 sm:px-6">
        <Logo />
      </header>
      <main className="flex flex-1 items-start justify-center px-4 py-10 sm:py-16">
        <div className="w-full max-w-md">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Set a new password</CardTitle>
              <CardDescription>Choose a new password for your Forma account.</CardDescription>
            </CardHeader>
            <CardContent>
              {sessionState === "checking" ? (
                <div className="space-y-3" aria-label="Checking your reset link">
                  <Skeleton className="h-11 w-full" />
                  <Skeleton className="h-11 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : sessionState === "missing" ? (
                <div className="space-y-4 text-center">
                  <p className="text-foreground">This reset link is invalid or has expired.</p>
                  <p className="text-sm text-muted">Request a new link and try again.</p>
                  <Link href="/forgot-password" className="inline-block">
                    <Button variant="secondary">Request a new link</Button>
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
                  {errors.root ? (
                    <p
                      role="alert"
                      className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
                    >
                      {errors.root.message}
                    </p>
                  ) : null}
                  <Input
                    label="New password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    hint="Use at least 8 characters."
                    error={errors.password?.message}
                    {...register("password")}
                  />
                  <Input
                    label="Confirm new password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Repeat your new password"
                    error={errors.confirmPassword?.message}
                    {...register("confirmPassword")}
                  />
                  <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
                    Update password
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
