import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, CheckSquare, FileBarChart2, Megaphone, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { canAccessAdminWorkspace, getAuthContext } from "@/lib/auth/context";
import { getAdminOverview, getAdminReport } from "@/modules/administration";

export const metadata: Metadata = {
  title: "University Administration",
};

export default async function UniversityAdminWorkspacePage() {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/university-admin")}`);
  if (!canAccessAdminWorkspace(auth)) redirect("/dashboard");

  const [overview, report] = await Promise.all([getAdminOverview(auth), getAdminReport(auth)]);

  return (
    <div className="min-h-screen bg-[#f7faf8] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-ink-950">University Administration Workspace</h1>
              <Badge variant="brand">
                {auth.isGlobal ? "Global Admin" : `Scoped (${auth.universityScope?.length ?? 0} univ)`}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-ink-600">
              Manage your university&apos;s academic structure, staff, approvals, announcements, and reports.
            </p>
          </div>
          <Link href="/admin">
            <Button>Full Admin Console</Button>
          </Link>
        </header>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card><CardContent className="p-5"><p className="text-xs text-ink-600">Colleges</p><p className="mt-2 text-2xl font-bold">{overview.counts.colleges}</p></CardContent></Card>
          <Card><CardContent className="p-5"><p className="text-xs text-ink-600">Departments</p><p className="mt-2 text-2xl font-bold">{overview.counts.departments}</p></CardContent></Card>
          <Card><CardContent className="p-5"><p className="text-xs text-ink-600">Courses</p><p className="mt-2 text-2xl font-bold">{overview.counts.courses}</p></CardContent></Card>
          <Card><CardContent className="p-5"><p className="text-xs text-ink-600">Completed exams</p><p className="mt-2 text-2xl font-bold">{report.results.totalCompleted}</p></CardContent></Card>
        </section>

        <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Link href="/admin/universities"><Card className="hover:shadow-md"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Building2 className="h-4 w-4 text-brand-700" />University & Colleges</CardTitle></CardHeader><CardContent className="text-sm text-ink-600">Manage university profile, colleges, and departments.</CardContent></Card></Link>
          <Link href="/admin/users"><Card className="hover:shadow-md"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4 text-brand-700" />Users & Staff Roles</CardTitle></CardHeader><CardContent className="text-sm text-ink-600">Manage university users and department staff roles.</CardContent></Card></Link>
          <Link href="/admin/approvals"><Card className="hover:shadow-md"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><CheckSquare className="h-4 w-4 text-brand-700" />Content Approvals</CardTitle></CardHeader><CardContent className="text-sm text-ink-600">Review pending questions and study materials.</CardContent></Card></Link>
          <Link href="/admin/announcements"><Card className="hover:shadow-md"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Megaphone className="h-4 w-4 text-brand-700" />Announcements</CardTitle></CardHeader><CardContent className="text-sm text-ink-600">Broadcast notices to students in your university.</CardContent></Card></Link>
          <Link href="/admin/reports"><Card className="hover:shadow-md"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><FileBarChart2 className="h-4 w-4 text-brand-700" />Reports</CardTitle></CardHeader><CardContent className="text-sm text-ink-600">View real examination, question, and user metrics.</CardContent></Card></Link>
        </section>
      </div>
    </div>
  );
}
