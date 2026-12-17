"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Crown,
  GraduationCap,
  Home,
  Sparkles,
  TrendingUp,
  User,
} from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { cn } from "@/lib/utils/cn";

const primaryItems = [
  { href: "/dashboard", label: "Home", icon: Home, match: ["/dashboard"], exact: false },
  { href: "/exams", label: "Find exams", icon: GraduationCap, match: ["/exams"], exact: false },
  { href: "/materials", label: "Study materials", icon: BookOpen, match: ["/materials"], exact: false },
  { href: "/results", label: "Progress", icon: TrendingUp, match: ["/results"], exact: false },
  { href: "/pricing", label: "Premium", icon: Crown, match: ["/pricing", "/billing"], exact: false },
] as const;

const secondaryItems = [
  { href: "/ai", label: "AI assistant", icon: Sparkles, match: ["/ai"], exact: false },
  { href: "/profile", label: "Profile", icon: User, match: ["/profile", "/settings"], exact: false },
] as const;

export function StudentSidebar({ planName }: { planName: string }) {
  const pathname = usePathname() ?? "/dashboard";

  const renderItem = (item: (typeof primaryItems)[number] | (typeof secondaryItems)[number]) => {
    const active = item.match.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]",
          active
            ? "bg-[var(--app-accent-soft)] text-[var(--app-accent)] ring-1 ring-[var(--app-accent-border)]"
            : "text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-2)] hover:text-[var(--app-text)]",
        )}
      >
        <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
        <span>{item.label}</span>
      </Link>
    );
  };

  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-5 md:flex">
      <div className="px-1">
        <Logo href="/dashboard" />
      </div>
      <nav aria-label="Student workspace navigation" className="mt-8 flex flex-1 flex-col gap-1">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--app-muted)]">
          Study workspace
        </p>
        {primaryItems.map(renderItem)}
        <div className="my-4 border-t border-[var(--app-border)]" />
        {secondaryItems.map(renderItem)}
      </nav>
      <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-2)] p-3">
        <p className="text-xs font-semibold text-[var(--app-text)]">Current plan</p>
        <p className="mt-0.5 text-xs text-[var(--app-text-secondary)]">{planName}</p>
        <Link
          href="/billing"
          className="mt-2 inline-flex text-xs font-semibold text-[var(--app-accent)] hover:underline"
        >
          Manage subscription
        </Link>
      </div>
    </aside>
  );
}
