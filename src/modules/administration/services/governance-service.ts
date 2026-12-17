import type { z } from "zod";
import {
  hasPermission,
  requireDepartmentScope,
  requirePermission,
  requireUniversityScope,
  type AuthContext,
} from "@/lib/auth/context";
import { errors } from "@/lib/validation/errors";
import { setAdminMaterialStatus } from "@/modules/learning/services/material-service";
import { reviewQuestion } from "@/modules/questions/services/question-admin-service";
import * as academicRepository from "../repositories/academic-admin-repository";
import * as repository from "../repositories/governance-repository";
import type {
  approvalDecisionSchema,
  assignUserRoleSchema,
  auditLogQuerySchema,
  createAnnouncementSchema,
  upsertSettingSchema,
  userListQuerySchema,
} from "../schemas/governance-schemas";

const GLOBAL_ONLY_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT"]);

export async function listAdminUsers(context: AuthContext, query: z.infer<typeof userListQuerySchema>) {
  requirePermission(context, "users:read");
  return repository.listUsers({
    universityScope: context.universityScope,
    departmentScope: context.departmentScope,
    search: query.search,
    status: query.status,
    roleKey: query.roleKey,
    page: query.page,
    limit: query.limit,
  });
}

export async function updateAdminUserStatus(
  context: AuthContext,
  targetUserId: string,
  status: "ACTIVE" | "SUSPENDED",
) {
  requirePermission(context, "users:write");
  if (context.userId === targetUserId) {
    throw errors.forbidden("You cannot suspend or alter your own account status");
  }
  const target = await repository.findUserForAdmin(targetUserId);
  if (!target) throw errors.notFound("User not found");

  const targetIsGlobal = target.roles.some((r) => r.role.isGlobal);
  if (targetIsGlobal && !context.isGlobal) {
    throw errors.forbidden("Only central administrators can manage global administrator accounts");
  }
  const targetDepartments = [
    ...target.roles.map((role) => role.departmentId).filter((id): id is string => Boolean(id)),
    ...target.enrollments.map((enrollment) => enrollment.departmentId).filter((id): id is string => Boolean(id)),
  ];
  if (
    context.departmentScope !== null &&
    (targetDepartments.length === 0 || !targetDepartments.every((id) => context.departmentScope!.includes(id)))
  ) {
    throw errors.forbidden("This user is outside your department scope");
  }
  if (context.universityScope !== null) {
    const targetUniIds = new Set<string>([
      ...(target.universityId ? [target.universityId] : []),
      ...target.roles.map((r) => r.universityId).filter((id): id is string => Boolean(id)),
      ...target.enrollments.map((enrollment) => enrollment.universityId),
    ]);
    const inScope = targetUniIds.size > 0 && Array.from(targetUniIds).every((id) => context.universityScope!.includes(id));
    if (!inScope) throw errors.forbidden("This user is outside your university scope");
  }

  const auditUniversityId =
    target.universityId ??
    target.roles.find((role) => role.universityId)?.universityId ??
    target.enrollments[0]?.universityId ??
    null;
  return repository.updateUserStatus(context.userId, targetUserId, status, auditUniversityId);
}

