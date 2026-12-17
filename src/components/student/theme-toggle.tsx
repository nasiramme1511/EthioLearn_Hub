"use client";

import { Moon, Sun } from "lucide-react";

const STORAGE_KEY = "ethiolearn-theme";

export function ThemeToggle({ className = "" }: { className?: string }) {
  function toggleTheme() {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    root.style.colorScheme = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable in private browsing; the toggle still works for this page view.
    }
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle light or dark theme"
      title="Toggle theme"
      className={`theme-toggle grid h-10 w-10 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent-ring)] app-icon-button ${className}`}
    >
      <Sun className="icon-sun h-[18px] w-[18px]" aria-hidden="true" />
      <Moon className="icon-moon h-[18px] w-[18px]" aria-hidden="true" />
    </button>
  );
}
