"use client";

import Link from "next/link";
import { Moon, Sun } from "lucide-react";
import { useAppContext } from "./AppProvider";

export function SiteFooter() {
  const { theme, toggleTheme } = useAppContext();

  return (
    <footer className="mt-16 border-t border-[var(--hairline)] bg-[var(--canvas)]/90">
      <div className="mx-auto flex max-w-[1320px] flex-col gap-5 px-5 py-8 sm:flex-row sm:items-center sm:justify-between md:px-10">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[var(--ink-muted)]">
          <Link href="/" className="font-display text-sm font-semibold text-[var(--ink)] whitespace-nowrap">
            SamsMovie
          </Link>
          <Link href="/movies" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
            Movies
          </Link>
          <Link href="/tv" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
            TV Shows
          </Link>
          <Link href="/explore" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
            Explore
          </Link>
          <Link href="/news" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
            News
          </Link>
          <Link href="/watchlist" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
            Watchlist
          </Link>
          <Link href="/journal" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
            Journal
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--ink-muted)]">
          <span className="whitespace-nowrap">Metadata by TMDb</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)]"
            aria-label="Toggle color theme"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
