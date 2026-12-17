import { requireAdminWriteAuth, requireAuth } from "@/lib/auth/context";
import { handle, ok, parseBody } from "@/lib/validation/api";
import { createAnnouncement, createAnnouncementSchema, listAnnouncements } from "@/modules/administration";

export async function GET() {
  return handle(async () => {
    const auth = await requireAuth();
    return ok(await listAnnouncements(auth));
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const body = await parseBody(request, createAnnouncementSchema);
    return ok(await createAnnouncement(auth, body), undefined, 201);
  });
}
