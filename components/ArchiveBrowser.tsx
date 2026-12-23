"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, Loader2, RefreshCw, Search, User, X } from "lucide-react";
import type { CatalogResponse, MatchedPerson, Movie, MovieCategory } from "@/lib/types";
import { CURATED_GENRES } from "@/lib/curatedCatalog";
import {
  deduplicateMovies,
  extractMatchedPeople,
  movieMatchesGenreLabel,
  rankAndFilterMovies,
} from "@/lib/searchRanking";
import {
  buildBrowseUrl,
  createSearchResultCache,
  makeBrowseKey,
  normalizeQuery,
  parseBrowseParams,
  shouldCommitResponse,
} from "@/lib/searchState";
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
  initialCategory?: MovieCategory;
  initialGenre?: string;
  initialPage?: number;
}

interface CachedArchiveResult {
  movies: Movie[];
  matchedPeople: MatchedPerson[];
  totalPages: number;
  source: "tmdb" | "curated";
}

const archiveCache = createSearchResultCache<CachedArchiveResult>({
  maxEntries: 40,
  ttlMs: 5 * 60 * 1000,
});

function deriveArchiveResults(
  rawResults: Movie[],
  rawMatchedPeople: MatchedPerson[] | undefined,
  opts: { q: string; gen: string; fallbackPool?: Movie[] }
): { movies: Movie[]; matchedPeople: MatchedPerson[] } {
  const trimmed = normalizeQuery(opts.q);
  if (!trimmed) {
    const deduped = deduplicateMovies(rawResults);
    return {
      movies:
        opts.gen !== "All"
          ? deduped.filter((m) => movieMatchesGenreLabel(m, opts.gen))
          : deduped,
      matchedPeople: [],
    };
  }
  const shouldMergePool =
    opts.fallbackPool &&
    opts.fallbackPool.length > 0 &&
    (trimmed.length === 1 || rawResults.length < 5);
  const merged = shouldMergePool
    ? deduplicateMovies([...rawResults, ...(opts.fallbackPool ?? [])])
    : deduplicateMovies(rawResults);
  let ranked = rankAndFilterMovies(merged, trimmed);
  if (opts.gen !== "All") {
    ranked = ranked.filter((m) => movieMatchesGenreLabel(m, opts.gen));
  }
  return {
    movies: ranked,
    matchedPeople:
      rawMatchedPeople && rawMatchedPeople.length > 0
        ? rawMatchedPeople
        : extractMatchedPeople(ranked, trimmed),
  };
}

