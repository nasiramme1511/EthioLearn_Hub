import type { ExamCategoryKey } from "@/generated/prisma/client";

/**
 * Returns the student's preferred display name for greetings.
 * Uses an explicit profile first name when available, otherwise the first token
 * of the account name. Never fabricates a name when both are empty.
 */
export function greetingName(name: string | null | undefined, profileFirstName?: string | null): string {
  const preferred = profileFirstName?.trim();
  if (preferred) return preferred;
  const firstToken = name?.trim().split(/\s+/)[0];
  return firstToken || "Student";
}

/**
 * Formats tracked study time from seconds. Zero stays zero; seconds are never
 * rounded up into invented hours.
 */
export function formatStudyHours(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return "0h";
  const hours = totalSeconds / 3600;
  if (hours < 1) return "<1h";
  const rounded = Math.round(hours * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1)}h`;
}

export function formatMinutes(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return "0m";
  return `${Math.floor(totalSeconds / 60)}m`;
}

export function initialsFromName(name: string | null | undefined, email?: string | null): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  const local = email?.split("@")[0] ?? "";
  return local.slice(0, 2).toUpperCase() || "ST";
}

export type SubjectFilter = "all" | "with-exams";

export interface FilterableSubject {
  name: string;
  code: string;
  examCount: number;
}

export function filterBrowseSubjects<T extends FilterableSubject>(
  subjects: readonly T[],
  options: { search?: string; filter?: SubjectFilter },
): T[] {
  const query = options.search?.trim().toLowerCase() ?? "";
  const filter = options.filter ?? "all";
  return subjects.filter((subject) => {
    if (filter === "with-exams" && subject.examCount <= 0) return false;
    if (!query) return true;
    return (
      subject.name.toLowerCase().includes(query) ||
      subject.code.toLowerCase().includes(query)
    );
  });
}

/**
 * Produces a compact 1–3 character abbreviation for subject cards.
 * Short department/course codes are kept as-is; long codes fall back to the
 * initials of the subject name so tiles stay readable.
 */
export function subjectAbbreviation(subject: { name: string; code: string }): string {
  const code = subject.code.trim().toUpperCase();
  if (code.length > 0 && code.length <= 3) return code;
  const words = subject.name.trim().split(/[^A-Za-z0-9]+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]![0] ?? ""}${words[1]![0] ?? ""}`.toUpperCase();
  }
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return code.slice(0, 2) || "??";
}

export function subjectSearchPlaceholder(category: ExamCategoryKey): string {
  if (category === "EXIT") return "Search subjects (e.g. Computer Science, Economics...)";
  if (category === "FRESHMAN") return "Search subjects (e.g. Mathematics, Physics...)";
  return "Search subjects (e.g. Biology, Chemistry...)";
}

export function subjectSearchExamples(category: ExamCategoryKey): string {
  if (category === "EXIT") return "Computer Science, Economics";
  if (category === "FRESHMAN") return "Mathematics, Physics";
  return "Biology, Chemistry";
}

export function subjectCountLabel(count: number): string {
  return `${count} ${count === 1 ? "Subject" : "Subjects"}`;
}

export function examCountLabel(count: number): string {
  return `${count} ${count === 1 ? "Exam" : "Exams"}`;
}

export function subjectStatusLabel(examCount: number): string {
  return examCount > 0 ? "Published exams available" : "Exams in preparation";
}
