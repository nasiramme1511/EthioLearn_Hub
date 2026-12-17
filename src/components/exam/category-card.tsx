import Link from "next/link";
import { ArrowUpRight, BookOpenText, DoorOpen, GraduationCap } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { getCategoryCounts } from "@/modules/academic/repositories/catalog-repository";

type CategoryWithCounts = Awaited<ReturnType<typeof getCategoryCounts>>[number];

const icons = {
  graduation: GraduationCap,
  door: DoorOpen,
  book: BookOpenText,
};

export function CategoryCard({ category }: { category: CategoryWithCounts }) {
  const Icon = icons[category.icon];
  return (
    <Card className="group h-full border-[#dce9e1] bg-white transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg">
      <CardHeader className="pb-3">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <h3 className="mt-3 text-lg font-semibold text-ink-900">{category.name}</h3>
        <p className="mt-1 text-sm text-ink-600">{category.description}</p>
      </CardHeader>
      <CardContent className="flex items-end justify-between gap-3">
        <div className="text-sm text-ink-600">
          <span className="text-xl font-bold text-brand-700">{category.examCount}</span> exams
          <span className="mx-2 text-ink-500">·</span>
          <span className="font-semibold text-ink-800">{category.subjectCount}</span> {category.key === "EXIT" ? "departments" : "subjects"}
        </div>
        <Link href={category.href} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
          Browse <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>
      </CardContent>
    </Card>
  );
}
