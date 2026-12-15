/**
 * PLACEHOLDER — not generated from a real database yet.
 *
 * After creating/linking the Supabase project and pushing migrations,
 * regenerate this file (never hand-edit it):
 *
 *   npm run db:types            # against the local stack
 *   npm run db:types:remote     # against the linked hosted project
 *                               # (requires SUPABASE_PROJECT_ID)
 *
 * The Supabase clients are generic over this type, so queries become
 * fully typed once the real types are generated.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: Record<string, never>;
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
