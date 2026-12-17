import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { listCourses, listDepartments, listUniversities } from "@/modules/administration";
import { adminMaterialQuerySchema, listAdminMaterials } from "@/modules/learning";
import { AdminMaterialsClient } from "./materials-client";

export const metadata: Metadata = { title: "Study Materials — Admin" };

export default async function AdminMaterialsPage() {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/materials")}`);
  if (!hasPermission(auth, "academic:read") && !hasPermission(auth, "materials:write")) {
    redirect("/dashboard");
  }

  const query = adminMaterialQuerySchema.parse({});
  const [{ items }, uniRes, deptRes, courseRes] = await Promise.all([
    listAdminMaterials(auth, query),
    listUniversities(auth, { page: 1, limit: 100, status: "all" }),
    listDepartments(auth, { page: 1, limit: 100, status: "all" }),
    listCourses(auth, { page: 1, limit: 100, status: "all" }),
  ]);

  return (
    <AdminMaterialsClient
      items={items}
      universities={uniRes.items.map((u) => ({ id: u.id, name: u.name }))}
      departments={deptRes.items.map((d) => ({ id: d.id, universityId: d.universityId, code: d.code, name: d.name }))}
      courses={courseRes.items.map((c) => ({
        id: c.id,
        universityId: c.universityId,
        departmentId: c.department?.id ?? null,
        code: c.code,
        title: c.title,
      }))}
      canWrite={hasPermission(auth, "materials:write")}
      canPublish={hasPermission(auth, "academic:publish")}
    />
  );
}
