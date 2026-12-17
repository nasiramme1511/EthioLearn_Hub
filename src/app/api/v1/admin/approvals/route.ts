import { requireAdminWriteAuth, requireAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { approvalDecisionSchema, decideApproval, listPendingApprovals } from "@/modules/administration";

export async function GET() {
  return handle(async () => {
    const auth = await requireAuth();
    return ok(await listPendingApprovals(auth));
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const body = await parseBody(request, approvalDecisionSchema);
    return ok(await decideApproval(auth, body));
  });
}
