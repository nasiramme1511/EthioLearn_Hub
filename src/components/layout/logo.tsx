import Link from "next/link";
import { cn } from "@/lib/utils/cn";

export function Logo({
  className,
  showText = true,
  href = "/",
}: {
  className?: string;
  showText?: boolean;
  href?: string;
}) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5", className)} aria-label="EthioLearn Hub home">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white shadow-sm">
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden="true">
          <path d="M4 11.5 16 6l12 5.5-12 5.5-12-5.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
          <path d="M9 14v6.5c0 2 3.1 3.5 7 3.5s7-1.5 7-3.5V14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M27 12v8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </span>
      {showText ? <span className="text-lg font-bold tracking-tight text-ink-900">EthioLearn <span className="text-brand-600">Hub</span></span> : null}
    </Link>
  );
}