export async function assignAdminUserRole(
  context: AuthContext,
  targetUserId: string,
  input: z.infer<typeof assignUserRoleSchema>,
) {
  requirePermission(context, "users:write");
  if (context.userId === targetUserId && !context.isGlobal) {
    throw errors.forbidden("You cannot modify your own roles");
  }
  if (GLOBAL_ONLY_ROLES.has(input.roleKey) && !context.isGlobal) {
    throw errors.forbidden(`Only central administrators can assign ${input.roleKey}`);
  }
  if (context.departmentScope !== null && input.roleKey === "UNIVERSITY_ADMIN") {
    throw errors.forbidden("Department administrators cannot assign university administrator roles");
  }
  if (input.roleKey === "SUPER_ADMIN" && !context.roles.includes("SUPER_ADMIN")) {
    throw errors.forbidden("Only SUPER_ADMIN can assign SUPER_ADMIN");
  }

  const universityId = GLOBAL_ONLY_ROLES.has(input.roleKey) ? null : (input.universityId ?? null);
  const departmentId = input.departmentId ?? null;
  if ((GLOBAL_ONLY_ROLES.has(input.roleKey) || input.roleKey === "STUDENT") && departmentId) {
    throw errors.badRequest(`${input.roleKey} roles cannot be assigned to a department`);
  }
  if (input.roleKey === "UNIVERSITY_ADMIN" && departmentId) {
    throw errors.badRequest("University administrator roles cannot be department-scoped");
  }
  if (input.roleKey === "STUDENT" && context.universityScope !== null && !universityId) {
    throw errors.badRequest("Scoped administrators must select a university for student roles");
  }
  if (input.roleKey === "DEPARTMENT_ADMIN" && !departmentId) {
    throw errors.badRequest("Department administrator roles require a departmentId");
  }

  if (!GLOBAL_ONLY_ROLES.has(input.roleKey) && input.roleKey !== "STUDENT") {
    if (!universityId) {
      throw errors.badRequest("Scoped administrative roles require a universityId");
    }
    requireUniversityScope(context, universityId);
    if (departmentId) {
      requireDepartmentScope(context, universityId, departmentId);
      const department = await academicRepository.findDepartmentById(departmentId);
      if (!department || department.universityId !== universityId) {
        throw errors.badRequest("The selected department does not belong to the selected university");
      }
    } else if (context.departmentScope !== null) {
      throw errors.forbidden("Department-scoped administrators cannot assign university-wide roles");
    }
  } else if (context.universityScope !== null && universityId) {
    requireUniversityScope(context, universityId);
  }

  const target = await repository.findUserForAdmin(targetUserId);
  if (!target) throw errors.notFound("User not found");
  if (target.roles.some((role) => role.role.isGlobal) && !context.isGlobal) {
    throw errors.forbidden("Only central administrators can manage global administrator accounts");
  }
  if (context.departmentScope !== null) {
    const targetDepartments = [
      ...target.roles.map((role) => role.departmentId).filter((id): id is string => Boolean(id)),
      ...target.enrollments.map((enrollment) => enrollment.departmentId).filter((id): id is string => Boolean(id)),
    ];
    if (
      targetDepartments.length === 0 ||
      !targetDepartments.every((id) => context.departmentScope!.includes(id))
    ) {
      throw errors.forbidden("This user is outside your department scope");
    }
  }
  if (context.universityScope !== null) {
    const targetUniversities = [
      ...(target.universityId ? [target.universityId] : []),
      ...target.roles.map((role) => role.universityId).filter((id): id is string => Boolean(id)),
      ...target.enrollments.map((enrollment) => enrollment.universityId),
    ];
    if (
      targetUniversities.length === 0 ||
      !targetUniversities.every((id) => context.universityScope!.includes(id))
    ) {
      throw errors.forbidden("This user is outside your university scope");
    }
  }

  return repository.assignRoleToUser({
    actorId: context.userId,
    targetUserId: target.id,
    targetEmail: target.email,
    roleKey: input.roleKey,
    universityId,
    departmentId,
  });
}

export async function revokeAdminUserRole(context: AuthContext, userRoleId: string) {
  requirePermission(context, "users:write");
  const roleRecord = await repository.findUserRoleById(userRoleId);
  if (!roleRecord) throw errors.notFound("Role assignment not found");

  if (roleRecord.userId === context.userId && !context.isGlobal) {
    throw errors.forbidden("You cannot revoke your own roles");
  }
  if (GLOBAL_ONLY_ROLES.has(roleRecord.role.key) && !context.isGlobal) {
    throw errors.forbidden("Only central administrators can revoke global roles");
  }
  if (context.departmentScope !== null) {
    if (!roleRecord.universityId || !roleRecord.departmentId) {
      throw errors.forbidden("Department administrators can only revoke department-scoped roles");
    }
    requireDepartmentScope(context, roleRecord.universityId, roleRecord.departmentId);
  } else if (roleRecord.universityId) {
    requireUniversityScope(context, roleRecord.universityId);
  } else if (context.universityScope !== null) {
    throw errors.forbidden("This role assignment is outside your university scope");
  }

  return repository.revokeUserRole(
    context.userId,
    userRoleId,
    roleRecord.universityId,
    `Revoked ${roleRecord.role.key} from ${roleRecord.user.email}`,
  );
}

