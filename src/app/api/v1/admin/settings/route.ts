import { requireAdminWriteAuth, requireAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { listSettings, upsertSetting, upsertSettingSchema } from "@/modules/administration";

export async function GET() {
  return handle(async () => {
    const auth = await requireAuth();
    return ok(await listSettings(auth));
  });
}

export async function PUT(request: Request) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const body = await parseBody(request, upsertSettingSchema);
    return ok(await upsertSetting(auth, body));
  });
}
