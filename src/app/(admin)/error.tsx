"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Card className="mx-auto max-w-lg">
      <CardContent className="space-y-4 p-6 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-amber-600" />
        <h2 className="text-lg font-semibold text-ink-950">Administration error</h2>
        <p className="text-sm text-ink-600">{error.message || "Unable to load this administration view."}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={reset}>Retry</Button>
          <Link href="/admin">
            <Button variant="secondary">Back to overview</Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
