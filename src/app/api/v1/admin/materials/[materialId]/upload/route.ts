import { requireAdminWriteAuth } from "@/lib/auth/context";
import { errors } from "@/lib/validation/errors";
import { handle, ok } from "@/lib/validation/api";
import { uploadMaterialPdf } from "@/modules/learning";
import { MAX_MATERIAL_SIZE_BYTES } from "@/modules/learning/domain/material-rules";

export async function POST(request: Request, context: { params: Promise<{ materialId: string }> }) {
  return handle(async () => {
    const auth = await requireAdminWriteAuth(request);
    const { materialId } = await context.params;
    const contentLength = request.headers.get("content-length");
    if (contentLength) {
      if (!/^\d+$/.test(contentLength)) throw errors.badRequest("Invalid Content-Length header");
      if (Number(contentLength) > MAX_MATERIAL_SIZE_BYTES + 1024 * 1024) {
        throw errors.payloadTooLarge("The PDF upload request is too large");
      }
    }
    const saved = await uploadMaterialPdf(auth, materialId, async () => {
      if (!request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data;")) {
        throw errors.badRequest("A multipart/form-data request is required");
      }
      const formData = await request.formData();
      const file = formData?.get("file");
      if (!(file instanceof File)) throw errors.badRequest("A PDF file field named 'file' is required");
      if (file.size > MAX_MATERIAL_SIZE_BYTES) {
        throw errors.payloadTooLarge("PDF files must be 25 MB or smaller");
      }
      return {
        fileName: file.name,
        mimeType: file.type,
        body: Buffer.from(await file.arrayBuffer()),
      };
    });
    return ok(saved, undefined, 201);
  });
}
