import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { adminListQuerySchema, listColleges, listDepartments } from "@/modules/administration";
import { DepartmentsClient } from "./departments-client";

export const metadata: Metadata = { title: "Departments — Admin" };

export default async function DepartmentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/departments")}`);
  if (!hasPermission(auth, "academic:read")) redirect("/dashboard");

  const raw = await searchParams;
  const query = adminListQuerySchema.parse({
    page: typeof raw.page === "string" ? raw.page : undefined,
    search: typeof raw.search === "string" ? raw.search : undefined,
    status: typeof raw.status === "string" ? raw.status : undefined,
    collegeId: typeof raw.collegeId === "string" && raw.collegeId ? raw.collegeId : undefined,
  });

  const [{ items, total }, collegeRes] = await Promise.all([
    listDepartments(auth, query),
    listColleges(auth, { page: 1, limit: 100, status: "all" }),
  ]);

  return (
    <DepartmentsClient
      items={items}
      colleges={collegeRes.items.map((c) => ({
        id: c.id,
        universityId: c.universityId,
        name: c.name,
        code: c.code,
        universityName: c.university.name,
      }))}
      total={total}
      page={query.page}
      totalPages={Math.max(1, Math.ceil(total / query.limit))}
      search={query.search ?? ""}
      status={query.status}
      collegeId={query.collegeId ?? ""}
      canCreate={hasPermission(auth, "academic:write") && auth.departmentScope === null}
      canPublish={hasPermission(auth, "academic:publish")}
    />
  );
}
