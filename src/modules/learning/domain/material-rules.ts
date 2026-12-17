import type { MaterialStatus } from "@/generated/prisma/client";
import { errors } from "@/lib/validation/errors";

export const MAX_MATERIAL_SIZE_BYTES = 25 * 1024 * 1024;
export const ALLOWED_MATERIAL_MIME_TYPES = new Set(["application/pdf"]);

export function sanitizeFileName(fileName: string): string {
  const base = fileName.split(/[/\\]/).pop() ?? "document.pdf";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_{2,}/g, "_");
  if (!cleaned.toLowerCase().endsWith(".pdf")) return `${cleaned}.pdf`;
  return cleaned.slice(0, 120);
}

export function validatePdfUpload(input: {
  fileName: string;
  mimeType: string;
  body: Buffer;
}) {
  if (!ALLOWED_MATERIAL_MIME_TYPES.has(input.mimeType)) {
    throw errors.badRequest("Only PDF files (application/pdf) are supported");
  }
  if (input.body.byteLength === 0) {
    throw errors.badRequest("Uploaded file is empty");
  }
  if (input.body.byteLength > MAX_MATERIAL_SIZE_BYTES) {
    throw errors.badRequest("File exceeds the 25 MB maximum size limit");
  }
  const header = input.body.subarray(0, 5).toString("ascii");
  if (header !== "%PDF-") {
    throw errors.badRequest("Uploaded file does not have a valid PDF signature");
  }
  return {
    safeFileName: sanitizeFileName(input.fileName),
    mimeType: "application/pdf",
    sizeBytes: input.body.byteLength,
  };
}

export function buildMaterialStorageKey(
  universityId: string,
  materialId: string,
  version: number,
  safeFileName: string,
) {
  return `universities/${universityId}/materials/${materialId}/v${version}-${safeFileName}`;
}

export function isStudentVisibleMaterial(status: MaterialStatus, deletedAt: Date | null) {
  return status === "PUBLISHED" && deletedAt === null;
}
