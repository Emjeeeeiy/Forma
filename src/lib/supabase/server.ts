import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import type { Database } from "./database.types";
import { getPublicEnv } from "@/lib/env";

/**
 * Server Supabase client — for Server Components, Server Actions, and
 * Route Handlers. Create a NEW client per request: it is bound to that
 * request's cookies, which carry the signed-in user's session.
 *
 * Server Components cannot write cookies, so `setAll` is wrapped in
 * try/catch. Persisting refreshed tokens is the proxy's job (see
 * `src/proxy.ts` + `updateSession`), which runs on every matched request.
 */
export async function createClient() {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } = getPublicEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(
    NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Called from a Server Component — cookies are read-only here.
            // The proxy refreshes and persists the session on this request.
          }
        },
      },
    },
  );
}
