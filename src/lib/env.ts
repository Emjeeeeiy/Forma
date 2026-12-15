import { z } from "zod";

/**
 * Environment validation for Forma.
 *
 * Only NEXT_PUBLIC_* variables are validated here, because this module is
 * safe to import from Client Components. Server-only secrets (e.g. the
 * Supabase secret key) must never be read through this module — add a
 * separate server-only module when a feature actually needs one.
 *
 * Values are read via explicit `process.env.NEXT_PUBLIC_…` property access
 * (not dynamic keys) so Next.js can inline them into the client bundle.
 */

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url({ error: "NEXT_PUBLIC_SUPABASE_URL must be a valid URL" }),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .min(1, "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required"),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

let cached: PublicEnv | null = null;

/**
 * Parse + validate public env vars. Throws a readable error listing what is
 * missing instead of failing obscurely inside the Supabase client.
 * Call this from server code / client handlers, not during module init,
 * so `next build` can run before a Supabase project exists.
 */
export function getPublicEnv(): PublicEnv {
  if (cached) return cached;

  const result = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });

  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(
      `Invalid/missing Supabase environment variables. Copy .env.example to .env.local and fill in your project values:\n${issues}`,
    );
  }

  cached = result.data;
  return cached;
}

/** True when both public Supabase vars are present (used to degrade gracefully in UI/proxy). */
export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}
