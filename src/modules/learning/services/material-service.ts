import type { MaterialStatus } from "@/generated/prisma/client";
import type { z } from "zod";
import {
  requireDepartmentScope,
  requirePermission,
  requireUniversityScope,
  type AuthContext,
} from "@/lib/auth/context";
import { getStorageProvider } from "@/lib/storage";
import { errors } from "@/lib/validation/errors";
import { assertFeature, FEATURE_KEYS } from "@/modules/subscriptions/services/entitlement-service";
import {
  buildMaterialStorageKey,
  isStudentVisibleMaterial,
  validatePdfUpload,
} from "../domain/material-rules";
import * as repository from "../repositories/material-repository";
import type {
  adminMaterialQuerySchema,
  createMaterialSchema,
  materialListQuerySchema,
} from "../schemas/material-schemas";

export async function listMaterials(query: z.infer<typeof materialListQuerySchema>) {
  return repository.listPublishedMaterials(query);
}

export async function getMaterialFilterOptions() {
  return repository.getMaterialFilterOptions();
}

export async function getMaterialDetail(materialId: string, userId: string | null) {
  const material = await repository.findPublishedMaterialById(materialId);
  if (!material) throw errors.notFound("Material not found");
  const bookmark = userId ? await repository.findBookmarkForMaterial(userId, material.id) : null;
  return {
    ...material,
    bookmarked: Boolean(bookmark),
  };
}

export async function getMaterialFileForDelivery(
  materialId: string,
  userId: string | null,
  action: "preview" | "download",
) {
  const material = await repository.findPublishedMaterialById(materialId);
  if (!material || !isStudentVisibleMaterial(material.status, material.deletedAt)) {
    throw errors.notFound("Material not found");
  }
  if (material.isPremium) {
    await assertFeature(userId, FEATURE_KEYS.premiumMaterials);
  }
  const file = material.files[0];
  if (!file) throw errors.notFound("No PDF file is attached to this material yet");

  const storage = getStorageProvider();
  const body = await storage.read(file.storageKey);

  if (userId) {
    await repository.recordMaterialRead(userId, material.id, material.universityId, action, file.fileName);
  }

  return {
    fileName: file.fileName,
    mimeType: file.mimeType,
    sizeBytes: file.sizeBytes,
    checksum: file.checksum,
    body,
  };
}

export async function toggleMaterialBookmark(userId: string, materialId: string) {
  const material = await repository.findPublishedMaterialById(materialId);
  if (!material) throw errors.notFound("Material not found");
  return repository.toggleBookmarkForMaterial(userId, material.id, material.universityId);
}

export async function getDownloadHistory(userId: string) {
  return repository.listMaterialDownloadHistory(userId);
}

// --- Admin ---

export async function listAdminMaterials(
  context: AuthContext,
  query: z.infer<typeof adminMaterialQuerySchema>,
) {
  requirePermission(context, "academic:read");
  return repository.listAdminMaterials({
    universityScope: context.universityScope,
    departmentScope: context.departmentScope,
    status: query.status,
    search: query.search,
    page: query.page,
    limit: query.limit,
  });
}

export async function createAdminMaterial(
  context: AuthContext,
  input: z.infer<typeof createMaterialSchema>,
) {
  requirePermission(context, "materials:write");
  requireUniversityScope(context, input.universityId);
  if (input.departmentId) {
    requireDepartmentScope(context, input.universityId, input.departmentId);
  } else if (context.departmentScope !== null) {
    throw errors.forbidden("Department-scoped managers must assign materials to their department");
  }
  return repository.createMaterial(context.userId, input);
}

export async function setAdminMaterialStatus(
  context: AuthContext,
  materialId: string,
  status: MaterialStatus,
) {
  requirePermission(context, "academic:publish");
  const existing = await repository.findAdminMaterialById(materialId);
  if (!existing) throw errors.notFound("Material not found");
  requireDepartmentScope(context, existing.universityId, existing.departmentId);
  return repository.updateMaterialStatus(context.userId, existing.id, existing.universityId, status);
}

export async function uploadMaterialPdf(
  context: AuthContext,
  materialId: string,
  loadInput: () => Promise<{ fileName: string; mimeType: string; body: Buffer }>,
) {
  requirePermission(context, "materials:write");
  const existing = await repository.findAdminMaterialById(materialId);
  if (!existing) throw errors.notFound("Material not found");
  requireDepartmentScope(context, existing.universityId, existing.departmentId);

  const input = await loadInput();
  const validated = validatePdfUpload(input);
  const version = await repository.getNextFileVersion(existing.id);
  const key = buildMaterialStorageKey(existing.universityId, existing.id, version, validated.safeFileName);
  const storage = getStorageProvider();
  const uploaded = await storage.upload({
    key,
    body: input.body,
    contentType: validated.mimeType,
  });

  return repository.createMaterialFileRecord({
    materialId: existing.id,
    fileName: validated.safeFileName,
    mimeType: validated.mimeType,
    sizeBytes: uploaded.sizeBytes,
    storageKey: uploaded.key,
    checksum: uploaded.checksum,
    version,
    uploadedById: context.userId,
  });
}
