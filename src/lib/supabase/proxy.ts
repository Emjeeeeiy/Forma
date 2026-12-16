import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import type { Database } from "./database.types";
import { getPublicEnv, isSupabaseConfigured } from "@/lib/env";
import { safeRedirectPath } from "@/lib/auth/redirects";

/** Routes that require a signed-in user (kept in sync with the `(app)` route group). */
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/calendar",
  "/workouts",
  "/programs",
  "/progress",
  "/reminders",
  "/settings",
];

/** Auth pages a signed-in user should be bounced away from. */
const AUTH_PAGES = ["/login", "/register"];

/**
 * Refresh the Supabase session and enforce coarse route protection.
 *
 * Next.js 16: this runs from `src/proxy.ts` (formerly `middleware.ts`).
 *
 * Security notes:
 * - Identity is verified with `auth.getClaims()` (validates the JWT),
 *   never `getSession()` (trusts the cookie blindly).
 * - `setAll`'s cache headers (cache-control/expires/pragma) MUST be copied
 *   onto the response, otherwise a CDN could cache one user's refreshed
 *   `Set-Cookie` and serve it to another user.
 * - This is a convenience gate only. Every Server Action / data query must
 *   still verify claims itself and rely on Row Level Security.
 */
export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!isSupabaseConfigured()) {
    return NextResponse.next({ request });
  }

  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } = getPublicEnv();

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
          Object.entries(headers).forEach(([key, value]) => {
            supabaseResponse.headers.set(key, value);
          });
        },
      },
    },
  );

  // IMPORTANT: do not run code between createServerClient and getClaims()
  // beyond this comment — the pattern above keeps request/response in sync.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims ?? null;

  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isAuthPage = AUTH_PAGES.some((page) => pathname === page);

  // Copy refreshed cookies + anti-cache headers onto a redirect response.
  const withSessionCookies = (response: NextResponse) => {
    supabaseResponse.cookies.getAll().forEach(({ name, value, ...options }) => {
      response.cookies.set(name, value, options);
    });
    for (const header of ["cache-control", "expires", "pragma"]) {
      const value = supabaseResponse.headers.get(header);
      if (value) response.headers.set(header, value);
    }
    return response;
  };

  if (!user && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", safeRedirectPath(pathname));
    return withSessionCookies(NextResponse.redirect(url));
  }

  if (user && isAuthPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return withSessionCookies(NextResponse.redirect(url));
  }

  return supabaseResponse;
}
