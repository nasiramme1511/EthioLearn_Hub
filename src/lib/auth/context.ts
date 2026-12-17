import { auth } from "@/auth";
import { enforceRateLimit } from "@/lib/cache/rate-limit";
import { prisma } from "@/lib/db/prisma";
import { errors } from "@/lib/validation/errors";
import type { RoleKey } from "@/generated/prisma/client";

export interface AuthContext {
  userId: string;
  email: string;
  name: string | null;
  roles: RoleKey[];
  permissions: Set<string>;
  /** null means global scope; otherwise only these university ids may be accessed. */
  universityScope: string[] | null;
  /** null means all departments within universityScope; otherwise only these department ids may be accessed. */
  departmentScope: string[] | null;
  isGlobal: boolean;
  sessionInvalidatedAt: Date | null;
}

export async function getAuthContext(): Promise<AuthContext | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      roles: {
        include: { role: { include: { permissions: { include: { permission: true } } } } },
      },
    },
  });

  if (!user || user.status !== "ACTIVE" || user.deletedAt) return null;
  const currentInvalidation = user.sessionInvalidatedAt?.getTime() ?? 0;
  if (currentInvalidation > (session.invalidBefore ?? 0)) return null;

  const roles = user.roles.map((assignment) => assignment.role.key);
  const isGlobal = user.roles.some((assignment) => assignment.role.isGlobal);
  const permissions = new Set(
    user.roles.flatMap((assignment) => assignment.role.permissions.map((link) => link.permission.key)),
  );
  const universityScope = isGlobal
    ? null
    : Array.from(new Set(user.roles.map((assignment) => assignment.universityId).filter((id): id is string => Boolean(id))));
  const hasUniversityWideRole =
    isGlobal || user.roles.some((assignment) => Boolean(assignment.universityId) && !assignment.departmentId);
  const departmentScope = hasUniversityWideRole
    ? null
    : Array.from(new Set(user.roles.map((assignment) => assignment.departmentId).filter((id): id is string => Boolean(id))));

  return {
    userId: user.id,
    email: user.email,
    name: user.name,
    roles,
    permissions,
    universityScope,
    departmentScope,
    isGlobal,
    sessionInvalidatedAt: user.sessionInvalidatedAt,
  };
}

export async function requireAuth(): Promise<AuthContext> {
  const context = await getAuthContext();
  if (!context) throw errors.unauthorized();
  return context;
}

export async function requireAdminWriteAuth(request: Request): Promise<AuthContext> {
  const context = await requireAuth();
  await enforceRateLimit(request, "admin-mutation", context.userId, 120, 60);
  return context;
}

export function hasPermission(context: AuthContext, permission: string) {
  return context.permissions.has(permission) || context.roles.includes("SUPER_ADMIN");
}

export function requirePermission(context: AuthContext, permission: string) {
  if (!hasPermission(context, permission)) throw errors.forbidden(`Missing permission: ${permission}`);
}

export function requireUniversityScope(context: AuthContext, universityId: string) {
  if (context.universityScope === null) return;
  if (!context.universityScope.includes(universityId)) {
    throw errors.forbidden("This university is outside your administrative scope");
  }
}

export function requireDepartmentScope(context: AuthContext, universityId: string, departmentId: string | null | undefined) {
  requireUniversityScope(context, universityId);
  if (context.departmentScope === null) return;
  if (!departmentId || !context.departmentScope.includes(departmentId)) {
    throw errors.forbidden("This department is outside your administrative scope");
  }
}

export function hasRole(context: AuthContext, role: RoleKey) {
  return context.roles.includes(role);
}

export function canAccessAdminWorkspace(context: AuthContext) {
  return (
    hasPermission(context, "academic:read") ||
    hasPermission(context, "universities:read") ||
    hasPermission(context, "users:read") ||
    hasPermission(context, "questions:review") ||
    hasPermission(context, "exams:write") ||
    hasPermission(context, "materials:write") ||
    hasPermission(context, "audit:read") ||
    hasPermission(context, "settings:write") ||
    hasPermission(context, "platform:manage")
  );
}
