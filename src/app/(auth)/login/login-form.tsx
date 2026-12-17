"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import { loginSchema, type LoginValues } from "@/lib/validations/auth";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  // Supabase Auth redirects back here with errors in the URL fragment
  // (e.g. #error=access_denied&error_code=otp_expired...) when an email
  // link is expired or already used. Surface it, then clean the URL.
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.includes("error")) return;

    const params = new URLSearchParams(hash.slice(1));
    const description = params.get("error_description");
    const code = params.get("error_code");
    if (description) {
      toast.error(
        code === "otp_expired"
          ? "That email link has expired or was already used. Log in below, or resend a fresh confirmation link after registering."
          : description,
      );
    }
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, []);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: "onBlur",
  });

  async function onSubmit(values: LoginValues) {
    if (!isSupabaseConfigured()) {
      toast.error("Supabase is not configured yet. See the notice above.");
      return;
    }

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword(values);

    if (error) {
      setError("root", { message: error.message });
      toast.error(error.message);
      // Offer a fresh confirmation email when the account exists but was
      // never confirmed (e.g. the original link expired/was already used).
      if (error.message.toLowerCase().includes("not confirmed")) {
        setUnconfirmedEmail(values.email);
      }
      return;
    }

    toast.success("Welcome back to Forma");
    router.push(next);
    router.refresh();
  }

  async function handleResendConfirmation() {
    if (!unconfirmedEmail || !isSupabaseConfigured()) return;

    setResending(true);
    const supabase = createClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: unconfirmedEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/confirm?next=/dashboard`,
      },
    });
    setResending(false);

    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Confirmation email sent — check your inbox (and spam folder).");
      setUnconfirmedEmail(null);
    }
  }

  return (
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
        label="Email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        error={errors.email?.message}
        {...register("email")}
      />
      <Input
        label="Password"
        type="password"
        autoComplete="current-password"
        placeholder="Your password"
        error={errors.password?.message}
        {...register("password")}
      />

      <div className="flex items-center justify-between text-sm">
        <Link href="/forgot-password" className="text-forma-light hover:text-forma">
          Forgot password?
        </Link>
      </div>

      <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
        Log in
      </Button>

      {unconfirmedEmail ? (
        <div className="rounded-xl border border-border bg-surface-2 px-4 py-3 text-center">
          <p className="text-sm text-muted">
            This account hasn&apos;t confirmed its email yet. The original link may have expired or
            already been used.
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={resending}
            onClick={handleResendConfirmation}
            className="mt-3"
          >
            Resend confirmation email
          </Button>
        </div>
      ) : null}

      <p className="text-center text-sm text-muted">
        New to Forma?{" "}
        <Link href="/register" className="font-medium text-forma-light hover:text-forma">
          Create an account
        </Link>
      </p>
    </form>
  );
}
