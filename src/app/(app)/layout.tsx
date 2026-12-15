import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { signOutAction } from "@/lib/auth/actions";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

// Authenticated routes depend on per-request cookies — never prerender them.
export const dynamic = "force-dynamic";

/**
 * Protected app layout. Defense in depth:
 * 1. `src/proxy.ts` refreshes the session + coarse redirect.
 * 2. This layout verifies claims server-side (`getClaims`, never
 *    `getSession`) and redirects when absent.
 * 3. Row Level Security enforces per-user data access in Postgres.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims) {
    redirect("/login");
  }

  const email = typeof claims.email === "string" ? claims.email : "Your account";

  return (
    <AppShell userEmail={email} logoutAction={signOutAction}>
      {children}
    </AppShell>
  );
}
