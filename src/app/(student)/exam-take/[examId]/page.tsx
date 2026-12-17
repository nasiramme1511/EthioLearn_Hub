import { notFound, redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { AppError } from "@/lib/validation/errors";
import { getAttemptState, startAttempt } from "@/modules/examinations/services/attempt-service";
import { TimedExam } from "./timed-exam";

export const metadata = { title: "Timed exam" };

export default async function TimedExamPage({ params }: { params: Promise<{ examId: string }> }) {
  const { examId } = await params;
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent(`/exam-take/${examId}`)}`);

  let state: Awaited<ReturnType<typeof getAttemptState>>;
  try {
    const started = await startAttempt(auth.userId, examId, "TIMED");
    state = await getAttemptState(started.attemptId, auth.userId);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    if (error instanceof AppError && error.code === "ENTITLEMENT_REQUIRED") {
      redirect(`/exams/${examId}`);
    }
    throw error;
  }

  return <TimedExam initialState={state} examId={examId} />;
}
