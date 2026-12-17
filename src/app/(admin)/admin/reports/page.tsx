import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { getAdminReport } from "@/modules/administration";

export const metadata: Metadata = { title: "Reports — Admin" };

export default async function AdminReportsPage() {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/reports")}`);
  if (!hasPermission(auth, "analytics:read")) redirect("/admin");

  const report = await getAdminReport(auth);

  const sections = [
    { title: "Users by status", rows: report.usersByStatus },
    { title: "Examinations by status", rows: report.examsByStatus },
    { title: "Questions by status", rows: report.questionsByStatus },
    { title: "Study materials by status", rows: report.materialsByStatus },
  ];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-ink-950">Administrative Reports</h1>
        <p className="mt-1 text-sm text-ink-600">Real database counts and examination performance within your scope.</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-ink-600">Completed exam submissions</p>
            <p className="mt-2 text-2xl font-bold text-ink-950">{report.results.totalCompleted}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-ink-600">Average exam score</p>
            <p className="mt-2 text-2xl font-bold text-ink-950">
              {report.results.averagePercentage !== null ? `${report.results.averagePercentage.toFixed(1)}%` : "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {sections.map((section) => (
          <Card key={section.title}>
            <CardHeader><CardTitle className="text-base">{section.title}</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {section.rows.length === 0 ? (
                <p className="text-sm text-ink-600">No records in scope.</p>
              ) : section.rows.map((row) => (
                <div key={row.status} className="flex items-center justify-between rounded-lg border border-[#e2ece6] px-3 py-2 text-sm">
                  <Badge variant="neutral">{row.status}</Badge>
                  <span className="font-bold text-ink-950">{row.count}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
