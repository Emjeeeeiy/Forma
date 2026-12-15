import Link from "next/link";
import { Dumbbell } from "lucide-react";

import { cn } from "@/lib/utils";

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5", className)}
      aria-label="Forma home"
    >
      <span className="flex size-9 items-center justify-center rounded-xl bg-forma text-background">
        <Dumbbell className="size-5" aria-hidden />
      </span>
      <span className="text-xl font-bold tracking-tight text-foreground">
        Forma<span className="text-forma">.</span>
      </span>
    </Link>
  );
}
