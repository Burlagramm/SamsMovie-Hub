"use client";

import { Moon, Sun } from "lucide-react";
import { useAppContext } from "./AppProvider";

export function ThemeDock() {
  const { theme, toggleTheme } = useAppContext();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="fixed bottom-5 right-5 z-40 inline-flex h-10 items-center gap-2 rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)] shadow-sm transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
    >
      {theme === "dark" ? (
        <>
          <Sun className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span className="whitespace-nowrap">Light</span>
        </>
      ) : (
        <>
          <Moon className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span className="whitespace-nowrap">Dark</span>
        </>
      )}
    </button>
  );
}
