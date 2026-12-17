import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenCheck, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Pagination } from "@/components/shared/pagination";
import { studentQuestionQuerySchema } from "@/modules/questions/schemas/question-schemas";
import { getQuestionBankFilters, searchQuestionBank } from "@/modules/questions/services/question-discovery-service";

export const metadata: Metadata = { title: "Question bank" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

const difficultyLabel: Record<string, string> = { EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" };
const typeLabel: Record<string, string> = {
  SINGLE_CHOICE: "Single choice",
  MULTIPLE_CHOICE: "Multiple select",
  TRUE_FALSE: "True / false",
  SHORT_ANSWER: "Short answer",
};

export default async function QuestionBankPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const raw = {
    page: first(params.page),
    limit: first(params.limit),
    search: first(params.search),
    universityId: first(params.universityId),
    departmentId: first(params.departmentId),
    programId: first(params.programId),
    courseId: first(params.courseId),
    topicId: first(params.topicId),
    difficulty: first(params.difficulty),
    type: first(params.type),
    sort: first(params.sort),
  };
  const parsed = studentQuestionQuerySchema.safeParse(raw);
  const query = parsed.success ? parsed.data : studentQuestionQuerySchema.parse({});
  const [result, options] = await Promise.all([
    searchQuestionBank(query),
    getQuestionBankFilters({
      universityId: query.universityId,
      departmentId: query.departmentId,
      programId: query.programId,
      courseId: query.courseId,
      search: query.search,
    }),
  ]);

  const buildHref = (page: number) => {
    const next = new URLSearchParams();
    Object.entries(raw).forEach(([key, value]) => {
      if (value && key !== "page") next.set(key, value);
    });
    next.set("page", String(page));
    return `/question-bank?${next.toString()}`;
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 max-w-3xl">
        <div className="flex items-center gap-2 text-sm font-semibold text-brand-700">
          <BookOpenCheck className="h-4 w-4" aria-hidden="true" /> Question bank
        </div>
        <h1 className="mt-2 text-3xl font-bold text-ink-950">Browse original practice questions</h1>
        <p className="mt-2 text-sm text-ink-600">
          Filter published questions by course, topic, difficulty and type. Correct answers and explanations stay
          hidden here; open a practice exam to check your understanding.
        </p>
      </div>

      <Card className="mb-8">
        <CardContent className="p-5">
          <form action="/question-bank" method="get" className="grid gap-3 md:grid-cols-3 lg:grid-cols-4">
            <label className="md:col-span-2">
              <Label htmlFor="search">Keyword</Label>
              <div className="relative mt-1">
                <Search className="absolute left-3 top-3 h-4 w-4 text-ink-500" aria-hidden="true" />
                <Input
                  id="search"
                  name="search"
                  defaultValue={query.search ?? ""}
                  placeholder="Search question text, course or topic"
                  className="pl-9"
                />
              </div>
            </label>
            <label>
              <Label htmlFor="universityId">University</Label>
              <Select id="universityId" name="universityId" defaultValue={query.universityId ?? ""} className="mt-1">
                <option value="">All universities</option>
                {options.universities.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </Select>
            </label>
            <label>
              <Label htmlFor="departmentId">Department</Label>
              <Select id="departmentId" name="departmentId" defaultValue={query.departmentId ?? ""} className="mt-1">
                <option value="">All departments</option>
                {options.departments.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </Select>
            </label>
            <label>
              <Label htmlFor="courseId">Course</Label>
              <Select id="courseId" name="courseId" defaultValue={query.courseId ?? ""} className="mt-1">
                <option value="">All courses</option>
                {options.courses.map((item) => (
                  <option key={item.id} value={item.id}>{item.code} — {item.title}</option>
                ))}
              </Select>
            </label>
            <label>
              <Label htmlFor="topicId">Topic</Label>
              <Select id="topicId" name="topicId" defaultValue={query.topicId ?? ""} className="mt-1">
                <option value="">All topics</option>
                {options.topics.map((item) => (
                  <option key={item.id} value={item.id}>{item.course.code} — {item.name}</option>
                ))}
              </Select>
            </label>
            <label>
              <Label htmlFor="difficulty">Difficulty</Label>
              <Select id="difficulty" name="difficulty" defaultValue={query.difficulty ?? ""} className="mt-1">
                <option value="">Any difficulty</option>
                <option value="EASY">Easy</option>
                <option value="MEDIUM">Medium</option>
                <option value="HARD">Hard</option>
              </Select>
            </label>
            <label>
              <Label htmlFor="type">Question type</Label>
              <Select id="type" name="type" defaultValue={query.type ?? ""} className="mt-1">
                <option value="">Any type</option>
                <option value="SINGLE_CHOICE">Single choice</option>
                <option value="MULTIPLE_CHOICE">Multiple select</option>
                <option value="TRUE_FALSE">True / false</option>
                <option value="SHORT_ANSWER">Short answer</option>
              </Select>
            </label>
            <label>
              <Label htmlFor="sort">Sort</Label>
              <Select id="sort" name="sort" defaultValue={query.sort} className="mt-1">
                <option value="newest">Newest</option>
                <option value="text">Text A–Z</option>
                <option value="difficulty">Difficulty</option>
              </Select>
            </label>
            <div className="flex items-end gap-2 md:col-span-2">
              <Button type="submit" className="w-full sm:w-auto">Apply filters</Button>
              <Link href="/question-bank"><Button type="button" variant="secondary" className="w-full sm:w-auto">Clear</Button></Link>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-600"><span className="font-semibold text-ink-900">{result.total}</span> questions found</p>
        <p className="text-xs text-ink-500">Page {result.page} of {result.totalPages}</p>
      </div>

      {result.items.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center">
            <p className="text-base font-semibold text-ink-900">No published questions match these filters.</p>
            <p className="mt-2 text-sm text-ink-600">Try another course, difficulty or keyword.</p>
            <Link href="/question-bank" className="mt-4 inline-block"><Button variant="secondary" size="sm">Clear filters</Button></Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {result.items.map((question) => (
            <Card key={question.id} className="flex h-full flex-col">
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="brand">{question.course.code}</Badge>
                  <Badge variant="neutral">{difficultyLabel[question.difficulty] ?? question.difficulty}</Badge>
                  <Badge variant="blue">{typeLabel[question.type] ?? question.type}</Badge>
                  <Badge>{question.points} {question.points === 1 ? "mark" : "marks"}</Badge>
                </div>
                <CardTitle className="mt-3 text-base leading-snug">
                  <Link href={`/question-bank/${question.id}`} className="hover:text-brand-700">{question.text}</Link>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between gap-3">
                <div className="text-xs text-ink-600">
                  <p>{question.course.title}</p>
                  <p className="mt-1">{question.topic?.name ?? "General topic"} · {question.university.shortName ?? question.university.name}</p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-ink-500">
                    {question.options.length > 0 ? `${question.options.length} options` : "Text answer"}
                  </span>
                  <Link href={`/question-bank/${question.id}`} className="text-sm font-semibold text-brand-700 hover:underline">
                    View question
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Pagination page={result.page} totalPages={result.totalPages} buildHref={buildHref} />
    </div>
  );
}
