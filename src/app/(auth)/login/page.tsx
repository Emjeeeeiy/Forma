import type { Metadata } from "next";

import { ConfigNotice } from "@/components/auth/config-notice";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { safeRedirectPath } from "@/lib/auth/redirects";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;

  return (
    <>
      <ConfigNotice />
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Welcome back</CardTitle>
          <CardDescription>Log in to continue to your Forma dashboard.</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm next={safeRedirectPath(typeof next === "string" ? next : undefined)} />
        </CardContent>
      </Card>
    </>
  );
}
