"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";

const STUDENT_ROUTE =
  /^\/(dashboard|materials|results|profile|settings|practice|exam-take|ai)(\/|$)/;

/**
 * Keeps the document theme aligned with the current route during client-side
 * navigation. Initial loads are handled by the inline script in the root layout
 * to avoid a flash before hydration; this covers client navigations such as
 * sign-in redirects and bottom-nav links.
 */
export function ThemeRouteSync() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    const root = document.documentElement;
    let stored: string | null = null;
    try {
      stored = localStorage.getItem("ethiolearn-theme");
    } catch {
      // Storage can be unavailable; fall back to route defaults.
    }
    const next =
      stored === "dark" || stored === "light"
        ? stored
        : STUDENT_ROUTE.test(pathname ?? "/")
          ? "dark"
          : "light";
    if (root.getAttribute("data-theme") !== next) {
      root.setAttribute("data-theme", next);
    }
    root.style.colorScheme = next;
  }, [pathname]);

  return null;
}
