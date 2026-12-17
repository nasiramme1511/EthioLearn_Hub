import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold text-ink-950">About EthioLearn Hub</h1>
      <p className="mt-3 text-lg text-ink-600">
        A student-first preparation platform built around Ethiopian university examinations.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>What we focus on</CardTitle></CardHeader>
          <CardContent className="text-sm leading-relaxed text-ink-600">
            Exam discovery by department and course, one-question practice with feedback, timed simulations with
            server-controlled deadlines, and honest performance review after submission.
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Content integrity</CardTitle></CardHeader>
          <CardContent className="text-sm leading-relaxed text-ink-600">
            Platform seed content is original and labelled as sample practice material. We do not claim to host
            official past examination papers unless a verified source is explicitly recorded by an administrator.
          </CardContent>
        </Card>
      </div>
      <div className="mt-8 rounded-xl bg-brand-50 p-6">
        <h2 className="text-lg font-semibold text-brand-900">Ready to begin?</h2>
        <p className="mt-1 text-sm text-brand-800">Browse the published practice archive and pick an exam in your department.</p>
        <Link href="/exams" className="mt-4 inline-block"><Button>Explore Exams</Button></Link>
      </div>
    </div>
  );
}
