"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { LogOut, Menu, Moon, Search, Sun, User, X } from "lucide-react";
import { useState } from "react";
import { EXPLORE_RESET_EVENT } from "@/lib/searchState";
import { resetLastExploreUrl } from "@/lib/storage";
import { useAppContext } from "./AppProvider";

const NAV_ITEMS = [
  { href: "/movies", label: "Movies" },
  { href: "/tv", label: "TV Shows" },
  { href: "/explore", label: "Explore" },
  { href: "/news", label: "News" },
  { href: "/chat", label: "Chat" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { openSearch, session, openAuth, logOut, theme, toggleTheme } = useAppContext();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (href: string, e: React.MouseEvent<HTMLAnchorElement>) => {
    if (href === "/explore") {
      resetLastExploreUrl();
      if (pathname === "/explore") {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent(EXPLORE_RESET_EVENT));
      }
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--hairline)] bg-[#f6f5f0]/95 dark:bg-[#070709]/95 transition-colors">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-5 md:gap-8 md:px-10">
        {/* Zone 1: Brand wordmark */}
        <Link
          href="/"
          className="font-display text-lg font-semibold tracking-tight text-[var(--ink)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
        >
          SamsMovie
        </Link>

        {/* Zone 2: Movies, TV Shows, Explore, News */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={(e) => handleNavClick(item.href, e)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)] ${
                  active
                    ? "text-[var(--ink)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {item.label}
                {active && (
                  <motion.span
                    layoutId="nav-active-rule"
                    className="absolute inset-x-0 -bottom-[21px] h-[1.5px] bg-[var(--accent)]"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Zone 3: Search + Profile / Auth Controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openSearch}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink-muted)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            aria-label="Search movies and TV shows"
          >
            <Search className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
            <span className="hidden sm:inline">Search</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:border-[var(--ink-muted)] shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {session ? (
            <div className="hidden sm:flex items-center gap-2 pl-1 shrink-0">
              <Link
                href="/profile"
                aria-label="Open profile"
                className={`inline-flex h-9 max-w-[160px] items-center gap-1.5 rounded-md border px-3 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                  pathname.startsWith("/profile")
                    ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--ink)]"
                    : "border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink-muted)]"
                }`}
              >
                <User className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                <span className="truncate">{session.displayName || session.username}</span>
              </Link>
              <button
                type="button"
                onClick={logOut}
                className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:border-[var(--ink-muted)] hover:text-[var(--ink)]"
                aria-label="Log out"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Log out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openAuth("login")}
              className="hidden sm:inline-flex h-9 items-center whitespace-nowrap shrink-0 cursor-pointer rounded-md bg-[var(--ink)] px-3.5 text-xs font-medium text-[var(--canvas)] transition-opacity hover:opacity-88 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Log in / Sign up
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink)] md:hidden"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation sheet */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="border-t border-[var(--hairline)] bg-[var(--surface)] px-6 py-4 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={(e) => {
                      handleNavClick(item.href, e);
                      setMobileOpen(false);
                    }}
                    className={`py-2.5 text-sm font-medium transition-colors ${
                      active ? "text-[var(--accent)]" : "text-[var(--ink)]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <Link
                href="/watchlist"
                onClick={() => setMobileOpen(false)}
                className="py-2.5 text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                Watchlist
              </Link>
              <Link
                href="/journal"
                onClick={() => setMobileOpen(false)}
                className="py-2.5 text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                Journal
              </Link>

              <div className="mt-3 border-t border-[var(--hairline)] pt-3">
                {session ? (
                  <div className="flex items-center justify-between gap-3">
                    <Link
                      href="/profile"
                      onClick={() => setMobileOpen(false)}
                      className="inline-flex min-w-0 items-center gap-2 text-sm font-medium text-[var(--ink)] hover:text-[var(--accent)]"
                    >
                      <User className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                      <span className="truncate">{session.displayName || session.username}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        logOut();
                        setMobileOpen(false);
                      }}
                      className="cursor-pointer shrink-0 rounded-md border border-[var(--hairline)] px-3 py-1.5 text-xs font-medium text-[var(--ink)]"
                    >
                      Log out
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      openAuth("login");
                    }}
                    className="h-10 w-full cursor-pointer rounded-md bg-[var(--ink)] text-xs font-medium text-[var(--canvas)]"
                  >
                    Log in / Sign up
                  </button>
                )}
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
