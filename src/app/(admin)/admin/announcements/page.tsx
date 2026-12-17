import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { listAnnouncements, listUniversities } from "@/modules/administration";
import { AnnouncementsClient } from "./announcements-client";

export const metadata: Metadata = { title: "Announcements — Admin" };

export default async function AdminAnnouncementsPage() {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/announcements")}`);
  if (!hasPermission(auth, "academic:read") && !hasPermission(auth, "users:read") && !hasPermission(auth, "settings:write")) {
    redirect("/admin");
  }

  const canListUniversities = hasPermission(auth, "academic:read") || hasPermission(auth, "universities:read");
  const [items, uniRes] = await Promise.all([
    listAnnouncements(auth),
    canListUniversities
      ? listUniversities(auth, { page: 1, limit: 100, status: "all" })
      : Promise.resolve({ items: [] }),
  ]);

  return (
    <AnnouncementsClient
      items={items}
      universities={uniRes.items.map((u) => ({ id: u.id, name: u.name }))}
      isGlobal={auth.isGlobal}
      canCreate={auth.departmentScope === null && (
        hasPermission(auth, "settings:write") ||
        hasPermission(auth, "users:write") ||
        hasPermission(auth, "academic:write")
      )}
    />
  );
}
