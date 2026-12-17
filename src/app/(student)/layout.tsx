import { redirect } from "next/navigation";
import { StudentBottomNavigation } from "@/components/student/student-bottom-nav";
import { StudentHeader } from "@/components/student/student-header";
import { StudentSidebar } from "@/components/student/student-sidebar";
import { getAuthContext } from "@/lib/auth/context";
import { getStudentHeaderIdentity } from "@/modules/analytics/services/dashboard-service";
import { initialsFromName } from "@/modules/analytics/domain/student-dashboard";
import { listUserNotifications } from "@/modules/notifications";
import { getEntitlements } from "@/modules/subscriptions/services/entitlement-service";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/dashboard")}`);

  const [identity, notifications, entitlements] = await Promise.all([
    getStudentHeaderIdentity(auth.userId),
    listUserNotifications(auth.userId),
    getEntitlements(auth.userId),
  ]);

  const initials = initialsFromName(identity?.name ?? auth.name, auth.email);

  return (
    <div className="student-shell min-h-screen md:flex">
      <a
        href="#student-main"
        className="sr-only z-50 rounded-lg bg-[var(--app-accent)] px-3 py-2 text-sm font-semibold text-[var(--app-accent-contrast)] focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to main content
      </a>
      <StudentSidebar planName={entitlements.planName} />
      <div className="flex min-w-0 flex-1 flex-col">
        <StudentHeader
          name={auth.name}
          email={auth.email}
          avatarUrl={identity?.avatarUrl ?? null}
          initials={initials}
          notifications={notifications.items}
          unreadCount={notifications.unreadCount}
        />
        <main
          id="student-main"
          className="mx-auto w-full max-w-6xl flex-1 px-4 pb-32 pt-5 sm:px-6 md:pb-10 lg:px-8"
        >
          {children}
        </main>
      </div>
      <StudentBottomNavigation />
    </div>
  );
}