export async function listPendingApprovals(context: AuthContext) {
  const includeQuestions = hasPermission(context, "questions:review");
  const includeMaterials = hasPermission(context, "academic:publish");
  if (!includeQuestions && !includeMaterials) {
    throw errors.forbidden("Missing approval permissions");
  }
  return repository.listPendingApprovals(context.universityScope, context.departmentScope, {
    questions: includeQuestions,
    materials: includeMaterials,
  });
}

export async function decideApproval(
  context: AuthContext,
  input: z.infer<typeof approvalDecisionSchema>,
) {
  if (input.entityType === "question") {
    return reviewQuestion(context, input.entityId, {
      decision: input.decision === "APPROVE" ? "APPROVE" : "REJECT",
      comment: input.comment,
    });
  }
  return setAdminMaterialStatus(
    context,
    input.entityId,
    input.decision === "APPROVE" ? "PUBLISHED" : "REJECTED",
  );
}

export async function listAnnouncements(context: AuthContext) {
  if (
    !hasPermission(context, "academic:read") &&
    !hasPermission(context, "users:read") &&
    !hasPermission(context, "settings:write")
  ) {
    throw errors.forbidden("Missing permission to view announcements");
  }
  return repository.listAnnouncements(context.universityScope);
}

export async function createAnnouncement(
  context: AuthContext,
  input: z.infer<typeof createAnnouncementSchema>,
) {
  if (!input.universityId) {
    requirePermission(context, "settings:write");
    if (!context.isGlobal) {
      throw errors.forbidden("Only central administrators can publish platform-wide announcements");
    }
  } else {
    if (context.departmentScope !== null) {
      throw errors.forbidden("Department administrators cannot publish university-wide announcements");
    }
    if (!hasPermission(context, "users:write") && !hasPermission(context, "academic:write")) {
      throw errors.forbidden("Missing permission to publish university announcements");
    }
    requireUniversityScope(context, input.universityId);
  }

  return repository.broadcastAnnouncement({
    actorId: context.userId,
    title: input.title,
    body: input.body,
    type: input.type,
    universityId: input.universityId ?? null,
  });
}

export async function listSettings(context: AuthContext) {
  requirePermission(context, "settings:write");
  if (!context.isGlobal) throw errors.forbidden("Platform settings are restricted to central administrators");
  return repository.listPlatformSettings();
}

export async function upsertSetting(
  context: AuthContext,
  input: z.infer<typeof upsertSettingSchema>,
) {
  requirePermission(context, "settings:write");
  if (!context.isGlobal) throw errors.forbidden("Platform settings are restricted to central administrators");
  return repository.upsertPlatformSetting(context.userId, input);
}

export async function listAuditLogs(context: AuthContext, query: z.infer<typeof auditLogQuerySchema>) {
  requirePermission(context, "audit:read");
  if (context.departmentScope !== null) {
    throw errors.forbidden("Audit logs are not available to department-scoped administrators");
  }
  if (query.universityId) requireUniversityScope(context, query.universityId);
  return repository.listAuditLogs({
    universityScope: context.universityScope,
    universityId: query.universityId,
    entityType: query.entityType,
    page: query.page,
    limit: query.limit,
  });
}

export async function getAdminReport(context: AuthContext) {
  if (!hasPermission(context, "analytics:read")) {
    throw errors.forbidden("Missing permission: analytics:read");
  }
  return repository.getGovernanceReport(context.universityScope, context.departmentScope);
}
