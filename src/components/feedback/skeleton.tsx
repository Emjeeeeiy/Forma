import { cn } from "@/lib/utils";

/** Loading placeholder block. Compose into route-level `loading.tsx` files. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-xl bg-surface-2", className)} />;
}
