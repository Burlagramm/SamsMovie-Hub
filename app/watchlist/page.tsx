"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Check, Trash2 } from "lucide-react";
import {
  getWatchlist,
  removeFromWatchlist,
  setLastOrigin,
  updateWatchlistStatus,
} from "@/lib/storage";
import type { WatchlistEntry } from "@/lib/types";
import { useAppContext } from "@/components/AppProvider";

type FilterMode = "all" | "to_watch" | "watched";

export default function WatchlistPage() {
  const { session, openAuth, showToast } = useAppContext();
  const [items, setItems] = useState<WatchlistEntry[]>([]);
  const [filter, setFilter] = useState<FilterMode>("all");

  useEffect(() => {
    const sync = () => setItems(getWatchlist());
    sync();
    window.addEventListener("samsmovie:storage", sync);
    window.addEventListener("samsmovie:auth", sync);
    return () => {
      window.removeEventListener("samsmovie:storage", sync);
      window.removeEventListener("samsmovie:auth", sync);
    };
  }, []);

  const visible = items.filter((item) =>
    filter === "all" ? true : item.status === filter
  );

  const handleRemove = (entry: WatchlistEntry) => {
    removeFromWatchlist(entry.movieId);
    showToast({
      kind: "removed",
      title: "Removed from Watchlist",
      description: entry.title,
      movieTitle: entry.title,
    });
  };

  return (
    <div className="mx-auto max-w-[1320px] px-6 py-12 md:px-10 md:py-16">
      <div className="flex flex-col gap-6 border-b border-[var(--hairline)] pb-10 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            {session ? `${session.displayName || session.username}'s Queue` : "Sign In Required"}
          </p>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-[var(--ink)] md:text-5xl">
            Watchlist
          </h1>
          <p className="text-sm text-[var(--ink-muted)]">
            {session
              ? "Your saved movies and shows."
              : "Log in or create an account to save and manage your personal watchlist."}
          </p>
        </div>

        {session && (
          <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--hairline)] bg-[var(--surface)] p-1 self-start">
            {(
              [
                { value: "all", label: "All Saved" },
                { value: "to_watch", label: "To Watch" },
                { value: "watched", label: "Watched" },
              ] as { value: FilterMode; label: string }[]
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setFilter(tab.value)}
                className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  filter === tab.value
                    ? "bg-[var(--ink)] text-[var(--canvas)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {!session ? (
        <div className="mt-12 flex flex-col items-center justify-center gap-4 rounded-xl border border-[var(--hairline)] bg-[var(--surface)]/80 px-6 py-20 text-center">
          <p className="font-display text-xl font-semibold text-[var(--ink)]">
            Sign in to access your Watchlist
          </p>
          <p className="max-w-sm text-sm text-[var(--ink-muted)]">
            Keep track of the movies and shows you want to watch next.
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuth("login")}
              className="inline-flex h-10 cursor-pointer items-center rounded-md bg-[var(--ink)] px-5 text-sm font-medium text-[var(--canvas)] hover:opacity-88 transition-opacity"
            >
              Log in / Sign up
            </button>
            <Link
              href="/explore"
              className="inline-flex h-10 items-center gap-2 rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-5 text-sm font-medium text-[var(--ink)] hover:border-[var(--ink-muted)] transition-colors"
            >
              <span>Browse Explore</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      ) : visible.length === 0 ? (
        <div className="mt-12 flex flex-col items-center justify-center gap-4 rounded-xl border border-[var(--hairline)] bg-[var(--surface)]/70 px-6 py-20 text-center">
          <p className="font-display text-xl font-semibold text-[var(--ink)]">
            {items.length === 0 ? "Your watchlist is empty" : "No titles in this view"}
          </p>
          <p className="max-w-sm text-sm text-[var(--ink-muted)]">
            {items.length === 0
              ? "Explore movies and shows and save titles you want to revisit."
              : "Switch tabs above to see your other saved titles."}
          </p>
          <Link
            href="/explore"
            className="mt-2 inline-flex h-10 items-center gap-2 rounded-md bg-[var(--ink)] px-5 text-sm font-medium text-[var(--canvas)] hover:opacity-88 transition-opacity"
          >
            <span>Browse Explore</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-[var(--hairline)]">
          {visible.map((entry, idx) => (
            <motion.li
              key={entry.movieId}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: idx * 0.04 }}
              className="flex flex-col gap-5 py-6 sm:flex-row sm:items-center"
            >
              <Link
                href={`/movie/${entry.movieId}?from=watchlist`}
                onClick={() => setLastOrigin("watchlist")}
                className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-lg border border-[var(--hairline)] sm:w-44"
                style={{ backgroundColor: entry.accentTone }}
              >
                {(entry.backdropUrl || entry.posterUrl) && (
                  <img
                    src={entry.backdropUrl || entry.posterUrl || ""}
                    alt={entry.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                )}
              </Link>

              <div className="min-w-0 flex-1 space-y-1">
                <Link
                  href={`/movie/${entry.movieId}?from=watchlist`}
                  onClick={() => setLastOrigin("watchlist")}
                  className="font-display text-xl font-semibold tracking-tight text-[var(--ink)] hover:text-[var(--accent)] transition-colors"
                >
                  {entry.title}
                </Link>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)] font-mono tabular-nums">
                  <span>{entry.year}</span>
                  {entry.runtime > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{entry.runtime} min</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{entry.rating.toFixed(1)}</span>
                  {entry.director && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans">{entry.director}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    updateWatchlistStatus(
                      entry.movieId,
                      entry.status === "watched" ? "to_watch" : "watched"
                    )
                  }
                  className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    entry.status === "watched"
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink-muted)]"
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{entry.status === "watched" ? "Watched" : "Mark watched"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRemove(entry)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink-muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer"
                  aria-label={`Remove ${entry.title} from watchlist`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}
