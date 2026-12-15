import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "./database.types";
import { getPublicEnv } from "@/lib/env";

/**
 * Browser Supabase client (Client Components only).
 *
 * `createBrowserClient` is a singleton internally — calling this repeatedly
 * returns the same configured client, so it is safe to call inside event
 * handlers. Do NOT call it during render when env vars may be missing;
 * check `isSupabaseConfigured()` first in UI code.
 */
export function createClient() {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } = getPublicEnv();
  return createBrowserClient<Database>(
    NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
