import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { SubjectBrowser } from "@/components/student/subject-browser";
import { getAuthContext } from "@/lib/auth/context";
import { AppError } from "@/lib/validation/errors";
import { getSubjectBrowserData } from "@/modules/academic/services/catalog-service";

type Params = Promise<{ category: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { category } = await params;
  const label =
    category === "EXIT"
      ? "Exit Exam Subjects"
      : category === "FRESHMAN"
        ? "Freshman Subjects"
        : category === "ENTRANCE"
          ? "Entrance Exam Subjects"
          : "Browse Subjects";
  return { title: label };
}

export default async function SubjectBrowsePage({ params }: { params: Params }) {
  const auth = await getAuthContext();
  const { category } = await params;
  if (!auth) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/dashboard/browse/${category}`)}`);
  }

  let data: Awaited<ReturnType<typeof getSubjectBrowserData>>;
  try {
    data = await getSubjectBrowserData(category);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }

  return (
    <SubjectBrowser
      category={data.category}
      subjects={data.subjects}
      totalSubjects={data.totalSubjects}
      subjectsWithExams={data.subjectsWithExams}
      totalExams={data.totalExams}
    />
  );
}
