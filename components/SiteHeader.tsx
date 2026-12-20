"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { LogOut, Menu, Search, User, X } from "lucide-react";
import { useState } from "react";
import { useAppContext } from "./AppProvider";

const NAV_ITEMS = [
  { href: "/", label: "Discover" },
  { href: "/archive", label: "Archive" },
  { href: "/watchlist", label: "Watchlist" },
  { href: "/journal", label: "Journal" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { openSearch, session, openAuth, logOut } = useAppContext();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--hairline)] bg-[#f6f5f0]/95 dark:bg-[#070709]/95 transition-colors">
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-5 md:gap-8 md:px-10">
        {/* Zone 1: Single text element wordmark */}
        <Link
          href="/"
          className="font-display text-lg font-semibold tracking-tight text-[var(--ink)] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
        >
          SamsMovie
        </Link>

        {/* Zone 2: 4 clean single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-7 lg:gap-8 text-sm font-medium">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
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

        {/* Zone 3: Search + Demo Auth Controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openSearch}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink-muted)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            aria-label="Search films"
          >
            <Search className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
            <span className="hidden sm:inline">Search</span>
          </button>

          {session ? (
            <div className="hidden sm:flex items-center gap-2.5 pl-1 shrink-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink)] max-w-[130px] truncate whitespace-nowrap">
                <User className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                <span className="truncate">{session.username}</span>
              </span>
              <button
                type="button"
                onClick={logOut}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:border-[var(--ink-muted)] hover:text-[var(--ink)] whitespace-nowrap shrink-0 cursor-pointer"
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
              className="hidden sm:inline-flex h-9 items-center rounded-md bg-[var(--ink)] px-3.5 text-xs font-medium text-[var(--canvas)] transition-opacity hover:opacity-88 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Log in / Sign up
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink)] md:hidden cursor-pointer"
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
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`py-2.5 text-sm font-medium transition-colors ${
                      active ? "text-[var(--accent)]" : "text-[var(--ink)]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}

              <div className="mt-3 border-t border-[var(--hairline)] pt-3">
                {session ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="truncate text-sm font-medium text-[var(--ink)]">
                      {session.username}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        logOut();
                        setMobileOpen(false);
                      }}
                      className="rounded-md border border-[var(--hairline)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] cursor-pointer"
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
                    className="h-10 w-full rounded-md bg-[var(--ink)] text-xs font-medium text-[var(--canvas)] cursor-pointer"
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
