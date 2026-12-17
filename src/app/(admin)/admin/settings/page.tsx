import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { listSettings } from "@/modules/administration";
import { SettingsClient } from "./settings-client";

export const metadata: Metadata = { title: "Platform Settings — Admin" };

export default async function AdminSettingsPage() {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/settings")}`);
  if (!hasPermission(auth, "settings:write") || !auth.isGlobal) redirect("/admin");

  const items = await listSettings(auth);
  return <SettingsClient items={items} />;
}
