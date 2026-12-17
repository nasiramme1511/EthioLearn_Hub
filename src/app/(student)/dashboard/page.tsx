import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ExamCategoryCard } from "@/components/student/exam-category-card";
import { ExamSearch } from "@/components/student/exam-search";
import { PremiumPlanCard } from "@/components/student/premium-card";
import { RecentStudyMaterials } from "@/components/student/recent-study-materials";
import { RecommendedExams } from "@/components/student/recommended-exams";
import { StudentProgressCard } from "@/components/student/student-progress-card";
import { StudentWelcome } from "@/components/student/student-welcome";
import { getAuthContext } from "@/lib/auth/context";
import { getStudentDashboard } from "@/modules/analytics/services/dashboard-service";

export const metadata: Metadata = {
  title: "Student Dashboard",
};

export default async function DashboardPage() {
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent("/dashboard")}`);

  const data = await getStudentDashboard(auth.userId, auth.name);

  return (
    <div className="space-y-7 sm:space-y-9">
      <StudentWelcome firstName={data.displayName} />

      <ExamSearch />

      <StudentProgressCard
        totals={data.totals}
        overallProgress={data.overallProgress}
        practiceRemaining={data.practiceRemaining}
        planName={data.planName}
        isPremium={data.isPremium}
      />

      <section aria-labelledby="exam-categories-heading">
        <div className="mb-4">
          <h2 id="exam-categories-heading" className="text-lg font-semibold app-text sm:text-xl">
            Exam Category
          </h2>
          <p className="mt-0.5 text-xs app-text-secondary sm:text-sm">
            Choose a category to browse subjects and published exams.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {data.categories.map((category) => (
            <ExamCategoryCard key={category.key} category={category} />
          ))}
        </div>
      </section>

      <RecommendedExams
        recommended={data.recommendedExams}
        recentlyPublished={data.recentlyPublished}
        activeAttempts={data.activeAttempts}
        recentlyAttempted={data.recentResults}
      />

      <RecentStudyMaterials materials={data.recentMaterials} />

      <PremiumPlanCard
        planName={data.planName}
        isPremium={data.isPremium}
        practiceRemaining={data.practiceRemaining}
        practiceLimit={data.practiceLimit}
      />
    </div>
  );
}
