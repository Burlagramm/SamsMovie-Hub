"use client";

import Link from "next/link";
import { Moon, Sun } from "lucide-react";
import { useAppContext } from "./AppProvider";

export function SiteFooter() {
  const { theme, toggleTheme, openSearch } = useAppContext();

  return (
    <footer className="mt-24 border-t border-[var(--hairline)] bg-[var(--canvas)]/90">
      <div className="mx-auto flex max-w-[1320px] flex-col gap-10 px-6 py-14 md:flex-row md:items-end md:justify-between md:px-10">
        <div className="space-y-3 max-w-md">
          <p className="font-display text-2xl font-semibold tracking-tight text-[var(--ink)]">
            SamsMovie Hub
          </p>
          <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
            A minimal cinema archive and review journal designed around unhurried browsing,
            TMDB discovery, and tactile motion.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-8 gap-y-4 text-sm text-[var(--ink-muted)]">
          <Link href="/" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
            Discover
          </Link>
          <Link href="/archive" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
            Archive
          </Link>
          <Link href="/watchlist" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
            Watchlist
          </Link>
          <Link href="/journal" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
            Journal
          </Link>
          <button
            type="button"
            onClick={openSearch}
            className="hover:text-[var(--ink)] transition-colors whitespace-nowrap cursor-pointer"
          >
            Search
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--ink-muted)] transition-colors whitespace-nowrap cursor-pointer"
            aria-label="Toggle color theme"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
          </button>
        </div>
      </div>

      <div className="border-t border-[var(--hairline)]">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-2 px-6 py-5 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between md:px-10">
          <span>© 2026 SamsMovie Hub</span>
          <span>Powered by TMDB API when configured · Local curated cinema edition</span>
        </div>
      </div>
    </footer>
  );
}
