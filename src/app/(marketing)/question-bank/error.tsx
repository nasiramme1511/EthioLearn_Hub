"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function QuestionBankError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
      <Card>
        <CardContent className="space-y-4 p-8 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-amber-600" />
          <h1 className="text-lg font-semibold text-ink-950">Question bank unavailable</h1>
          <p className="text-sm text-ink-600">
            {error.message || "We could not load the question bank. Please try again."}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={reset}>Try again</Button>
            <Link href="/exams">
              <Button variant="secondary">Browse examinations</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