export function ArchiveBrowser({
  initialData,
  initialQuery = "",
  initialCategory = "trending",
  initialGenre = "All",
  initialPage = 1,
}: ArchiveBrowserProps) {
  const initialDerived = useMemo(
    () =>
      deriveArchiveResults(initialData.results, initialData.matchedPeople, {
        q: initialQuery,
        gen: initialGenre,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [initialData, initialQuery, initialGenre]
  );

  const initialKey = makeBrowseKey("/archive", {
    q: initialQuery,
    category: initialCategory,
    genre: initialGenre,
    page: initialPage,
  });

  const [category, setCategory] = useState<MovieCategory>(initialCategory);
  const [genre, setGenre] = useState<string>(initialGenre);
  const [query, setQuery] = useState<string>(initialQuery);
  const [page, setPage] = useState<number>(initialPage);
  const [movies, setMovies] = useState<Movie[]>(initialDerived.movies);
  const [matchedPeople, setMatchedPeople] = useState<MatchedPerson[]>(
    initialDerived.matchedPeople
  );
  const [totalPages, setTotalPages] = useState<number>(initialData.totalPages);
  const [source, setSource] = useState<"tmdb" | "curated">(initialData.source);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [settledKey, setSettledKey] = useState<string>(initialKey);

  const catalogPoolRef = useRef<Movie[]>(
    initialQuery ? [] : deduplicateMovies(initialData.results)
  );
  const lastPropKeyRef = useRef(initialKey);
  const isFirstRenderRef = useRef(true);
  const skipNextEffectFetchRef = useRef(false);
  const debounceRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef<number>(0);

  const activeKey = makeBrowseKey("/archive", { q: query, category, genre, page });

  const syncBrowserUrl = useCallback(
    (next: { q: string; cat: MovieCategory; gen: string; pg: number }) => {
      if (typeof window === "undefined") return;
      const target = buildBrowseUrl(
        "/archive",
        { q: next.q, category: next.cat, genre: next.gen, page: next.pg },
        "trending"
      );
      const current = `${window.location.pathname}${window.location.search}`;
      if (current !== target) {
        window.history.replaceState(null, "", target);
      }
    },
    []
  );

  useEffect(() => {
    archiveCache.set(
      initialKey,
      {
        movies: initialDerived.movies,
        matchedPeople: initialDerived.matchedPeople,
        totalPages: initialData.totalPages,
        source: initialData.source,
      },
      initialDerived.movies.length > 0 || initialDerived.matchedPeople.length > 0
    );
  }, [initialDerived, initialKey, initialData.source, initialData.totalPages]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const parsed = parseBrowseParams(
      {
        q: sp.get("q"),
        category: sp.get("category"),
        cat: sp.get("cat"),
        genre: sp.get("genre"),
        page: sp.get("page"),
      },
      CATEGORIES.map((c) => c.value),
      "trending",
      { allowNullCategoryOnQuery: false, allowedGenres: CURATED_GENRES }
    );
    const nextCat = parsed.category ?? "trending";
    const urlKey = makeBrowseKey("/archive", { ...parsed, category: nextCat });
    if (urlKey === initialKey) return;

    setQuery(parsed.q);
    setCategory(nextCat);
    setGenre(parsed.genre);
    setPage(parsed.page);
    setErrorMessage(null);
    const cached = archiveCache.get(urlKey);
    if (cached) {
      setMovies(cached.movies);
      setMatchedPeople(cached.matchedPeople);
      setTotalPages(cached.totalPages);
      setSource(cached.source);
      setLoading(false);
      setSettledKey(urlKey);
      skipNextEffectFetchRef.current = true;
    } else {
      skipNextEffectFetchRef.current = true;
      void fetchResults({
        q: parsed.q,
        cat: nextCat,
        gen: parsed.genre,
        pg: parsed.page,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (lastPropKeyRef.current === initialKey) return;
    lastPropKeyRef.current = initialKey;
    abortRef.current?.abort();
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    requestIdRef.current += 1;

    setQuery(initialQuery);
    setCategory(initialCategory);
    setGenre(initialGenre);
    setPage(initialPage);
    setMovies(initialDerived.movies);
    setMatchedPeople(initialDerived.matchedPeople);
    setTotalPages(initialData.totalPages);
    setSource(initialData.source);
    setLoading(false);
    setErrorMessage(null);
    setSettledKey(initialKey);
    skipNextEffectFetchRef.current = true;
    if (!initialQuery) {
      catalogPoolRef.current = deduplicateMovies(initialData.results);
    }
  }, [
    initialCategory,
    initialData.results,
    initialData.source,
    initialData.totalPages,
    initialDerived,
    initialGenre,
    initialKey,
    initialPage,
    initialQuery,
  ]);

  const fetchResults = useCallback(
    async (
      opts: { q: string; cat: MovieCategory; gen: string; pg: number },
      fetchOptions?: { bypassCache?: boolean }
    ) => {
      const targetKey = makeBrowseKey("/archive", {
        q: opts.q,
        category: opts.cat,
        genre: opts.gen,
        page: opts.pg,
      });

      if (!fetchOptions?.bypassCache) {
        const cached = archiveCache.get(targetKey);
        if (cached) {
          abortRef.current?.abort();
          requestIdRef.current += 1;
          setMovies(cached.movies);
          setMatchedPeople(cached.matchedPeople);
          setTotalPages(cached.totalPages);
          setSource(cached.source);
          setErrorMessage(null);
          setLoading(false);
          setSettledKey(targetKey);
          return;
        }
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const reqId = ++requestIdRef.current;

      setLoading(true);
      setErrorMessage(null);
      try {
        const trimmed = normalizeQuery(opts.q);
        const url = trimmed
          ? `/api/tmdb/search?q=${encodeURIComponent(trimmed)}&page=${opts.pg}`
          : `/api/tmdb/discover?category=${encodeURIComponent(opts.cat)}&genre=${encodeURIComponent(opts.gen)}&page=${opts.pg}`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) {
          throw new Error(`Request failed (${res.status})`);
        }
        const data: CatalogResponse = await res.json();

        if (!shouldCommitResponse(reqId, requestIdRef.current, controller.signal.aborted)) {
          return;
        }

        if (!trimmed) {
          catalogPoolRef.current = deduplicateMovies(data.results);
        }

        const derived = deriveArchiveResults(data.results, data.matchedPeople, {
          q: trimmed,
          gen: opts.gen,
          fallbackPool: catalogPoolRef.current,
        });

        archiveCache.set(
          targetKey,
          {
            movies: derived.movies,
            matchedPeople: derived.matchedPeople,
            totalPages: data.totalPages,
            source: data.source,
          },
          derived.movies.length > 0 || derived.matchedPeople.length > 0
        );

        setMovies(derived.movies);
        setMatchedPeople(derived.matchedPeople);
        setTotalPages(data.totalPages);
        setSource(data.source);
        setErrorMessage(null);
        setSettledKey(targetKey);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        if (!shouldCommitResponse(reqId, requestIdRef.current, controller.signal.aborted)) {
          return;
        }
        setErrorMessage("Could not load archive results right now. Previous results are preserved.");
      } finally {
        if (shouldCommitResponse(reqId, requestIdRef.current, controller.signal.aborted)) {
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
    if (skipNextEffectFetchRef.current) {
      skipNextEffectFetchRef.current = false;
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

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      abortRef.current?.abort();
    };
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    setPage(1);
    syncBrowserUrl({ q: query, cat: category, gen: genre, pg: 1 });
    skipNextEffectFetchRef.current = true;
    void fetchResults({ q: query, cat: category, gen: genre, pg: 1 });
  };

  const handleCategoryChange = (next: MovieCategory) => {
    setCategory(next);
    setPage(1);
    setQuery("");
    setErrorMessage(null);
    syncBrowserUrl({ q: "", cat: next, gen: genre, pg: 1 });
  };

  const handleGenreChange = (next: string) => {
    setGenre(next);
    setPage(1);
    setErrorMessage(null);
    syncBrowserUrl({ q: query, cat: category, gen: next, pg: 1 });
  };

  const handleClearFilters = () => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    setQuery("");
    setGenre("All");
    setCategory("trending");
    setPage(1);
    setErrorMessage(null);
    syncBrowserUrl({ q: "", cat: "trending", gen: "All", pg: 1 });
    skipNextEffectFetchRef.current = true;
    void fetchResults({ q: "", cat: "trending", gen: "All", pg: 1 });
  };

  const hasActiveFilters = Boolean(query.trim()) || genre !== "All" || category !== "trending";
  const isPending = loading || settledKey !== activeKey;
  const showEmpty =
    !isPending && !errorMessage && movies.length === 0 && matchedPeople.length === 0;
  const showBlockingLoader = isPending && movies.length === 0 && matchedPeople.length === 0;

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
              const nextQ = e.target.value;
              setQuery(nextQ);
              setPage(1);
              setErrorMessage(null);
              syncBrowserUrl({ q: nextQ, cat: category, gen: genre, pg: 1 });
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
                setErrorMessage(null);
                syncBrowserUrl({ q: "", cat: category, gen: genre, pg: 1 });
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
          {isPending && (movies.length > 0 || matchedPeople.length > 0) && (
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Updating...</span>
            </span>
          )}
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

      {errorMessage && (
        <div
          role="alert"
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--hairline)] bg-[var(--surface)] px-4 py-3 text-xs text-[var(--ink)]"
        >
          <span className="inline-flex items-center gap-2 text-[var(--ink-muted)]">
            <AlertCircle className="h-4 w-4 text-[var(--accent)] shrink-0" />
            <span>{errorMessage}</span>
          </span>
          <button
            type="button"
            onClick={() =>
              void fetchResults(
                { q: query, cat: category, gen: genre, pg: page },
                { bypassCache: true }
              )
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--ink-muted)]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Results grid */}
      <AnimatePresence mode="wait">
        {showBlockingLoader ? (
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
        ) : showEmpty ? (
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
            key={settledKey}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: isPending ? 0.68 : 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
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
                        setErrorMessage(null);
                        syncBrowserUrl({ q: person.name, cat: category, gen: genre, pg: 1 });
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
            onClick={() => {
              const nextPg = Math.max(1, page - 1);
              setPage(nextPg);
              syncBrowserUrl({ q: query, cat: category, gen: genre, pg: nextPg });
            }}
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
            onClick={() => {
              const nextPg = Math.min(totalPages, page + 1);
              setPage(nextPg);
              syncBrowserUrl({ q: query, cat: category, gen: genre, pg: nextPg });
            }}
            className="cursor-pointer rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
