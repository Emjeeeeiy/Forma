import { redirect } from "next/navigation";

/**
 * The calendar merged into the Workouts page (week calendar at the top of
 * `/workouts`). This route remains only as a redirect for old links/bookmarks.
 */
export default async function CalendarRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string | string[] }>;
}) {
  const params = await searchParams;
  const week = typeof params.week === "string" ? params.week : undefined;
  redirect(week ? `/workouts?week=${encodeURIComponent(week)}` : "/workouts");
}
