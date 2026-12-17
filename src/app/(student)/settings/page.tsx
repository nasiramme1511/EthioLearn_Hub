import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  CreditCard,
  Moon,
  Palette,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { ThemeToggle } from "@/components/student/theme-toggle";
import { getAuthContext } from "@/lib/auth/context";
import { getStudentProfilePage } from "@/modules/analytics/services/dashboard-service";
import { listUserNotifications } from "@/modules/notifications";
import { SignOutButton } from "./sign-out-button";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/settings")}`);

  const [data, notifications] = await Promise.all([
    getStudentProfilePage(auth.userId, auth.name),
    listUserNotifications(auth.userId),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-full px-1 py-1 text-sm font-medium app-text-secondary transition-colors hover:text-[var(--app-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to dashboard
        </Link>
      </div>

      <header>
        <h1 className="text-2xl font-bold tracking-tight app-text">Settings</h1>
        <p className="mt-1 text-sm app-text-secondary">
          Manage how your student workspace looks and review your account details.
        </p>
      </header>

      <section aria-labelledby="appearance-heading" className="app-surface rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl app-pill-accent">
              <Palette className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="appearance-heading" className="text-base font-semibold app-text">
                Appearance
              </h2>
              <p className="mt-0.5 max-w-md text-xs app-text-secondary">
                Switch between the dark study theme and the light workspace theme. Your choice
                is saved on this device.
              </p>
              <p className="mt-2 text-[11px] app-muted">
                Student pages default to dark; public pages default to light.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium app-text-secondary">
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              Toggle theme
            </span>
            <ThemeToggle />
          </div>
        </div>
      </section>

      <section aria-labelledby="account-heading" className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <h2 id="account-heading" className="sr-only">
          Account shortcuts
        </h2>
        <Link
          href="/profile"
          className="app-surface app-surface-hover group flex items-center gap-4 rounded-2xl p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full app-accent-soft">
            <UserRound className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold app-text">Profile details</span>
            <span className="mt-0.5 block truncate text-xs app-text-secondary">
              {data.displayName} · {auth.email}
            </span>
          </span>
        </Link>

        <Link
          href="/billing"
          className="app-surface app-surface-hover group flex items-center gap-4 rounded-2xl p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)]"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full app-accent-soft">
            <CreditCard className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold app-text">Billing &amp; plan</span>
            <span className="mt-0.5 block text-xs app-text-secondary">
              Current plan: {data.planName}
            </span>
          </span>
        </Link>

        <div className="app-surface flex items-center gap-4 rounded-2xl p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full app-accent-soft">
            <Bell className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold app-text">Notifications</p>
            <p className="mt-0.5 text-xs app-text-secondary">
              {notifications.unreadCount > 0
                ? `${notifications.unreadCount} unread in your notification menu`
                : "You have no unread notifications"}
            </p>
          </div>
        </div>

        <div className="app-surface flex items-center gap-4 rounded-2xl p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full app-accent-soft">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold app-text">Account security</p>
            <p className="mt-0.5 text-xs app-text-secondary">
              Signed in as {auth.email}
              {data.profile?.university?.name ? ` · ${data.profile.university.name}` : ""}
            </p>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="session-heading"
        className="app-surface flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6"
      >
        <div>
          <h2 id="session-heading" className="text-base font-semibold app-text">
            Session
          </h2>
          <p className="mt-0.5 text-xs app-text-secondary">
            Sign out on this device when you finish studying.
          </p>
        </div>
        <SignOutButton />
      </section>
    </div>
  );
}
