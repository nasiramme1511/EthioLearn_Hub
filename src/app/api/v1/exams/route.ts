import { z } from "zod";
import { handle, ok, paginationMeta, paginationSchema, parseQuery } from "@/lib/validation/api";
import { searchExams } from "@/modules/academic/services/catalog-service";

const querySchema = paginationSchema.extend({
  category: z.enum(["EXIT", "ENTRANCE", "FRESHMAN"]).optional(),
  universityId: z.uuid().optional(),
  collegeId: z.uuid().optional(),
  departmentId: z.uuid().optional(),
  programId: z.uuid().optional(),
  courseId: z.uuid().optional(),
  year: z.coerce.number().int().optional(),
  accessPolicy: z.enum(["PUBLIC", "ENROLLED", "SUBSCRIPTION", "INVITE_ONLY"]).optional(),
  availability: z.enum(["all", "available", "upcoming", "closed"]).optional(),
  sort: z.enum(["newest", "title", "popular", "duration", "questions"]).default("newest"),
});

export async function GET(request: Request) {
  return handle(async () => {
    const query = parseQuery(request, querySchema);
    const result = await searchExams({
      ...query,
      page: String(query.page),
      limit: String(query.limit),
      year: query.year ? String(query.year) : undefined,
    });
    return ok(result.items, paginationMeta(result.page, result.limit, result.total));
  });
}
