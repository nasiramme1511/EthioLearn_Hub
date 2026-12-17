import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CirclePlay, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CategoryCard } from "@/components/exam/category-card";
import { ExamCard } from "@/components/exam/exam-card";
import { ExamSearchForm } from "@/components/exam/exam-search-form";
import { getAuthContext } from "@/lib/auth/context";
import { getHomeData } from "@/modules/academic/services/catalog-service";

export default async function HomePage() {
  const auth = await getAuthContext();
  if (auth) redirect("/dashboard");

  const { categories, universities, departments, courses, years, featured } = await getHomeData();
  const totalExams = categories.reduce((sum, category) => sum + category.examCount, 0);

  return (
    <>
      <section className="relative overflow-hidden border-b border-[#e2ece6] bg-gradient-to-br from-brand-50 via-white to-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-100/70 blur-3xl" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid items-start gap-10 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-800">
                <Sparkles className="h-3.5 w-3.5" /> Exam-first preparation for Ethiopian universities
              </span>
              <h1 className="mt-5 text-4xl font-bold leading-tight tracking-tight text-ink-950 sm:text-5xl">
                Prepare for your university exit exam with confidence.
              </h1>
              <p className="mt-5 max-w-xl text-lg text-ink-600">
                Find your department, practise one question at a time with instant feedback, then take a timed
                exam that mirrors the pressure of the real thing.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/exams"><Button size="lg">Explore Exams <ArrowRight className="h-4 w-4" /></Button></Link>
                <Link href="/exams?sort=popular"><Button size="lg" variant="secondary"><CirclePlay className="h-4 w-4" />Start Practicing</Button></Link>
              </div>
              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-600">
                <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-brand-600" />{totalExams} published practice exams</span>
                <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-brand-600" />Server-controlled timed attempts</span>
              </div>
            </div>
            <Card className="bg-white/95 p-5 backdrop-blur">
              <CardContent className="p-0">
                <h2 className="text-lg font-semibold text-ink-900">Find your exam</h2>
                <p className="mb-4 mt-1 text-sm text-ink-600">Search by course, department, university or year.</p>
                <ExamSearchForm universities={universities} departments={departments} courses={courses} years={years} compact />
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-ink-950">Choose your exam category</h2>
            <p className="mt-1 text-sm text-ink-600">Counts come from published examinations in the platform.</p>
          </div>
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {categories.map((category) => <CategoryCard key={category.key} category={category} />)}
        </div>
      </section>

      <section className="border-y border-[#e2ece6] bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-ink-950">Recently popular practice exams</h2>
              <p className="mt-1 text-sm text-ink-600">Original sample content used for platform demonstrations.</p>
            </div>
            <Link href="/exams" className="text-sm font-semibold text-brand-700 hover:underline">View all exams →</Link>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((exam) => <ExamCard key={exam.id} exam={exam} />)}
          </div>
          <p className="mt-6 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Content notice: unless an item is explicitly labelled as verified, all questions and resources here are
            original practice material created for EthioLearn Hub. They are not official past examination papers.
          </p>
        </div>
      </section>
    </>
  );
}
