import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthContext } from "@/lib/auth/context";
import * as materialRepo from "@/modules/learning/repositories/material-repository";
import * as materialService from "@/modules/learning/services/material-service";
import * as entitlementService from "@/modules/subscriptions/services/entitlement-service";
import { errors } from "@/lib/validation/errors";

describe("materials access control, entitlements, and admin isolation", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks free users from downloading premium PDFs", async () => {
    vi.spyOn(materialRepo, "findPublishedMaterialById").mockResolvedValue({
      id: "mat-1",
      universityId: "u1",
      departmentId: "d1",
      courseId: "c1",
      title: "Premium Textbook",
      description: null,
      type: "TEXTBOOK",
      status: "PUBLISHED",
      category: "EXIT",
      academicYear: 2026,
      isPremium: true,
      createdById: "admin-1",
      approvedById: "admin-1",
      publishedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      university: { id: "u1", name: "AAU", shortName: "AAU" },
      department: { id: "d1", name: "CS", code: "CS" },
      course: { id: "c1", code: "CS101", title: "Intro" },
      files: [
        {
          id: "f1",
          fileName: "book.pdf",
          mimeType: "application/pdf",
          sizeBytes: 100,
          storageKey: "k1",
          checksum: "abc",
          version: 1,
          createdAt: new Date(),
        },
      ],
    });
    vi.spyOn(entitlementService, "assertFeature").mockRejectedValue(
      errors.entitlement("This learning resource is included in Premium."),
    );

    await expect(
      materialService.getMaterialFileForDelivery("mat-1", "free-user", "download"),
    ).rejects.toMatchObject({ status: 403, code: "ENTITLEMENT_REQUIRED" });
  });

  it("hides unpublished materials from students", async () => {
    vi.spyOn(materialRepo, "findPublishedMaterialById").mockResolvedValue(null);
    await expect(materialService.getMaterialDetail("draft-mat", "student-1")).rejects.toMatchObject({
      status: 404,
    });
  });

  it("enforces university/department isolation and publish permission in admin materials", async () => {
    const contentMgr: AuthContext = {
      userId: "cm-1",
      email: "cm@aau.edu.et",
      name: "CM",
      roles: ["CONTENT_MANAGER"],
      permissions: new Set(["academic:read", "materials:write"]),
      universityScope: ["u1"],
      departmentScope: ["d1"],
      isGlobal: false,
      sessionInvalidatedAt: null,
    };

    await expect(
      materialService.createAdminMaterial(contentMgr, {
        universityId: "u2",
        departmentId: "d1",
        title: "Cross-tenant material",
        type: "CHAPTER_NOTES",
        category: "EXIT",
        isPremium: false,
      }),
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      materialService.setAdminMaterialStatus(contentMgr, "mat-1", "PUBLISHED"),
    ).rejects.toMatchObject({ status: 403 });
  });
});
