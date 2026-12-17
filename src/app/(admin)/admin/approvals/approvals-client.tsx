"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiFetch } from "@/lib/utils/api-client";

export function ApprovalsClient({
  questions,
  materials,
  canReviewQuestions,
  canPublishMaterials,
}: {
  questions: Array<{
    id: string;
    text: string;
    type: string;
    difficulty: string;
    course: { code: string; title: string };
    university: { name: string };
    createdBy: { name: string | null; email: string };
  }>;
  materials: Array<{
    id: string;
    title: string;
    type: string;
    course: { code: string; title: string } | null;
    university: { name: string };
    createdBy: { name: string | null; email: string };
  }>;
  canReviewQuestions: boolean;
  canPublishMaterials: boolean;
}) {
  const router = useRouter();

  async function decide(entityType: "question" | "material", entityId: string, decision: "APPROVE" | "REJECT") {
    try {
      await apiFetch("/api/v1/admin/approvals", {
        method: "POST",
        body: JSON.stringify({ entityType, entityId, decision }),
      });
      toast.success(`${entityType === "question" ? "Question" : "Material"} ${decision === "APPROVE" ? "approved" : "rejected"}`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    }
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-ink-950">Content Approvals</h1>
        <p className="mt-1 text-sm text-ink-600">Review pending questions and study materials in your scope.</p>
      </header>

      <Card>
        <CardHeader><CardTitle className="text-base">Pending questions ({questions.length})</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {questions.length === 0 ? (
            <p className="text-sm text-ink-600">No questions awaiting review.</p>
          ) : questions.map((q) => (
            <div key={q.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#e2ece6] p-4">
              <div className="space-y-1">
                <div className="flex gap-2">
                  <Badge variant="brand">{q.course.code}</Badge>
                  <Badge variant="neutral">{q.type}</Badge>
                  <Badge variant="amber">{q.difficulty}</Badge>
                </div>
                <p className="text-sm font-medium text-ink-950">{q.text}</p>
                <p className="text-xs text-ink-600">{q.university.name} · By {q.createdBy.email}</p>
              </div>
              {canReviewQuestions ? (
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => void decide("question", q.id, "APPROVE")}>Approve</Button>
                  <Button size="sm" variant="ghost" onClick={() => void decide("question", q.id, "REJECT")}>Reject</Button>
                </div>
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Pending study materials ({materials.length})</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {materials.length === 0 ? (
            <p className="text-sm text-ink-600">No materials awaiting approval.</p>
          ) : materials.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#e2ece6] p-4">
              <div className="space-y-1">
                <div className="flex gap-2">
                  <Badge variant="brand">{m.type}</Badge>
                  {m.course ? <Badge variant="neutral">{m.course.code}</Badge> : null}
                </div>
                <p className="text-sm font-medium text-ink-950">{m.title}</p>
                <p className="text-xs text-ink-600">{m.university.name} · By {m.createdBy.email}</p>
              </div>
              {canPublishMaterials ? (
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => void decide("material", m.id, "APPROVE")}>Approve & Publish</Button>
                  <Button size="sm" variant="ghost" onClick={() => void decide("material", m.id, "REJECT")}>Reject</Button>
                </div>
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
