import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { listManagedPlans } from "@/modules/subscriptions/services/plan-admin-service";
import { PlanEditor } from "./plan-editor";

export const metadata = { title: "Subscription Plans — Admin" };

export default async function AdminPlansPage() {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/plans")}`);
  if (!auth.isGlobal || !hasPermission(auth, "settings:write")) redirect("/admin");
  return <PlanEditor plans={await listManagedPlans(auth)} />;
}
