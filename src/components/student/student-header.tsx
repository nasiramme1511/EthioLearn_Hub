import { Logo } from "@/components/layout/logo";
import type { StudentNotification } from "@/modules/notifications";
import { StudentHeaderActions } from "./student-header-actions";
import { ThemeToggle } from "./theme-toggle";

export function StudentHeader({
  name,
  email,
  avatarUrl,
  initials,
  notifications,
  unreadCount,
}: {
  name: string | null;
  email: string;
  avatarUrl: string | null;
  initials: string;
  notifications: StudentNotification[];
  unreadCount: number;
}) {
  return (
    <header className="app-header sticky top-0 z-40 border-b">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Logo href="/dashboard" className="md:hidden" />
          <span className="hidden text-sm font-medium app-text-secondary md:inline">
            Student workspace
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <StudentHeaderActions
            name={name}
            email={email}
            avatarUrl={avatarUrl}
            initials={initials}
            initialNotifications={notifications}
            initialUnreadCount={unreadCount}
          />
        </div>
      </div>
    </header>
  );
}
