import Link from "next/link";
import { auth } from "@/auth";
import { signOutAction } from "@/app/actions/sign-out-action";
import { Button } from "@/components/ui/button";
import { Logo } from "./logo";

const links = [
  { href: "/", label: "Home" },
  { href: "/exams?category=EXIT", label: "Exit Exams" },
  { href: "/exams?category=FRESHMAN", label: "Courses" },
  { href: "/question-bank", label: "Question Bank" },
  { href: "/materials", label: "Study Materials" },
  { href: "/about", label: "About" },
];

export async function SiteHeader() {
  const session = await auth();

  return (
    <header className="sticky top-0 z-40 border-b border-[#e2ece6] bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <Logo />
        <nav className="order-3 flex w-full flex-wrap items-center gap-x-5 gap-y-1 text-sm font-medium text-ink-600 md:order-none md:w-auto" aria-label="Main navigation">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="rounded px-1 py-1 hover:text-brand-700">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {session?.user ? (
            <>
              <Link href="/dashboard">
                <Button variant="ghost" size="sm">Dashboard</Button>
              </Link>
              <form action={signOutAction}>
                <Button variant="secondary" size="sm" type="submit">Sign out</Button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">Login</Button>
              </Link>
              <Link href="/register">
                <Button size="sm">Get Started</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
