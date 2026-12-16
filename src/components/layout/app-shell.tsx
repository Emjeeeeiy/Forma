"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CalendarDays,
  ChartLine,
  Dumbbell,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Settings,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { Logo } from "./logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/workouts", label: "Workouts", icon: Dumbbell },
  { href: "/programs", label: "Programs", icon: ListChecks },
  { href: "/progress", label: "Progress", icon: ChartLine },
  { href: "/reminders", label: "Reminders", icon: Bell },
  { href: "/settings", label: "Settings", icon: Settings },
];

function NavLink({
  item,
  pathname,
  onNavigate,
}: {
  item: NavItem;
  pathname: string;
  onNavigate?: () => void;
}) {
  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
        active
          ? "bg-surface-2 text-foreground"
          : "text-muted hover:bg-surface-2 hover:text-foreground",
      )}
    >
      <Icon className={cn("size-5", active && "text-forma")} aria-hidden />
      {item.label}
    </Link>
  );
}

interface AppShellProps {
  userEmail: string;
  children: ReactNode;
  /** Server Action that signs the user out (passed from the server layout). */
  logoutAction: () => Promise<void>;
}

/**
 * Authenticated app frame: sidebar on desktop, top bar + bottom nav on mobile.
 * Client component only for active-route highlighting; page data arrives
 * from Server Components as children.
 */
export function AppShell({ userEmail, children, logoutAction }: AppShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-border bg-surface md:flex">
        <div className="flex h-16 items-center border-b border-border px-5">
          <Logo href="/dashboard" />
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Primary">
          {NAV_ITEMS.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} />
          ))}
        </nav>
        <div className="border-t border-border p-4">
          <p className="truncate px-1 text-sm text-muted" title={userEmail}>
            {userEmail}
          </p>
          <form action={logoutAction} className="mt-2">
            <Button type="submit" variant="ghost" size="sm" className="w-full justify-start px-3">
              <LogOut className="size-4" aria-hidden />
              Log out
            </Button>
          </form>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-border bg-surface px-4 md:hidden">
        <Logo href="/dashboard" />
        <form action={logoutAction}>
          <Button type="submit" variant="ghost" size="sm" aria-label="Log out">
            <LogOut className="size-5" aria-hidden />
          </Button>
        </form>
      </header>

      {/* Main content (offset for sidebar on desktop, clear of bottom nav on mobile) */}
      <main className="pb-24 md:pb-0 md:pl-64">
        <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-8">{children}</div>
      </main>

      {/* Mobile bottom navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur md:hidden"
        aria-label="Primary mobile"
      >
        {/* 7 primary sections: horizontally scrollable on small screens
            (a 5-item + "More" split is a later UX refinement). */}
        <div className="flex overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-w-16 flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-medium",
                  active ? "text-forma" : "text-muted",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
