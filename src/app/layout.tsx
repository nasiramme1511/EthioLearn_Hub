import type { Metadata } from "next";
import { headers } from "next/headers";
import { ThemeRouteSync } from "@/components/student/theme-route-sync";
import { Toaster } from "@/components/ui/toaster";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "EthioLearn Hub — Ethiopian University Exam Preparation",
    template: "%s | EthioLearn Hub",
  },
  description:
    "Discover Ethiopian university exit exams, practice with immediate feedback, take timed simulations and review real progress.",
  applicationName: "EthioLearn Hub",
};

const themeScript = `(function(){try{var k="ethiolearn-theme";var s=localStorage.getItem(k);var p=location.pathname;var student=/^\\/(dashboard|materials|results|profile|settings|practice|exam-take|ai)(\\/|$)/.test(p);var t=(s==="dark"||s==="light")?s:(student?"dark":"light");document.documentElement.setAttribute("data-theme",t);document.documentElement.style.colorScheme=t;}catch(e){}})();`;

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen antialiased">
        <ThemeRouteSync />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
