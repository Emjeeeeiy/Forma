import { createClient } from "@/lib/supabase/server";

export type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Guarantee the caller's `profiles` row exists (id = auth user id).
 *
 * The `on_auth_user_created` trigger creates profiles for new sign-ups, but
 * accounts registered *before* that migration was applied have no profile
 * row — and every user-owned insert (`exercises`, `workout_sessions`, …)
 * carries `user_id -> profiles(id)`, so those inserts fail FK checks.
 * Upserting with `ignoreDuplicates` self-heals such accounts on their next
 * mutation. RLS (`profiles_insert_own`) permits inserting only your own row.
 */
export async function ensureProfile(supabase: ServerClient, userId: string): Promise<void> {
  await supabase
    .from("profiles")
    .upsert({ id: userId }, { onConflict: "id", ignoreDuplicates: true });
}

/** Verify the signed-in user from JWT claims and self-heal their profile. */
export async function requireCurrentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (typeof userId !== "string") return null;
  await ensureProfile(supabase, userId);
  return userId;
}
