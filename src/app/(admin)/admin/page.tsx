import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canAccessAdminWorkspace, getAuthContext, hasPermission } from "@/lib/auth/context";
import {
  getAdminOverview,
  getAdminReport,
  listPendingApprovals,
} from "@/modules/administration";

export const metadata: Metadata = {
  title: "Administration Workspace",
};

function workspaceTitle(roles: string[]) {
  if (roles.includes("SUPER_ADMIN")) return "Super Administrator Workspace";
  if (roles.includes("ADMIN")) return "Platform Administrator Workspace";
  if (roles.includes("UNIVERSITY_ADMIN")) return "University Administrator Workspace";
  if (roles.includes("DEPARTMENT_ADMIN")) return "Department Administrator Workspace";
  if (roles.includes("CONTENT_MANAGER")) return "Content Manager Workspace";
  if (roles.includes("QUESTION_REVIEWER") || roles.includes("EXAM_MANAGER")) {
    return "Exam Moderator Workspace";
  }
  return "Support Workspace";
}

export default async function AdminOverviewPage() {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin")}`);
  if (!canAccessAdminWorkspace(auth)) redirect("/dashboard");

  const canReadAcademic = hasPermission(auth, "academic:read") || hasPermission(auth, "universities:read");
  const canReadReports = hasPermission(auth, "analytics:read");
  const canReadApprovals = hasPermission(auth, "questions:review") || hasPermission(auth, "academic:publish");
  const [overview, report, approvals] = await Promise.all([
    canReadAcademic ? getAdminOverview(auth) : Promise.resolve(null),
    canReadReports ? getAdminReport(auth) : Promise.resolve(null),
    canReadApprovals ? listPendingApprovals(auth) : Promise.resolve(null),
  ]);
  const canReadExams = hasPermission(auth, "exams:read") || hasPermission(auth, "questions:read");
  const workspaceLinks = [
    { href: "/admin/users", label: "Users & roles", visible: hasPermission(auth, "users:read") },
    { href: "/admin/universities", label: "Universities", visible: hasPermission(auth, "universities:read") || hasPermission(auth, "academic:read") },
    { href: "/admin/colleges", label: "Colleges", visible: hasPermission(auth, "academic:read") && auth.departmentScope === null },
    { href: "/admin/departments", label: "Departments", visible: hasPermission(auth, "academic:read") },
    { href: "/admin/programs", label: "Programs", visible: hasPermission(auth, "academic:read") },
    { href: "/admin/courses", label: "Courses", visible: hasPermission(auth, "academic:read") },
    { href: "/admin/topics", label: "Topics", visible: hasPermission(auth, "academic:read") },
    { href: "/admin/exams", label: "Examinations", visible: canReadExams },
    { href: "/admin/questions", label: "Question bank", visible: hasPermission(auth, "questions:read") },
    { href: "/admin/materials", label: "Learning materials", visible: hasPermission(auth, "academic:read") || hasPermission(auth, "materials:write") },
    { href: "/admin/approvals", label: "Content approvals", visible: canReadApprovals },
    { href: "/admin/announcements", label: "Announcements", visible: hasPermission(auth, "users:read") || hasPermission(auth, "academic:read") || hasPermission(auth, "settings:write") },
    { href: "/admin/reports", label: "Reports", visible: canReadReports },
    { href: "/admin/audit-logs", label: "Audit logs", visible: hasPermission(auth, "audit:read") && auth.departmentScope === null },
    { href: "/admin/settings", label: "Platform settings", visible: hasPermission(auth, "settings:write") && auth.isGlobal },
  ].filter((link) => link.visible);

  const totalByStatus = (rows: Array<{ count: number }>) => rows.reduce((total, row) => total + row.count, 0);

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-ink-950">{workspaceTitle(auth.roles)}</h1>
        <p className="mt-1 text-sm text-ink-600">
          Manage only the people, academic records, and content permitted by your assigned role and scope.
        </p>
      </header>

      {overview ? (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-ink-700">Academic structure</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(overview.counts).map(([label, value]) => (
              <Card key={label}>
                <CardContent className="p-5">
                  <p className="text-xs font-medium capitalize text-ink-600">{label}</p>
                  <p className="mt-2 text-2xl font-bold text-ink-950">{value}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      {report ? (
        <section>
          <h2 className="mb-3 text-sm font-semibold text-ink-700">Operational statistics</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Users", value: totalByStatus(report.usersByStatus) },
              { label: "Examinations", value: totalByStatus(report.examsByStatus) },
              { label: "Questions", value: totalByStatus(report.questionsByStatus) },
              { label: "Learning materials", value: totalByStatus(report.materialsByStatus) },
              { label: "Completed submissions", value: report.results.totalCompleted },
              {
                label: "Average exam score",
                value: report.results.averagePercentage === null ? "—" : `${report.results.averagePercentage.toFixed(1)}%`,
              },
            ].map((item) => (
              <Card key={item.label}>
                <CardContent className="p-5">
                  <p className="text-xs font-medium text-ink-600">{item.label}</p>
                  <p className="mt-2 text-2xl font-bold text-ink-950">{item.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      {approvals ? (
        <Card>
          <CardHeader><CardTitle className="text-base">Pending content decisions</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-6 text-sm">
            {hasPermission(auth, "questions:review") ? (
              <p><span className="font-semibold">{approvals.questions.length}</span> questions awaiting review</p>
            ) : null}
            {hasPermission(auth, "academic:publish") ? (
              <p><span className="font-semibold">{approvals.materials.length}</span> materials awaiting approval</p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <section>
        <h2 className="mb-3 text-sm font-semibold text-ink-700">Workspace actions</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {workspaceLinks.map((item) => (
            <Link key={item.href} href={item.href}>
              <Card className="h-full transition-shadow hover:shadow-md">
                <CardContent className="flex items-center justify-between gap-3 p-5">
                  <span className="font-medium text-ink-950">{item.label}</span>
                  <span aria-hidden="true" className="text-brand-700">→</span>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {overview && auth.departmentScope === null && hasPermission(auth, "audit:read") ? (
        <Card>
          <CardHeader><CardTitle className="text-base">Recent administrative activity</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {overview.recentAudit.length === 0 ? (
              <p className="text-sm text-ink-600">No audit events recorded in your scope yet.</p>
            ) : overview.recentAudit.map((entry) => (
              <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e2ece6] p-3 text-sm">
                <div>
                  <p className="font-medium text-ink-950">{entry.action} · {entry.entityType}</p>
                  <p className="text-ink-700">{entry.description}</p>
                </div>
                <div className="text-right text-xs text-ink-600">
                  <p>{entry.actor?.email ?? "System"}</p>
                  <p>{new Date(entry.createdAt).toLocaleString()}</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
