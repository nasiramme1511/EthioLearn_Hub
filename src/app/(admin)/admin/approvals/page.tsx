import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthContext, hasPermission } from "@/lib/auth/context";
import { listPendingApprovals } from "@/modules/administration";
import { ApprovalsClient } from "./approvals-client";

export const metadata: Metadata = { title: "Approvals — Admin" };

export default async function AdminApprovalsPage() {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/admin/approvals")}`);
  if (!hasPermission(auth, "questions:review") && !hasPermission(auth, "academic:publish")) {
    redirect("/admin");
  }

  const pending = await listPendingApprovals(auth);

  return (
    <ApprovalsClient
      questions={pending.questions}
      materials={pending.materials}
      canReviewQuestions={hasPermission(auth, "questions:review")}
      canPublishMaterials={hasPermission(auth, "academic:publish")}
    />
  );
}
