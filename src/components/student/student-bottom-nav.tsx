"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Crown, Home, TrendingUp, User } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const items = [
  { href: "/dashboard", label: "Home", icon: Home, match: ["/dashboard"] },
  { href: "/materials", label: "Materials", icon: BookOpen, match: ["/materials"] },
  { href: "/results", label: "Progress", icon: TrendingUp, match: ["/results"] },
  { href: "/pricing", label: "Premium", icon: Crown, match: ["/pricing", "/billing"] },
  { href: "/profile", label: "Profile", icon: User, match: ["/profile", "/settings"] },
] as const;

export function StudentBottomNavigation() {
  const pathname = usePathname() ?? "/dashboard";

  return (
    <nav
      aria-label="Student mobile navigation"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
    >
      <ul className="app-nav pointer-events-auto mx-auto flex max-w-md items-center justify-between gap-1 rounded-[2rem] border px-2 py-2">
        {items.map((item) => {
          const active = item.match.some(
            (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
          );
          const Icon = item.icon;
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className="group flex min-h-12 items-center justify-center rounded-full p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
              >
                <span
                  className={cn(
                    "grid h-10 w-10 place-items-center rounded-full transition-all duration-200",
                    active
                      ? "bg-[var(--app-accent-soft)] text-[var(--app-accent)] shadow-[0_0_22px_var(--app-accent-ring)] ring-1 ring-[var(--app-accent-border)]"
                      : "text-[var(--app-muted)] group-hover:bg-[var(--app-surface-2)] group-hover:text-[var(--app-text)]",
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" strokeWidth={active ? 2.3 : 1.9} />
                </span>
                <span className="sr-only">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
