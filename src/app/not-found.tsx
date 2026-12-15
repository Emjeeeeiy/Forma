import Link from "next/link";
import { Compass } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-surface-2 text-forma">
        <Compass className="size-6" aria-hidden />
      </div>
      <h1 className="text-2xl font-bold text-foreground">Page not found</h1>
      <p className="mt-2 max-w-sm text-muted">
        The page you&apos;re looking for doesn&apos;t exist or may have moved.
      </p>
      <Link href="/dashboard" className="mt-6">
        <Button>Go to your dashboard</Button>
      </Link>
    </main>
  );
}
