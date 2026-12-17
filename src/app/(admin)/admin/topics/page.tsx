import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { adminListQuerySchema, listCourses, listTopics } from "@/modules/administration";
import { TopicsClient } from "./topics-client";

export const metadata: Metadata = { title: "Topics — Admin" };

export default async function TopicsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/topics")}`);
  if (!hasPermission(auth, "academic:read")) redirect("/dashboard");

  const raw = await searchParams;
  const query = adminListQuerySchema.parse({
    page: typeof raw.page === "string" ? raw.page : undefined,
    search: typeof raw.search === "string" ? raw.search : undefined,
    status: typeof raw.status === "string" ? raw.status : undefined,
    courseId: typeof raw.courseId === "string" && raw.courseId ? raw.courseId : undefined,
  });

  const [{ items, total }, courseRes] = await Promise.all([
    listTopics(auth, query),
    listCourses(auth, { page: 1, limit: 100, status: "all" }),
  ]);

  return (
    <TopicsClient
      items={items}
      courses={courseRes.items.map((c) => ({ id: c.id, code: c.code, title: c.title }))}
      total={total}
      page={query.page}
      totalPages={Math.max(1, Math.ceil(total / query.limit))}
      search={query.search ?? ""}
      status={query.status}
      courseId={query.courseId ?? ""}
      canWrite={hasPermission(auth, "academic:write")}
      canPublish={hasPermission(auth, "academic:publish")}
    />
  );
}
