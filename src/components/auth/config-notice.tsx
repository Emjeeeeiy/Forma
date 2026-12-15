import { TriangleAlert } from "lucide-react";

import { isSupabaseConfigured } from "@/lib/env";

/**
 * Shown on auth pages until Supabase env vars are configured.
 * Renders nothing once NEXT_PUBLIC_SUPABASE_* are set.
 */
export function ConfigNotice() {
  if (isSupabaseConfigured()) return null;

  return (
    <div
      role="status"
      className="mb-5 flex gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>
        Supabase is not configured yet. Copy <code className="font-mono">.env.example</code> to{" "}
        <code className="font-mono">.env.local</code> and add your project URL and publishable key
        (see README), then restart the dev server.
      </p>
    </div>
  );
}
