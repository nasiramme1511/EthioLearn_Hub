import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { adminListQuerySchema, listCourses, listDepartments } from "@/modules/administration";
import { CoursesClient } from "./courses-client";

export const metadata: Metadata = { title: "Courses — Admin" };

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/courses")}`);
  if (!hasPermission(auth, "academic:read")) redirect("/dashboard");

  const raw = await searchParams;
  const query = adminListQuerySchema.parse({
    page: typeof raw.page === "string" ? raw.page : undefined,
    search: typeof raw.search === "string" ? raw.search : undefined,
    status: typeof raw.status === "string" ? raw.status : undefined,
    departmentId: typeof raw.departmentId === "string" && raw.departmentId ? raw.departmentId : undefined,
    category: typeof raw.category === "string" && raw.category ? raw.category : undefined,
  });

  const [{ items, total }, deptRes] = await Promise.all([
    listCourses(auth, query),
    listDepartments(auth, { page: 1, limit: 100, status: "all" }),
  ]);

  return (
    <CoursesClient
      items={items}
      departments={deptRes.items.map((d) => ({
        id: d.id,
        universityId: d.universityId,
        name: d.name,
        code: d.code,
        universityName: d.university.name,
      }))}
      total={total}
      page={query.page}
      totalPages={Math.max(1, Math.ceil(total / query.limit))}
      search={query.search ?? ""}
      status={query.status}
      departmentId={query.departmentId ?? ""}
      category={query.category ?? ""}
      canWrite={hasPermission(auth, "academic:write")}
      canPublish={hasPermission(auth, "academic:publish")}
    />
  );
}
