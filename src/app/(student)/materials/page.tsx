import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, FileText, LockKeyhole } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Pagination } from "@/components/shared/pagination";
import {
  getMaterialFilterOptions,
  listMaterials,
  materialListQuerySchema,
  materialTypeValues,
} from "@/modules/learning";

export const metadata: Metadata = {
  title: "Study Materials & PDF Library",
};

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function first(val: string | string[] | undefined) {
  return Array.isArray(val) ? val[0] : val;
}

export default async function MaterialsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const query = materialListQuerySchema.parse({
    page: first(raw.page),
    search: first(raw.search),
    type: first(raw.type) || undefined,
    category: first(raw.category) || undefined,
    universityId: first(raw.universityId) || undefined,
    departmentId: first(raw.departmentId) || undefined,
    programId: first(raw.programId) || undefined,
    courseId: first(raw.courseId) || undefined,
    isPremium: first(raw.isPremium) || undefined,
  });

  const [{ items, total }, options] = await Promise.all([
    listMaterials(query),
    getMaterialFilterOptions(),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / query.limit));

  const buildHref = (page: number) => {
    const next = new URLSearchParams();
    if (query.search) next.set("search", query.search);
    if (query.type) next.set("type", query.type);
    if (query.category) next.set("category", query.category);
    if (query.universityId) next.set("universityId", query.universityId);
    if (query.departmentId) next.set("departmentId", query.departmentId);
    if (query.programId) next.set("programId", query.programId);
    if (query.courseId) next.set("courseId", query.courseId);
    if (query.isPremium !== "all") next.set("isPremium", query.isPremium);
    next.set("page", String(page));
    return `/materials?${next.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight app-text sm:text-3xl">
          Study materials &amp; PDF library
        </h1>
        <p className="mt-1 text-sm app-text-secondary">
          Browse textbooks, chapter notes, lecture slides, summaries, and reference PDFs by university, department, program, and course.
        </p>
      </div>

      <Card>
        <CardContent className="p-5">
          <form method="GET" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Input name="search" defaultValue={query.search ?? ""} placeholder="Search title, course, or keyword" />
            <Select name="type" defaultValue={query.type ?? ""}>
              <option value="">All resource types</option>
              {materialTypeValues.map((t) => (
                <option key={t} value={t}>{t.replaceAll("_", " ")}</option>
              ))}
            </Select>
            <Select name="category" defaultValue={query.category ?? ""}>
              <option value="">All categories</option>
              <option value="EXIT">Exit Exams</option>
              <option value="FRESHMAN">Freshman Courses</option>
              <option value="ENTRANCE">Entrance Exams</option>
            </Select>
            <Select name="universityId" defaultValue={query.universityId ?? ""}>
              <option value="">All universities</option>
              {options.universities.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </Select>
            <Select name="departmentId" defaultValue={query.departmentId ?? ""}>
              <option value="">All departments</option>
              {options.departments.map((d) => (
                <option key={d.id} value={d.id}>{d.code} — {d.name}</option>
              ))}
            </Select>
            <Select name="programId" defaultValue={query.programId ?? ""}>
              <option value="">All programs</option>
              {options.programs.map((p) => (
                <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
              ))}
            </Select>
            <Select name="courseId" defaultValue={query.courseId ?? ""}>
              <option value="">All courses</option>
              {options.courses.map((c) => (
                <option key={c.id} value={c.id}>{c.code} — {c.title}</option>
              ))}
            </Select>
            <div className="flex gap-2">
              <Select name="isPremium" defaultValue={query.isPremium}>
                <option value="all">All access</option>
                <option value="free">Free</option>
                <option value="premium">Premium</option>
              </Select>
              <Button type="submit">Filter</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <p className="mb-4 text-sm text-ink-600">
        <span className="font-semibold text-ink-900">{total}</span> published resources found
      </p>

      {items.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-ink-400" />
            <p className="mt-3 text-base font-semibold text-ink-900">No published study materials match these filters.</p>
            <p className="mt-1 text-sm text-ink-600">Try clearing filters or check back after content managers publish resources.</p>
            <Link href="/materials" className="mt-4 inline-block">
              <Button variant="secondary" size="sm">Clear filters</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const file = item.files[0];
            return (
              <Card key={item.id} className="flex flex-col justify-between transition-shadow hover:shadow-md">
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="brand">{item.type.replaceAll("_", " ")}</Badge>
                    {item.isPremium ? (
                      <Badge variant="amber"><LockKeyhole className="mr-1 h-3 w-3" />Premium</Badge>
                    ) : (
                      <Badge>Free</Badge>
                    )}
                    {item.course ? <Badge variant="blue">{item.course.code}</Badge> : null}
                  </div>
                  <CardTitle className="mt-3 text-base">
                    <Link href={`/materials/${item.id}`} className="hover:text-brand-700">{item.title}</Link>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="line-clamp-2 text-sm text-ink-600">
                    {item.description ?? `${item.university.name}${item.department ? ` · ${item.department.name}` : ""}`}
                  </p>
                  <div className="flex items-center justify-between text-xs text-ink-500">
                    <span className="inline-flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5" />
                      {file ? formatBytes(file.sizeBytes) : "PDF pending"}
                    </span>
                    <span>{item.university.shortName ?? item.university.name}</span>
                  </div>
                  <Link href={`/materials/${item.id}`} className="block">
                    <Button variant="secondary" size="sm" className="w-full">Open resource</Button>
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {totalPages > 1 ? (
        <div className="mt-8">
          <Pagination page={query.page} totalPages={totalPages} buildHref={buildHref} />
        </div>
      ) : null}
    </div>
  );
}
