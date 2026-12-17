import Link from "next/link";
import { Button } from "@/components/ui/button";

export function Pagination({
  page,
  totalPages,
  buildHref,
}: {
  page: number;
  totalPages: number;
  buildHref: (page: number) => string;
}) {
  if (totalPages <= 1) return null;
  const previous = Math.max(1, page - 1);
  const next = Math.min(totalPages, page + 1);
  return (
    <nav className="mt-8 flex items-center justify-center gap-3" aria-label="Pagination">
      <Link href={buildHref(previous)} aria-disabled={page === 1}>
        <Button variant="secondary" size="sm" disabled={page === 1}>Previous</Button>
      </Link>
      <span className="text-sm text-ink-600">Page {page} of {totalPages}</span>
      <Link href={buildHref(next)} aria-disabled={page === totalPages}>
        <Button variant="secondary" size="sm" disabled={page === totalPages}>Next</Button>
      </Link>
    </nav>
  );
}
