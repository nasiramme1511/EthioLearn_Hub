import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getAuthContext } from "@/lib/auth/context";
import { AppError } from "@/lib/validation/errors";
import { getResult, listHistory } from "@/modules/results/services/result-service";
import { ResultReview } from "./result-review";

export const metadata: Metadata = {
  title: "Result Review",
};

export default async function ResultDetailPage({
  params,
}: {
  params: Promise<{ resultId: string }>;
}) {
  const auth = await getAuthContext();
  const { resultId } = await params;
  if (!auth) redirect(`/login?callbackUrl=${encodeURIComponent(`/results/${resultId}`)}`);

  let result;
  let history;
  try {
    result = await getResult(auth.userId, resultId);
    history = await listHistory(auth.userId, result.exam.id);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  }

  return <ResultReview result={result} history={history} />;
}
