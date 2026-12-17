import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { adminListQuerySchema, listUniversities } from "@/modules/administration";
import { UniversitiesClient } from "./universities-client";

export const metadata: Metadata = { title: "Universities — Admin" };

export default async function UniversitiesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/universities")}`);
  if (!hasPermission(auth, "academic:read") && !hasPermission(auth, "universities:read")) redirect("/dashboard");

  const raw = await searchParams;
  const query = adminListQuerySchema.parse({
    page: typeof raw.page === "string" ? raw.page : undefined,
    search: typeof raw.search === "string" ? raw.search : undefined,
    status: typeof raw.status === "string" ? raw.status : undefined,
  });
  const { items, total } = await listUniversities(auth, query);

  return (
    <UniversitiesClient
      initialItems={items}
      total={total}
      page={query.page}
      totalPages={Math.max(1, Math.ceil(total / query.limit))}
      search={query.search ?? ""}
      status={query.status}
      canCreate={hasPermission(auth, "universities:write") && auth.isGlobal}
      canEdit={hasPermission(auth, "universities:write")}
    />
  );
}
