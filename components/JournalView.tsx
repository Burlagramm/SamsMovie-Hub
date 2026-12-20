"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, Star, Trash2 } from "lucide-react";
import type { MovieReview } from "@/lib/types";
import { deleteUserReview, getUserReviews, setLastOrigin } from "@/lib/storage";

interface JournalViewProps {
  seededReviews: MovieReview[];
}

export function JournalView({ seededReviews }: JournalViewProps) {
  const [userReviews, setUserReviews] = useState<MovieReview[]>([]);
  const [filterSource, setFilterSource] = useState<"all" | "user" | "community">("all");
  const [minRating, setMinRating] = useState<number>(0);

  useEffect(() => {
    const sync = () => setUserReviews(getUserReviews());
    sync();
    window.addEventListener("samsmovie:storage", sync);
    return () => window.removeEventListener("samsmovie:storage", sync);
  }, []);

  const combined = [...userReviews, ...seededReviews].filter((rev) => {
    if (filterSource === "user" && rev.source !== "user") return false;
    if (filterSource === "community" && rev.source !== "tmdb") return false;
    if (rev.rating < minRating) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-[1320px] px-6 py-12 md:px-10 md:py-16">
      <div className="flex flex-col gap-6 border-b border-[var(--hairline)] pb-10 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2 max-w-xl">
          <p className="text-xs font-medium text-[var(--ink-muted)]">Criticism &amp; Notes</p>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-[var(--ink)] md:text-5xl">
            Journal
          </h1>
          <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
            A unified ledger of audience notes alongside your own saved film reviews.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--hairline)] bg-[var(--surface)] p-1">
            {(
              [
                { value: "all", label: "All Notes" },
                { value: "user", label: "Your Reviews" },
                { value: "community", label: "Community" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setFilterSource(tab.value)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  filterSource === tab.value
                    ? "bg-[var(--ink)] text-[var(--canvas)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={minRating}
            onChange={(e) => setMinRating(Number(e.target.value))}
            className="h-9 rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] focus:outline-none cursor-pointer"
            aria-label="Filter by minimum rating"
          >
            <option value={0}>Any rating</option>
            <option value={7}>7+ / 10</option>
            <option value={8}>8+ / 10</option>
            <option value={9}>9+ / 10</option>
          </select>
        </div>
      </div>

      {combined.length === 0 ? (
        <div className="mt-12 rounded-xl border border-[var(--hairline)] bg-[var(--surface)]/70 p-16 text-center">
          <p className="font-display text-lg font-medium text-[var(--ink)]">
            No reviews match your filter
          </p>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Open any film monograph from the archive to publish a review.
          </p>
          <Link
            href="/archive"
            className="mt-5 inline-flex h-10 items-center rounded-md bg-[var(--ink)] px-5 text-sm font-medium text-[var(--canvas)]"
          >
            Browse films
          </Link>
        </div>
      ) : (
        <div className="mt-4 divide-y divide-[var(--hairline)]">
          {combined.map((rev, idx) => (
            <motion.article
              key={rev.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: Math.min(idx * 0.04, 0.25) }}
              className="grid grid-cols-1 gap-4 py-9 md:grid-cols-12 md:gap-8"
            >
              <div className="space-y-1.5 md:col-span-3">
                <Link
                  href={`/movie/${rev.movieId}?from=journal`}
                  onClick={() => setLastOrigin("journal")}
                  className="group inline-flex items-center gap-1 font-display text-base font-semibold text-[var(--ink)] hover:text-[var(--accent)] transition-colors"
                >
                  <span>{rev.movieTitle || "Featured Film"}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
                <p className="text-xs text-[var(--ink-muted)]">
                  {rev.author}
                  {rev.source === "user" && " · You"}
                </p>
                <p className="font-mono text-xs text-[var(--ink-muted)] tabular-nums">
                  {new Date(rev.createdAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </div>

              <div className="space-y-2.5 md:col-span-7">
                <h2 className="font-serif text-2xl font-medium leading-snug text-[var(--ink)]">
                  {rev.title}
                </h2>
                <p className="text-sm leading-relaxed text-[var(--ink-muted)] whitespace-pre-line">
                  {rev.content}
                </p>
              </div>

              <div className="flex items-start justify-between md:col-span-2 md:justify-end gap-4">
                <span className="inline-flex items-center gap-1 font-mono text-sm font-medium tabular-nums text-[var(--ink)]">
                  <Star className="h-3.5 w-3.5 fill-[var(--accent)] text-[var(--accent)]" />
                  {rev.rating}/10
                </span>
                {rev.source === "user" && (
                  <button
                    type="button"
                    onClick={() => deleteUserReview(rev.id)}
                    className="text-[var(--ink-muted)] transition-colors hover:text-[var(--accent)] cursor-pointer"
                    aria-label="Delete review"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </motion.article>
          ))}
        </div>
      )}
    </div>
  );
}
