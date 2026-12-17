import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-brand-50 via-white to-white">
      <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8"><Logo /></div>
      <div className="flex flex-1 items-center justify-center px-4 pb-16">
        <Card className="w-full max-w-md">
          <CardContent className="p-7">{children}</CardContent>
        </Card>
      </div>
      <p className="pb-6 text-center text-xs text-ink-500">
        <Link href="/" className="hover:underline">← Back to EthioLearn Hub</Link>
      </p>
    </div>
  );
}
