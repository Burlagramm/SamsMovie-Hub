"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { EXPLORE_RESET_EVENT } from "@/lib/searchState";
import { resetLastExploreUrl } from "@/lib/storage";

export function SiteFooter() {
  const pathname = usePathname();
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
          <Link
            href="/explore"
            onClick={(e) => {
              resetLastExploreUrl();
              if (pathname === "/explore") {
                e.preventDefault();
                window.dispatchEvent(new CustomEvent(EXPLORE_RESET_EVENT));
              }
            }}
            className="hover:text-[var(--ink)] transition-colors whitespace-nowrap"
          >
            Explore
          </Link>
          <Link href="/news" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
            News
          </Link>
          <Link href="/chat" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
            Chat
          </Link>
          <Link href="/watchlist" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
            Watchlist
          </Link>
          <Link href="/journal" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
            Journal
          </Link>
          <Link href="/presentation" className="hover:text-[var(--ink)] transition-colors whitespace-nowrap">
            Presentation
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--ink-muted)]">
          <span className="whitespace-nowrap">Metadata by TMDb</span>
        </div>
      </div>
    </footer>
  );
}
