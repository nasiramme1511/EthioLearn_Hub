import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AppError } from "@/lib/validation/errors";
import { startAttempt, getAttemptState } from "@/modules/examinations/services/attempt-service";
import { PracticeSession } from "./practice-session";

export const metadata = { title: "Practice" };

export default async function PracticePage({
  params,
  searchParams,
}: {
  params: Promise<{ examId: string }>;
  searchParams: Promise<{ topicId?: string }>;
}) {
  const { examId } = await params;
  const { topicId } = await searchParams;
  const auth = await getAuthContext();
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent(`/practice/${examId}`)}`);

  let state: Awaited<ReturnType<typeof getAttemptState>>;
  let entitlementMessage: string | null = null;
  try {
    const started = await startAttempt(auth.userId, examId, "PRACTICE", topicId);
    state = await getAttemptState(started.attemptId, auth.userId);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    if (error instanceof AppError && error.code === "ENTITLEMENT_REQUIRED") {
      entitlementMessage = error.message;
    } else {
      throw error;
    }
  }

  if (entitlementMessage) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader><CardTitle>Practice mode is limited on your plan</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm text-ink-600">
          <p>{entitlementMessage}</p>
          <div className="flex gap-3">
            <Link href="/pricing"><Button size="sm">View plans</Button></Link>
            <Link href="/exams"><Button size="sm" variant="secondary">Browse free exams</Button></Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  return <PracticeSession initialState={state!} examId={examId} />;
}
