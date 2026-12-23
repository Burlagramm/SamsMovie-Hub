"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, ArrowUpRight, Film, Loader2, Search, User, X } from "lucide-react";
import { useAppContext } from "./AppProvider";
import {
  deduplicateMovies,
  extractMatchedPeople,
  rankAndFilterMovies,
} from "@/lib/searchRanking";
import {
  createSearchResultCache,
  normalizeQuery,
  shouldCommitResponse,
} from "@/lib/searchState";
import { setLastExploreUrl, setLastOrigin } from "@/lib/storage";
import type { CatalogResponse, MatchedPerson, Movie } from "@/lib/types";

interface CachedOverlayResult {
  results: Movie[];
  matchedPeople: MatchedPerson[];
  source: "tmdb" | "curated";
}

const overlaySearchCache = createSearchResultCache<CachedOverlayResult>({
  maxEntries: 50,
  ttlMs: 5 * 60 * 1000,
});

export function SearchOverlay() {
  const { isSearchOpen, closeSearch } = useAppContext();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Movie[]>([]);
  const [matchedPeople, setMatchedPeople] = useState<MatchedPerson[]>([]);
  const catalogPoolRef = useRef<Movie[]>([]);
  const [source, setSource] = useState<"tmdb" | "curated">("curated");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [settledQuery, setSettledQuery] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const debounceRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const runSearch = useCallback(async (rawQuery: string) => {
    const trimmed = normalizeQuery(rawQuery);
    const cacheKey = trimmed.toLowerCase() || "__default__";

    const cached = overlaySearchCache.get(cacheKey);
    if (cached) {
      abortRef.current?.abort();
      requestIdRef.current += 1;
      setResults(cached.results);
      setMatchedPeople(cached.matchedPeople);
      setSource(cached.source);
      setErrorMessage(null);
      setLoading(false);
      setSettledQuery(trimmed);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++requestIdRef.current;

    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch(
        `/api/tmdb/search?q=${encodeURIComponent(trimmed)}`,
        { signal: controller.signal }
      );
      if (!res.ok) {
        throw new Error(`Search failed (${res.status})`);
      }
      const data: CatalogResponse = await res.json();

      if (!shouldCommitResponse(reqId, requestIdRef.current, controller.signal.aborted)) {
        return;
      }

      let nextResults: Movie[];
      let nextPeople: MatchedPerson[];

      if (!trimmed) {
        const deduped = deduplicateMovies(data.results);
        catalogPoolRef.current = deduped;
        nextResults = deduped.slice(0, 10);
        nextPeople = [];
      } else {
        // Merge with current catalog pool if sparse / single-letter query; preserves credit match metadata
        const merged =
          trimmed.length === 1 || data.results.length < 5
            ? deduplicateMovies([...data.results, ...catalogPoolRef.current])
            : deduplicateMovies(data.results);
        const ranked = rankAndFilterMovies(merged, trimmed);
        nextResults = ranked.slice(0, 12);
        nextPeople =
          data.matchedPeople && data.matchedPeople.length > 0
            ? data.matchedPeople
            : extractMatchedPeople(ranked, trimmed);
      }

      overlaySearchCache.set(
        cacheKey,
        { results: nextResults, matchedPeople: nextPeople, source: data.source },
        nextResults.length > 0 || nextPeople.length > 0
      );

      setResults(nextResults);
      setMatchedPeople(nextPeople);
      setSource(data.source);
      setErrorMessage(null);
      setSettledQuery(trimmed);
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      if (!shouldCommitResponse(reqId, requestIdRef.current, controller.signal.aborted)) {
        return;
      }
      const fallback = trimmed ? rankAndFilterMovies(catalogPoolRef.current, trimmed) : [];
      if (fallback.length > 0) {
        setResults(fallback.slice(0, 12));
        setMatchedPeople(extractMatchedPeople(fallback, trimmed));
        setErrorMessage(null);
        setSettledQuery(trimmed);
      } else {
        // Preserve existing valid results and show non-destructive error instead of false "No results"
        setErrorMessage("Search is temporarily unavailable. Try again in a moment.");
      }
    } finally {
      if (shouldCommitResponse(reqId, requestIdRef.current, controller.signal.aborted)) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (isSearchOpen) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isSearchOpen]);

  useEffect(() => {
    if (!isSearchOpen) return;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      void runSearch(query);
    }, 180);

    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [query, isSearchOpen, runSearch]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      abortRef.current?.abort();
    };
  }, []);

  const navigateToExplore = (raw: string) => {
    const trimmed = normalizeQuery(raw);
    const target = trimmed ? `/explore?q=${encodeURIComponent(trimmed)}` : "/explore";
    setLastExploreUrl(target);
    closeSearch();
    router.push(target);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    navigateToExplore(query);
  };

  const handleClear = () => {
    setQuery("");
    setMatchedPeople([]);
    setErrorMessage(null);
    inputRef.current?.focus();
  };

  const handleOpenMovie = () => {
    setLastOrigin("search");
    closeSearch();
  };

  const handleSeeAllInArchive = () => {
    navigateToExplore(query);
  };

  const trimmedQuery = normalizeQuery(query);
  const isPending = loading || settledQuery !== trimmedQuery;
  const showEmpty =
    !isPending &&
    !errorMessage &&
    settledQuery === trimmedQuery &&
    results.length === 0 &&
    matchedPeople.length === 0;

  return (
    <AnimatePresence>
      {isSearchOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-20 pb-10"
          onClick={closeSearch}
          role="dialog"
          aria-modal="true"
          aria-label="Search films, shows, and people"
        >
          <motion.div
            initial={{ opacity: 0, y: -18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-2xl overflow-hidden rounded-xl border border-[var(--hairline)] bg-[var(--surface)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-3 border-b border-[var(--hairline)] px-5 py-4"
            >
              <Search className="h-4 w-4 text-[var(--ink-muted)] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setErrorMessage(null);
                }}
                placeholder="Search title, director, actor, or genre..."
                aria-label="Search movies, shows, and people"
                className="w-full bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
              />
              {isPending && (
                <Loader2 className="h-4 w-4 animate-spin text-[var(--ink-muted)] shrink-0" />
              )}
              {query && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="rounded px-2 py-1 text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer shrink-0 whitespace-nowrap"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={closeSearch}
                className="inline-flex h-7 w-7 items-center justify-center rounded text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer shrink-0"
                aria-label="Close search"
              >
                <X className="h-4 w-4" />
              </button>
            </form>

            {errorMessage && (
              <div className="flex items-center gap-2 border-b border-[var(--hairline)] bg-[var(--canvas)] px-5 py-2.5 text-xs text-[var(--ink-muted)]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                <span className="flex-1">{errorMessage}</span>
                <button
                  type="button"
                  onClick={() => void runSearch(query)}
                  className="cursor-pointer font-medium text-[var(--ink)] hover:text-[var(--accent)]"
                >
                  Retry
                </button>
              </div>
            )}

            <div className="max-h-[60vh] overflow-y-auto p-3">
              {isPending && results.length === 0 && matchedPeople.length === 0 ? (
                <div className="flex items-center justify-center gap-2 px-4 py-12 text-sm text-[var(--ink-muted)]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Searching catalog and credits...</span>
                </div>
              ) : showEmpty ? (
                <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
                  <p className="text-sm text-[var(--ink-muted)]">
                    No titles or credits matched &ldquo;{query}&rdquo;.
                  </p>
                  <button
                    type="button"
                    onClick={handleClear}
                    className="rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--ink-muted)] cursor-pointer"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className={`space-y-3 transition-opacity ${isPending ? "opacity-70" : "opacity-100"}`}>
                  {trimmedQuery && matchedPeople.length > 0 && (
                    <div className="border-b border-[var(--hairline)] px-2 pb-3">
                      <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                        People
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {matchedPeople.slice(0, 5).map((person) => (
                          <button
                            key={String(person.id)}
                            type="button"
                            onClick={() => setQuery(person.name)}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--hairline)] bg-[var(--canvas)] px-2.5 py-1.5 text-left transition-colors hover:border-[var(--ink-muted)]"
                          >
                            {person.profileUrl ? (
                              <img
                                src={person.profileUrl}
                                alt={person.name}
                                referrerPolicy="no-referrer"
                                className="h-6 w-6 rounded-full object-cover"
                              />
                            ) : (
                              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)]">
                                <User className="h-3.5 w-3.5" />
                              </span>
                            )}
                            <span className="text-xs font-medium text-[var(--ink)]">
                              {person.name}
                            </span>
                            <span className="font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                              {person.creditCount}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {results.length > 0 && (
                    <ul className="divide-y divide-[var(--hairline)]">
                      {results.map((movie) => (
                        <li key={movie.id}>
                          <Link
                            href={`/movie/${movie.id}?from=search`}
                            onClick={handleOpenMovie}
                            className="group flex items-center gap-4 rounded-lg px-3 py-3 transition-colors hover:bg-[var(--surface-subtle)]"
                          >
                            <div
                              className="relative h-14 w-20 shrink-0 overflow-hidden rounded-md"
                              style={{ backgroundColor: movie.accentTone }}
                            >
                              {movie.backdropUrl || movie.posterUrl ? (
                                <img
                                  src={movie.backdropUrl || movie.posterUrl || ""}
                                  alt={movie.title}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-white/60">
                                  <Film className="h-4 w-4" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-display text-sm font-semibold text-[var(--ink)]">
                                {movie.title}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--ink-muted)] font-mono tabular-nums">
                                <span>{movie.year}</span>
                                <span aria-hidden="true">·</span>
                                <span>{movie.rating.toFixed(1)}</span>
                                {movie.genres[0] && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-sans">
                                      {movie.genres.slice(0, 2).join(" / ")}
                                    </span>
                                  </>
                                )}
                              </div>
                              {movie.matchLabel && (
                                <p className="mt-0.5 truncate text-xs font-medium text-[var(--accent)]">
                                  {movie.matchLabel}
                                </p>
                              )}
                            </div>
                            <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--ink-muted)] opacity-0 transition-opacity group-hover:opacity-100" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-[var(--hairline)] px-5 py-3 text-xs text-[var(--ink-muted)]">
              <span className="truncate">
                Press Enter to view all results in Explore
              </span>
              <button
                type="button"
                onClick={handleSeeAllInArchive}
                className="font-medium text-[var(--ink)] hover:text-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open in Explore
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
