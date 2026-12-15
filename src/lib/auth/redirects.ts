/**
 * Validate a user-supplied `next` redirect target.
 *
 * Only same-site absolute paths are allowed — this blocks open-redirect
 * attacks such as `?next=https://evil.example` or `?next=//evil.example`.
 */
export function safeRedirectPath(
  value: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (!value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  return value;
}
