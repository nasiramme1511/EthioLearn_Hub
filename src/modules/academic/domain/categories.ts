import type { ExamCategoryKey } from "@/generated/prisma/client";

export interface CategoryDefinition {
  key: ExamCategoryKey;
  name: string;
  shortName: string;
  description: string;
  audience: string;
  href: string;
  icon: "graduation" | "door" | "book";
  sortOrder: number;
}

export const EXAM_CATEGORIES: readonly CategoryDefinition[] = [
  {
    key: "EXIT",
    name: "Ethiopian University Exit Exams",
    shortName: "Exit Exams",
    description: "Includes university department specific exit exams.",
    audience: "Final-year university students",
    href: "/categories/EXIT",
    icon: "graduation",
    sortOrder: 1,
  },
  {
    key: "ENTRANCE",
    name: "Ethiopian University Entrance Exams",
    shortName: "Entrance Exams",
    description: "Includes natural and social science university entrance exams.",
    audience: "Prospective university students",
    href: "/categories/ENTRANCE",
    icon: "door",
    sortOrder: 2,
  },
  {
    key: "FRESHMAN",
    name: "Freshman Courses",
    shortName: "Freshman Courses",
    description: "Freshman course textbooks, chapter notes and exams.",
    audience: "First-year university students",
    href: "/categories/FRESHMAN",
    icon: "book",
    sortOrder: 3,
  },
];

export function isExamCategory(value: string | undefined): value is ExamCategoryKey {
  return value === "EXIT" || value === "ENTRANCE" || value === "FRESHMAN";
}

export function getCategoryDefinition(key: ExamCategoryKey): CategoryDefinition {
  const definition = EXAM_CATEGORIES.find((item) => item.key === key);
  if (!definition) throw new Error(`Unknown exam category: ${key}`);
  return definition;
}

export function categorySubjectLabel(key: ExamCategoryKey) {
  return key === "EXIT" ? "Departments" : "Subjects";
}
