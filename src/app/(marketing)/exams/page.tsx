import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label, Select } from "@/components/ui/input";
import { ExamCard } from "@/components/exam/exam-card";
import { ExamSearchForm } from "@/components/exam/exam-search-form";
import { Pagination } from "@/components/shared/pagination";
import { getDiscoveryOptions, searchExams } from "@/modules/academic/services/catalog-service";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ExamsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const query = {
    search: first(params.search),
    category: first(params.category),
    universityId: first(params.universityId),
    collegeId: first(params.collegeId),
    departmentId: first(params.departmentId),
    programId: first(params.programId),
    courseId: first(params.courseId),
    year: first(params.year),
    accessPolicy: first(params.accessPolicy),
    availability: first(params.availability),
    sort: first(params.sort),
    page: first(params.page),
    limit: first(params.limit),
  };
  const [result, options] = await Promise.all([
    searchExams(query),
    getDiscoveryOptions({
      universityId: query.universityId,
      collegeId: query.collegeId,
      departmentId: query.departmentId,
    }),
  ]);

  const buildHref = (page: number) => {
    const next = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value && key !== "page") next.set(key, value);
    });
    next.set("page", String(page));
    return `/exams?${next.toString()}`;
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-ink-950">Find an examination</h1>
        <p className="mt-2 text-sm text-ink-600">
          Browse published practice exams by category, university, department, course and year.
        </p>
      </div>

      <Card className="mb-8">
        <CardContent className="p-5">
          <ExamSearchForm
            universities={options.universities}
            colleges={options.colleges}
            departments={options.departments}
            programs={options.programs}
            courses={options.courses}
            years={options.years}
            defaults={query}
          />
        </CardContent>
      </Card>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-600"><span className="font-semibold text-ink-900">{result.total}</span> exams found</p>
        <form action="/exams" method="get" className="flex flex-wrap items-end gap-2">
          {Object.entries(query).map(([key, value]) => value && key !== "sort" && key !== "page" ? (
            <input key={key} type="hidden" name={key} value={value} />
          ) : null)}
          <label>
            <Label htmlFor="sort" className="sr-only">Sort</Label>
            <Select id="sort" name="sort" defaultValue={result.filters.sort} className="h-10 w-40">
              <option value="newest">Newest</option>
              <option value="title">Title A–Z</option>
              <option value="popular">Most attempted</option>
              <option value="duration">Shortest duration</option>
              <option value="questions">Most questions</option>
            </Select>
          </label>
          <Button size="sm" type="submit">Sort</Button>
        </form>
      </div>

      {result.items.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center">
            <p className="text-base font-semibold text-ink-900">No published exams match these filters.</p>
            <p className="mt-2 text-sm text-ink-600">Try a broader search or clear a filter.</p>
            <Link href="/exams" className="mt-4 inline-block"><Button variant="secondary" size="sm">Clear filters</Button></Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {result.items.map((exam) => <ExamCard key={exam.id} exam={exam} />)}
        </div>
      )}

      <Pagination page={result.page} totalPages={result.totalPages} buildHref={buildHref} />
    </div>
  );
}
