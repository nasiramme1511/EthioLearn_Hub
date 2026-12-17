import { NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth/context";
import { clientKey, rateLimit } from "@/lib/cache/rate-limit";
import { fail } from "@/lib/validation/api";
import { errors } from "@/lib/validation/errors";
import { getMaterialFileForDelivery } from "@/modules/learning";

export async function GET(request: Request, context: { params: Promise<{ materialId: string }> }) {
  try {
    const auth = await getAuthContext();
    const ipLimit = await rateLimit(`material-delivery:${await clientKey(request)}`, 30, 60);
    if (!ipLimit.allowed) throw errors.rateLimited();
    if (auth) {
      const userLimit = await rateLimit(`material-delivery:user:${auth.userId}`, 60, 60);
      if (!userLimit.allowed) throw errors.rateLimited();
    }
    const { materialId } = await context.params;
    const url = new URL(request.url);
    const disposition = url.searchParams.get("disposition") === "inline" ? "inline" : "attachment";
    const action = disposition === "inline" ? "preview" : "download";
    const file = await getMaterialFileForDelivery(materialId, auth?.userId ?? null, action);

    return new NextResponse(new Uint8Array(file.body), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Length": String(file.sizeBytes),
        "Content-Disposition": `${disposition}; filename="${file.fileName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error) {
    return fail(error);
  }
}
