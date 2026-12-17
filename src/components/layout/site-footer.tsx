import Link from "next/link";
import { Logo } from "./logo";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-[#e2ece6] bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-4 lg:px-8">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-3 max-w-md text-sm text-ink-600">
            Exam-first preparation for Ethiopian university students. Practice, simulate and review with
            server-controlled feedback.
          </p>
          <p className="mt-3 text-xs text-ink-500">
            Original platform and sample content. Never presented as official past examination material.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-ink-900">Prepare</p>
          <div className="mt-3 flex flex-col gap-2 text-sm text-ink-600">
            <Link href="/exams?category=EXIT" className="hover:text-brand-700">Exit exams</Link>
            <Link href="/exams?category=FRESHMAN" className="hover:text-brand-700">Freshman courses</Link>
            <Link href="/materials" className="hover:text-brand-700">Study materials</Link>
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold text-ink-900">Account</p>
          <div className="mt-3 flex flex-col gap-2 text-sm text-ink-600">
            <Link href="/dashboard" className="hover:text-brand-700">Dashboard</Link>
            <Link href="/pricing" className="hover:text-brand-700">Plans</Link>
            <Link href="/about" className="hover:text-brand-700">About</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
