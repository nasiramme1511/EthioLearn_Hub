import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import {
  listAdminUsers,
  listDepartments,
  listUniversities,
  userListQuerySchema,
} from "@/modules/administration";
import { AdminUsersClient } from "./users-client";

export const metadata: Metadata = { title: "Users & Roles — Admin" };

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/users")}`);
  if (!hasPermission(auth, "users:read")) redirect("/admin");

  const raw = await searchParams;
  const query = userListQuerySchema.parse({
    page: typeof raw.page === "string" ? raw.page : undefined,
    search: typeof raw.search === "string" ? raw.search : undefined,
    status: typeof raw.status === "string" ? raw.status : undefined,
  });

  const canReadAcademic = hasPermission(auth, "academic:read") || hasPermission(auth, "universities:read");
  const [{ items, total }, uniRes, deptRes] = await Promise.all([
    listAdminUsers(auth, query),
    canReadAcademic
      ? listUniversities(auth, { page: 1, limit: 100, status: "all" })
      : Promise.resolve({ items: [] }),
    hasPermission(auth, "academic:read")
      ? listDepartments(auth, { page: 1, limit: 100, status: "all" })
      : Promise.resolve({ items: [] }),
  ]);

  return (
    <AdminUsersClient
      items={items}
      total={total}
      search={query.search ?? ""}
      status={query.status}
      canWrite={hasPermission(auth, "users:write")}
      isGlobal={auth.isGlobal}
      departmentScoped={auth.departmentScope !== null}
      universities={uniRes.items.map((u) => ({ id: u.id, name: u.name }))}
      departments={deptRes.items.map((department) => ({
        id: department.id,
        universityId: department.universityId,
        name: department.name,
        code: department.code,
      }))}
    />
  );
}
