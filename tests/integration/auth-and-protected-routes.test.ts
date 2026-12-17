import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.fn();
const findUniqueUserMock = vi.fn();
const listResultsMock = vi.fn();

vi.mock("@/auth", () => ({
  auth: authMock,
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: {
      findUnique: findUniqueUserMock,
    },
  },
}));

vi.mock("@/modules/results/services/result-service", () => ({
  listHistory: listResultsMock,
  getResult: vi.fn(),
}));

describe("auth context and protected routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns null when session is absent", async () => {
    authMock.mockResolvedValue(null);
    const { getAuthContext } = await import("@/lib/auth/context");
    expect(await getAuthContext()).toBeNull();
  });

  it("rejects suspended or session-invalidated users", async () => {
    authMock.mockResolvedValue({ user: { id: "u1" }, invalidBefore: 1000 });
    findUniqueUserMock.mockResolvedValue({
      id: "u1",
      email: "student@example.com",
      name: "Student",
      status: "SUSPENDED",
      deletedAt: null,
      sessionInvalidatedAt: null,
      roles: [],
    });

    const { getAuthContext } = await import("@/lib/auth/context");
    expect(await getAuthContext()).toBeNull();

    findUniqueUserMock.mockResolvedValue({
      id: "u1",
      email: "student@example.com",
      name: "Student",
      status: "ACTIVE",
      deletedAt: null,
      sessionInvalidatedAt: new Date(2000),
      roles: [],
    });
    expect(await getAuthContext()).toBeNull();
  });

  it("returns scoped AuthContext for active student", async () => {
    authMock.mockResolvedValue({ user: { id: "u1" }, invalidBefore: 5000 });
    findUniqueUserMock.mockResolvedValue({
      id: "u1",
      email: "student@example.com",
      name: "Student",
      status: "ACTIVE",
      deletedAt: null,
      sessionInvalidatedAt: new Date(1000),
      roles: [
        {
          universityId: "univ-1",
          role: {
            key: "STUDENT",
            isGlobal: false,
            permissions: [{ permission: { key: "exams:read" } }],
          },
        },
      ],
    });

    const { getAuthContext } = await import("@/lib/auth/context");
    const ctx = await getAuthContext();
    expect(ctx?.userId).toBe("u1");
    expect(ctx?.universityScope).toEqual(["univ-1"]);
    expect(ctx?.permissions.has("exams:read")).toBe(true);
  });

  it("returns 401 on GET /api/v1/results when unauthenticated and 200 when authenticated", async () => {
    const { GET } = await import("@/app/api/v1/results/route");

    authMock.mockResolvedValue(null);
    const unauthRes = await GET(new Request("http://localhost:3000/api/v1/results"));
    expect(unauthRes.status).toBe(401);

    authMock.mockResolvedValue({ user: { id: "u1" }, invalidBefore: 0 });
    findUniqueUserMock.mockResolvedValue({
      id: "u1",
      email: "student@example.com",
      name: "Student",
      status: "ACTIVE",
      deletedAt: null,
      sessionInvalidatedAt: null,
      roles: [],
    });
    listResultsMock.mockResolvedValue([]);

    const okRes = await GET(new Request("http://localhost:3000/api/v1/results"));
    expect(okRes.status).toBe(200);
    const body = await okRes.json();
    expect(body).toEqual({ success: true, data: [] });
  });
});
