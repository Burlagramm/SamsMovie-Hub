"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Search, User, X } from "lucide-react";
import type { CatalogResponse, MatchedPerson, Movie, MovieCategory } from "@/lib/types";
import { CURATED_GENRES } from "@/lib/curatedCatalog";
import {
  deduplicateMovies,
  extractMatchedPeople,
  movieMatchesGenreLabel,
  rankAndFilterMovies,
} from "@/lib/searchRanking";
import { FilmCard } from "./FilmCard";

const CATEGORIES: { value: MovieCategory; label: string }[] = [
  { value: "trending", label: "Trending" },
  { value: "top_rated", label: "Top Rated" },
  { value: "now_playing", label: "Now Playing" },
  { value: "upcoming", label: "Upcoming" },
];

interface ArchiveBrowserProps {
  initialData: CatalogResponse;
  initialQuery?: string;
}

export function ArchiveBrowser({ initialData, initialQuery = "" }: ArchiveBrowserProps) {
  const [category, setCategory] = useState<MovieCategory>("trending");
  const [genre, setGenre] = useState<string>("All");
  const [query, setQuery] = useState<string>(initialQuery);
  const [page, setPage] = useState<number>(initialData.page);
  const [movies, setMovies] = useState<Movie[]>(
    initialQuery
      ? rankAndFilterMovies(initialData.results, initialQuery)
      : deduplicateMovies(initialData.results)
  );
  const [matchedPeople, setMatchedPeople] = useState<MatchedPerson[]>(
    initialQuery
      ? initialData.matchedPeople ?? extractMatchedPeople(initialData.results, initialQuery)
      : []
  );
  const catalogPoolRef = useRef<Movie[]>(deduplicateMovies(initialData.results));
  const isFirstRenderRef = useRef(true);
  const [totalPages, setTotalPages] = useState<number>(initialData.totalPages);
  const [source, setSource] = useState<"tmdb" | "curated">(initialData.source);
  const [loading, setLoading] = useState<boolean>(false);
  const debounceRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchResults = useCallback(
    async (opts: { q: string; cat: MovieCategory; gen: string; pg: number }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      try {
        const trimmed = opts.q.trim();
        const url = trimmed
          ? `/api/tmdb/search?q=${encodeURIComponent(trimmed)}&page=${opts.pg}`
          : `/api/tmdb/discover?category=${opts.cat}&genre=${encodeURIComponent(opts.gen)}&page=${opts.pg}`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;
        const data: CatalogResponse = await res.json();

        if (!trimmed) {
          const deduped = deduplicateMovies(data.results);
          catalogPoolRef.current = deduped;
          setMovies(
            opts.gen !== "All"
              ? deduped.filter((m) => movieMatchesGenreLabel(m, opts.gen))
              : deduped
          );
          setMatchedPeople([]);
        } else {
          // Merge current catalog pool when single-letter or sparse TMDB search occurs
          const merged =
            trimmed.length === 1 || data.results.length < 5
              ? deduplicateMovies([...data.results, ...catalogPoolRef.current])
              : deduplicateMovies(data.results);
          let ranked = rankAndFilterMovies(merged, trimmed);
          if (opts.gen !== "All") {
            ranked = ranked.filter((m) => movieMatchesGenreLabel(m, opts.gen));
          }
          setMovies(ranked);
          setMatchedPeople(
            data.matchedPeople && data.matchedPeople.length > 0
              ? data.matchedPeople
              : extractMatchedPeople(ranked, trimmed)
          );
        }
        setTotalPages(data.totalPages);
        setSource(data.source);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setMovies([]);
          setMatchedPeople([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      void fetchResults({ q: query, cat: category, gen: genre, pg: page });
    }, 180);

    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [category, genre, query, page, fetchResults]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    setPage(1);
    void fetchResults({ q: query, cat: category, gen: genre, pg: 1 });
  };

  const handleCategoryChange = (next: MovieCategory) => {
    setCategory(next);
    setPage(1);
    setQuery("");
  };

  const handleGenreChange = (next: string) => {
    setGenre(next);
    setPage(1);
  };

  const handleClearFilters = () => {
    setQuery("");
    setGenre("All");
    setCategory("trending");
    setPage(1);
  };

  const hasActiveFilters = Boolean(query.trim()) || genre !== "All" || category !== "trending";

  return (
    <div className="mx-auto max-w-[1320px] px-6 py-12 md:px-10 md:py-16">
      <div className="flex flex-col gap-6 border-b border-[var(--hairline)] pb-10 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl space-y-2">
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            Film Index
          </p>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-[var(--ink)] md:text-5xl">
            Archive
          </h1>
          <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
            Filter releases by mood, browse categories, or search directly by title or genre.
          </p>
        </div>

        {/* Inline live search form supporting Enter without page reload */}
        <form onSubmit={handleSearchSubmit} className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search titles, directors, actors, or genres..."
            aria-label="Search archive movies, shows, and people"
            className="h-11 w-full rounded-md border border-[var(--hairline)] bg-[var(--surface)]/92 pl-10 pr-9 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] transition-colors focus:border-[var(--ink-muted)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setPage(1);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </form>
      </div>

      {/* Category tabs, Genre selector & Clear filters */}
      <div className="flex flex-col gap-5 py-7 md:flex-row md:items-center md:justify-between">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[var(--hairline)] bg-[var(--surface)]/90 p-1">
          {CATEGORIES.map((tab) => {
            const active = category === tab.value && !query.trim();
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => handleCategoryChange(tab.value)}
                className={`relative rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? "text-[var(--canvas)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="archive-category-pill"
                    className="absolute inset-0 rounded-md bg-[var(--ink)]"
                    transition={{ type: "spring", stiffness: 450, damping: 34 }}
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5">
            <label htmlFor="genre-filter" className="whitespace-nowrap text-xs text-[var(--ink-muted)]">
              Genre
            </label>
            <select
              id="genre-filter"
              value={genre}
              onChange={(e) => handleGenreChange(e.target.value)}
              className="h-9 cursor-pointer rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] focus:border-[var(--ink-muted)] focus:outline-none"
            >
              {CURATED_GENRES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="h-9 cursor-pointer whitespace-nowrap rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:border-[var(--ink-muted)] hover:text-[var(--ink)]"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Results grid */}
      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex min-h-[320px] items-center justify-center gap-2 text-sm text-[var(--ink-muted)]"
          >
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>Loading archive...</span>
          </motion.div>
        ) : movies.length === 0 && matchedPeople.length === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-xl border border-[var(--hairline)] bg-[var(--surface)]/80 p-10 text-center"
          >
            <p className="font-display text-lg font-medium text-[var(--ink)]">
              No matching titles or credits found
            </p>
            <p className="max-w-sm text-sm text-[var(--ink-muted)]">
              Try clearing your search term or switching back to All genres.
            </p>
            <button
              type="button"
              onClick={handleClearFilters}
              className="mt-2 cursor-pointer rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--ink)] hover:border-[var(--ink-muted)]"
            >
              Clear filters
            </button>
          </motion.div>
        ) : (
          <motion.div
            key={`${category}-${genre}-${query}-${page}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="space-y-8"
          >
            {query.trim() && matchedPeople.length > 0 && (
              <div className="border-b border-[var(--hairline)] pb-6">
                <p className="mb-3 text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                  Matching people
                </p>
                <div className="flex flex-wrap gap-2.5">
                  {matchedPeople.slice(0, 8).map((person) => (
                    <button
                      key={String(person.id)}
                      type="button"
                      onClick={() => {
                        setQuery(person.name);
                        setPage(1);
                      }}
                      className="inline-flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-left transition-colors hover:border-[var(--ink-muted)]"
                    >
                      {person.profileUrl ? (
                        <img
                          src={person.profileUrl}
                          alt={person.name}
                          referrerPolicy="no-referrer"
                          className="h-7 w-7 rounded-full object-cover"
                        />
                      ) : (
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)]">
                          <User className="h-3.5 w-3.5" />
                        </span>
                      )}
                      <span className="text-xs font-medium text-[var(--ink)]">
                        {person.name}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                        {person.creditCount} {person.creditCount === 1 ? "credit" : "credits"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {movies.length > 0 && (
              <div className="grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {movies.map((movie, idx) => (
                  <FilmCard
                    key={movie.id}
                    movie={movie}
                    variant="standard"
                    index={idx}
                    from="archive"
                  />
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pagination for live TMDB multi-page results */}
      {totalPages > 1 && (
        <div className="mt-16 flex items-center justify-between border-t border-[var(--hairline)] pt-6">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="cursor-pointer rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Previous
          </button>
          <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="cursor-pointer rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
