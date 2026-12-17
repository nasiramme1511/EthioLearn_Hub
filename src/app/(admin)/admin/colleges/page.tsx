import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { adminListQuerySchema, listColleges, listUniversities } from "@/modules/administration";
import { CollegesClient } from "./colleges-client";

export const metadata: Metadata = { title: "Colleges — Admin" };

export default async function CollegesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/colleges")}`);
  if (!hasPermission(auth, "academic:read")) redirect("/dashboard");

  const raw = await searchParams;
  const query = adminListQuerySchema.parse({
    page: typeof raw.page === "string" ? raw.page : undefined,
    search: typeof raw.search === "string" ? raw.search : undefined,
    status: typeof raw.status === "string" ? raw.status : undefined,
    universityId: typeof raw.universityId === "string" && raw.universityId ? raw.universityId : undefined,
  });

  const [{ items, total }, uniRes] = await Promise.all([
    listColleges(auth, query),
    listUniversities(auth, { page: 1, limit: 100, status: "all" }),
  ]);

  return (
    <CollegesClient
      items={items}
      universities={uniRes.items.map((u) => ({ id: u.id, name: u.name }))}
      total={total}
      page={query.page}
      totalPages={Math.max(1, Math.ceil(total / query.limit))}
      search={query.search ?? ""}
      status={query.status}
      universityId={query.universityId ?? ""}
      canWrite={hasPermission(auth, "academic:write") && auth.departmentScope === null}
    />
  );
}
