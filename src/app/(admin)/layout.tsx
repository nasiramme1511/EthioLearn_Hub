import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/layout/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { canAccessAdminWorkspace, getAuthContext, hasPermission } from "@/lib/auth/context";

function roleBadgeLabel(roles: string[]) {
  if (roles.includes("SUPER_ADMIN")) return "Super Admin";
  if (roles.includes("ADMIN")) return "Platform Admin";
  if (roles.includes("UNIVERSITY_ADMIN")) return "University Admin";
  if (roles.includes("DEPARTMENT_ADMIN")) return "Department Admin";
  if (roles.includes("CONTENT_MANAGER")) return "Content Manager";
  if (roles.includes("QUESTION_REVIEWER") || roles.includes("EXAM_MANAGER")) return "Exam Moderator";
  return "Admin";
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin")}`);
  if (!canAccessAdminWorkspace(auth)) redirect("/dashboard");

  const canReadAcademic = hasPermission(auth, "academic:read") || hasPermission(auth, "universities:read");
  const canReadExams = hasPermission(auth, "exams:read") || hasPermission(auth, "questions:read");
  const canApprove = hasPermission(auth, "questions:review") || hasPermission(auth, "academic:publish");
  const scopeLabel = auth.isGlobal
    ? "Global scope"
    : auth.departmentScope !== null
      ? `Department scope (${auth.departmentScope.length})`
      : `University scope (${auth.universityScope?.length ?? 0})`;

  const links = [
    { href: "/admin", label: "Overview", visible: true },
    { href: "/admin/users", label: "Users", visible: hasPermission(auth, "users:read") },
    { href: "/admin/approvals", label: "Approvals", visible: canApprove },
    { href: "/admin/universities", label: "Universities", visible: canReadAcademic },
    { href: "/admin/colleges", label: "Colleges", visible: hasPermission(auth, "academic:read") && auth.departmentScope === null },
    { href: "/admin/departments", label: "Departments", visible: hasPermission(auth, "academic:read") },
    { href: "/admin/programs", label: "Programs", visible: hasPermission(auth, "academic:read") },
    { href: "/admin/courses", label: "Courses", visible: hasPermission(auth, "academic:read") },
    { href: "/admin/topics", label: "Topics", visible: hasPermission(auth, "academic:read") },
    { href: "/admin/exams", label: "Exams", visible: canReadExams },
    { href: "/admin/questions", label: "Questions", visible: canReadExams },
    { href: "/admin/materials", label: "Materials", visible: hasPermission(auth, "materials:write") || canReadAcademic },
    { href: "/admin/announcements", label: "Announcements", visible: hasPermission(auth, "academic:read") || hasPermission(auth, "users:read") || hasPermission(auth, "settings:write") },
    { href: "/admin/reports", label: "Reports", visible: hasPermission(auth, "analytics:read") },
    { href: "/admin/audit-logs", label: "Audit Logs", visible: hasPermission(auth, "audit:read") && auth.departmentScope === null },
    { href: "/admin/plans", label: "Subscription Plans", visible: hasPermission(auth, "settings:write") && auth.isGlobal },
    { href: "/admin/settings", label: "Settings", visible: hasPermission(auth, "settings:write") && auth.isGlobal },
  ].filter((item) => item.visible);

  return (
    <div className="min-h-screen bg-[#f7faf8]">
      <header className="border-b border-[#e2ece6] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <Logo />
            <Badge variant="brand">{roleBadgeLabel(auth.roles)}</Badge>
            <Badge variant="neutral">{scopeLabel}</Badge>
          </div>
          <nav
            className="order-3 flex w-full gap-4 overflow-x-auto text-sm font-medium text-ink-600"
            aria-label="Administration navigation"
          >
            {links.map((link) => (
              <Link key={link.href} href={link.href} className="whitespace-nowrap py-1 hover:text-brand-700">
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {!auth.isGlobal && auth.roles.includes("UNIVERSITY_ADMIN") ? (
              <Link href="/university-admin">
                <Button variant="ghost" size="sm">University home</Button>
              </Link>
            ) : null}
            <Link href="/dashboard">
              <Button variant="ghost" size="sm">Student view</Button>
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
