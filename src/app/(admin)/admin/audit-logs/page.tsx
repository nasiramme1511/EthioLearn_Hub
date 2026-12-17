import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { auditLogQuerySchema, listAuditLogs } from "@/modules/administration";

export const metadata: Metadata = { title: "Audit Logs — Admin" };

export default async function AdminAuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/audit-logs")}`);
  if (!hasPermission(auth, "audit:read") || auth.departmentScope !== null) redirect("/admin");

  const raw = await searchParams;
  const query = auditLogQuerySchema.parse({
    page: typeof raw.page === "string" ? raw.page : undefined,
    entityType: typeof raw.entityType === "string" && raw.entityType ? raw.entityType : undefined,
  });

  const { items, total } = await listAuditLogs(auth, query);
  const totalPages = Math.max(1, Math.ceil(total / query.limit));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-ink-950">Audit Logs</h1>
        <p className="mt-1 text-sm text-ink-600">{total} audit events recorded in your scope.</p>
      </header>

      {items.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-sm text-ink-600">No audit events recorded.</CardContent></Card>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="brand">{item.action}</Badge>
                    <Badge variant="neutral">{item.entityType}</Badge>
                    {item.university ? <span className="text-xs text-ink-500">{item.university.shortName ?? item.university.name}</span> : null}
                  </div>
                  <p className="text-ink-950">{item.description}</p>
                </div>
                <div className="text-right text-xs text-ink-600">
                  <p>{item.actor?.email ?? "System"}</p>
                  <p>{new Date(item.createdAt).toLocaleString()}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm text-ink-600">
          <span>Page {query.page} of {totalPages}</span>
          <div className="flex gap-2">
            {query.page > 1 ? (
              <Link href={`/admin/audit-logs?page=${query.page - 1}`}><Button variant="secondary" size="sm">Previous</Button></Link>
            ) : null}
            {query.page < totalPages ? (
              <Link href={`/admin/audit-logs?page=${query.page + 1}`}><Button variant="secondary" size="sm">Next</Button></Link>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
