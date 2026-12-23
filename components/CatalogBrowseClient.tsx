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
  EXPLORE_RESET_EVENT,
  buildBrowseUrl,
  createSearchResultCache,
  filterMoviesByCategoryScope,
  makeBrowseKey,
  normalizeQuery,
  parseBrowseParams,
  shouldCommitResponse,
} from "@/lib/searchState";
import { setLastExploreUrl, type NavOrigin } from "@/lib/storage";
import { FilmCard } from "./FilmCard";

interface CategoryTab {
  value: MovieCategory;
  label: string;
}

interface CatalogBrowseClientProps {
  title: string;
  description: string;
  eyebrow: string;
  categories: CategoryTab[];
  initialCategory: MovieCategory | null;
  defaultCategory?: MovieCategory;
  initialData: CatalogResponse;
  initialQuery?: string;
  initialGenre?: string;
  initialPage?: number;
  basePath?: string;
  from: NavOrigin;
  filterMediaType?: "movie" | "tv" | "all";
  layoutId: string;
}

interface CachedBrowseResult {
  movies: Movie[];
  matchedPeople: MatchedPerson[];
  totalPages: number;
  source: "tmdb" | "curated";
}

// Module-level bounded TTL cache persists valid results across /explore <-> /movie/[id] transitions
const browseResultCache = createSearchResultCache<CachedBrowseResult>({
  maxEntries: 60,
  ttlMs: 5 * 60 * 1000,
});

function deriveMoviesAndPeople(
  rawResults: Movie[],
  rawMatchedPeople: MatchedPerson[] | undefined,
  opts: {
    q: string;
    cat: MovieCategory | null;
    gen: string;
    filterMediaType: "movie" | "tv" | "all";
    fallbackPool?: Movie[];
  }
): { movies: Movie[]; matchedPeople: MatchedPerson[] } {
  const trimmed = normalizeQuery(opts.q);

  if (!trimmed) {
    const scoped = filterMoviesByCategoryScope(
      deduplicateMovies(rawResults),
      opts.cat,
      opts.filterMediaType
    );
    const movies =
      opts.gen !== "All"
        ? scoped.filter((m) => movieMatchesGenreLabel(m, opts.gen))
        : scoped;
    return { movies, matchedPeople: [] };
  }

  const shouldMergePool =
    opts.fallbackPool &&
    opts.fallbackPool.length > 0 &&
    (trimmed.length === 1 || rawResults.length < 5);

  const merged = shouldMergePool
    ? deduplicateMovies([...rawResults, ...(opts.fallbackPool ?? [])])
    : deduplicateMovies(rawResults);

  let ranked = rankAndFilterMovies(merged, trimmed);
  ranked = filterMoviesByCategoryScope(ranked, opts.cat, opts.filterMediaType);
  if (opts.gen !== "All") {
    ranked = ranked.filter((m) => movieMatchesGenreLabel(m, opts.gen));
  }

  // Keep matchedPeople derived from the un-tab-filtered response when available so
  // users can always see matching people and click "Search all categories" if a tab is narrow.
  const basePeople =
    rawMatchedPeople && rawMatchedPeople.length > 0
      ? rawMatchedPeople
      : extractMatchedPeople(ranked, trimmed);

  return {
    movies: ranked,
    matchedPeople: basePeople,
  };
}

export function CatalogBrowseClient({
  title,
  description,
  eyebrow,
  categories,
  initialCategory,
  defaultCategory,
  initialData,
  initialQuery = "",
  initialGenre = "All",
  initialPage = 1,
  basePath,
  from,
  filterMediaType = "all",
  layoutId,
}: CatalogBrowseClientProps) {
  const resolvedBasePath = basePath ?? (from === "movies" ? "/movies" : from === "tv" ? "/tv" : "/explore");
  const resetCategory = defaultCategory ?? initialCategory ?? categories[0]?.value ?? "trending";
  const cacheScope = `${resolvedBasePath}:${filterMediaType}`;

  const initialDerived = useMemo(
    () =>
      deriveMoviesAndPeople(initialData.results, initialData.matchedPeople, {
        q: initialQuery,
        cat: initialCategory,
        gen: initialGenre,
        filterMediaType,
      }),
    // Only compute once per incoming SSR snapshot below
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [initialData, initialQuery, initialCategory, initialGenre, filterMediaType]
  );

  const initialKey = makeBrowseKey(cacheScope, {
    q: initialQuery,
    category: initialCategory,
    genre: initialGenre,
    page: initialPage,
  });

  const [category, setCategory] = useState<MovieCategory | null>(initialCategory);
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

  const activeKey = makeBrowseKey(cacheScope, {
    q: query,
    category,
    genre,
    page,
  });

  const syncBrowserUrl = useCallback(
    (next: { q: string; cat: MovieCategory | null; gen: string; pg: number }) => {
      if (typeof window === "undefined") return;
      const target = buildBrowseUrl(
        resolvedBasePath,
        { q: next.q, category: next.cat, genre: next.gen, page: next.pg },
        resetCategory
      );
      if (from === "explore") {
        setLastExploreUrl(target);
      }
      const current = `${window.location.pathname}${window.location.search}`;
      if (current !== target) {
        window.history.replaceState(null, "", target);
      }
    },
    [from, resetCategory, resolvedBasePath]
  );

  // Seed module cache with valid SSR snapshot so returning via Back is instant & safe.
  useEffect(() => {
    const hasResults =
      initialDerived.movies.length > 0 || initialDerived.matchedPeople.length > 0;
    browseResultCache.set(
      initialKey,
      {
        movies: initialDerived.movies,
        matchedPeople: initialDerived.matchedPeople,
        totalPages: initialData.totalPages,
        source: initialData.source,
      },
      hasResults
    );
  }, [initialDerived, initialKey, initialData.source, initialData.totalPages]);

  // Recover if browser Back/Forward restores a URL query string whose Next.js router-cached
  // SSR props were stale (e.g., original /explore before history.replaceState updated ?q=...).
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
      categories.map((c) => c.value),
      resetCategory,
      { allowNullCategoryOnQuery: from === "explore", allowedGenres: CURATED_GENRES }
    );
    const urlKey = makeBrowseKey(cacheScope, parsed);
    if (urlKey === initialKey) return;

    setQuery(parsed.q);
    setCategory(parsed.category);
    setGenre(parsed.genre);
    setPage(parsed.page);
    setErrorMessage(null);
    const cached = browseResultCache.get(urlKey);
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
        cat: parsed.category,
        gen: parsed.genre,
        pg: parsed.page,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep local state in sync when App Router delivers new SSR searchParams (e.g. Back/Forward or SearchOverlay Enter)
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

  // Always keep lastExploreUrl synced while viewing Explore
  useEffect(() => {
    if (from !== "explore") return;
    const target = buildBrowseUrl(
      resolvedBasePath,
      { q: query, category, genre, page },
      resetCategory
    );
    setLastExploreUrl(target);
  }, [category, from, genre, page, query, resetCategory, resolvedBasePath]);

  const fetchResults = useCallback(
    async (
      opts: { q: string; cat: MovieCategory | null; gen: string; pg: number },
      fetchOptions?: { bypassCache?: boolean }
    ) => {
      const targetKey = makeBrowseKey(cacheScope, {
        q: opts.q,
        category: opts.cat,
        genre: opts.gen,
        page: opts.pg,
      });

      const trimmed = normalizeQuery(opts.q);

      if (!fetchOptions?.bypassCache) {
        const cached = browseResultCache.get(targetKey);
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
        // Always hit /api/tmdb/search when a query is present so actor/director/crew credits
        // remain searchable even when a category tab or genre filter is active.
        const activeCat = opts.cat ?? resetCategory;
        const url = trimmed
          ? `/api/tmdb/search?q=${encodeURIComponent(trimmed)}&page=${opts.pg}`
          : `/api/tmdb/discover?category=${encodeURIComponent(activeCat)}&genre=${encodeURIComponent(opts.gen)}&page=${opts.pg}`;

        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) {
          throw new Error(`Request failed (${res.status})`);
        }
        const data: CatalogResponse = await res.json();

        if (!shouldCommitResponse(reqId, requestIdRef.current, controller.signal.aborted)) {
          return;
        }

        if (!trimmed) {
          catalogPoolRef.current = deduplicateMovies(
            filterMoviesByCategoryScope(data.results, opts.cat, filterMediaType)
          );
        }

        const derived = deriveMoviesAndPeople(data.results, data.matchedPeople, {
          q: trimmed,
          cat: opts.cat,
          gen: opts.gen,
          filterMediaType,
          fallbackPool: catalogPoolRef.current,
        });

        const hasResults = derived.movies.length > 0 || derived.matchedPeople.length > 0;
        browseResultCache.set(
          targetKey,
          {
            movies: derived.movies,
            matchedPeople: derived.matchedPeople,
            totalPages: data.totalPages,
            source: data.source,
          },
          hasResults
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
        // Never overwrite valid rendered results with empty arrays on transient errors.
        setErrorMessage("Could not load results right now. Your previous results are preserved.");
      } finally {
        if (shouldCommitResponse(reqId, requestIdRef.current, controller.signal.aborted)) {
          setLoading(false);
        }
      }
    },
    [cacheScope, filterMediaType, resetCategory]
  );

  // Listen for explicit Explore nav clicks to cleanly reset filters & reload default items,
  // distinct from pressing Browser Back or clicking "Back to Explore".
  useEffect(() => {
    if (from !== "explore") return;
    const handleExplicitReset = () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      abortRef.current?.abort();
      setQuery("");
      setGenre("All");
      setCategory(resetCategory);
      setPage(1);
      setErrorMessage(null);
      syncBrowserUrl({ q: "", cat: resetCategory, gen: "All", pg: 1 });
      skipNextEffectFetchRef.current = true;
      void fetchResults(
        { q: "", cat: resetCategory, gen: "All", pg: 1 },
        { bypassCache: true }
      );
    };
    window.addEventListener(EXPLORE_RESET_EVENT, handleExplicitReset);
    return () => window.removeEventListener(EXPLORE_RESET_EVENT, handleExplicitReset);
  }, [fetchResults, from, resetCategory, syncBrowserUrl]);

  // Debounced client fetch when user changes filters/query/page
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

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      abortRef.current?.abort();
    };
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const nextCat = query.trim() ? category : category ?? resetCategory;
    setPage(1);
    syncBrowserUrl({ q: query, cat: nextCat, gen: genre, pg: 1 });
    skipNextEffectFetchRef.current = true;
    void fetchResults({ q: query, cat: nextCat, gen: genre, pg: 1 });
  };

  const handleClearFilters = () => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    setQuery("");
    setGenre("All");
    setCategory(resetCategory);
    setPage(1);
    setErrorMessage(null);
    syncBrowserUrl({ q: "", cat: resetCategory, gen: "All", pg: 1 });
    skipNextEffectFetchRef.current = true;
    void fetchResults({ q: "", cat: resetCategory, gen: "All", pg: 1 });
  };

  const trimmedQuery = normalizeQuery(query);
  const activeCategoryLabel = categories.find((t) => t.value === category)?.label ?? null;
  const hasActiveFilters =
    Boolean(trimmedQuery) || genre !== "All" || category !== resetCategory;

  const isPending = loading || settledKey !== activeKey;
  const showEmpty =
    !isPending && !errorMessage && movies.length === 0 && matchedPeople.length === 0;
  const showBlockingLoader = isPending && movies.length === 0 && matchedPeople.length === 0;

  return (
    <div className="mx-auto max-w-[1320px] px-5 py-12 md:px-10 md:py-16">
      <div className="flex flex-col gap-6 border-b border-[var(--hairline)] pb-10 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl space-y-2">
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            {eyebrow}
          </p>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-[var(--ink)] md:text-5xl">
            {title}
          </h1>
          <p className="text-sm leading-relaxed text-[var(--ink-muted)]">{description}</p>
        </div>

        <form onSubmit={handleSearchSubmit} className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              const nextQ = e.target.value;
              const nextCat = nextQ.trim() ? category : category ?? resetCategory;
              setQuery(nextQ);
              if (!nextQ.trim() && category === null) {
                setCategory(resetCategory);
              }
              setPage(1);
              setErrorMessage(null);
              syncBrowserUrl({ q: nextQ, cat: nextCat, gen: genre, pg: 1 });
            }}
            placeholder="Search titles, directors, actors, or genres..."
            aria-label={`Search ${title}`}
            className="h-11 w-full rounded-md border border-[var(--hairline)] bg-[var(--surface)]/92 pl-10 pr-9 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] transition-colors focus:border-[var(--ink-muted)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                const nextCat = category ?? resetCategory;
                setQuery("");
                if (category === null) setCategory(nextCat);
                setPage(1);
                setErrorMessage(null);
                syncBrowserUrl({ q: "", cat: nextCat, gen: genre, pg: 1 });
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-[var(--ink-muted)] hover:text-[var(--ink)]"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </form>
      </div>

      <div className="flex flex-col gap-5 py-7 md:flex-row md:items-center md:justify-between">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[var(--hairline)] bg-[var(--surface)]/90 p-1">
          {categories.map((tab) => {
            const active = category === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  // Keep search query and genre intact so filters combine cleanly without dropping credits
                  setCategory(tab.value);
                  setPage(1);
                  setErrorMessage(null);
                  syncBrowserUrl({ q: query, cat: tab.value, gen: genre, pg: 1 });
                }}
                className={`relative cursor-pointer whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "text-[var(--canvas)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={layoutId}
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
            <label
              htmlFor={`${layoutId}-genre`}
              className="whitespace-nowrap text-xs text-[var(--ink-muted)]"
            >
              Genre
            </label>
            <select
              id={`${layoutId}-genre`}
              value={genre}
              onChange={(e) => {
                const nextGenre = e.target.value;
                setGenre(nextGenre);
                setPage(1);
                setErrorMessage(null);
                syncBrowserUrl({ q: query, cat: category, gen: nextGenre, pg: 1 });
              }}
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
            <span>Loading {title.toLowerCase()}...</span>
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
            <p className="max-w-md text-sm text-[var(--ink-muted)]">
              {trimmedQuery && activeCategoryLabel && genre !== "All"
                ? `No titles or credits match "${trimmedQuery}" in ${activeCategoryLabel} (${genre}).`
                : trimmedQuery && activeCategoryLabel
                ? `No titles or credits match "${trimmedQuery}" in ${activeCategoryLabel}.`
                : trimmedQuery && genre !== "All"
                ? `No titles or credits match "${trimmedQuery}" in ${genre}.`
                : activeCategoryLabel && genre !== "All"
                ? `No ${genre} titles found in ${activeCategoryLabel}.`
                : "Try clearing your search term or selecting a different category."}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
              {from === "explore" && trimmedQuery && category !== null && (
                <button
                  type="button"
                  onClick={() => {
                    setCategory(null);
                    setPage(1);
                    setErrorMessage(null);
                    syncBrowserUrl({ q: query, cat: null, gen: genre, pg: 1 });
                  }}
                  className="cursor-pointer rounded-md bg-[var(--ink)] px-4 py-2 text-xs font-medium text-[var(--canvas)] transition-opacity hover:opacity-88"
                >
                  Search all categories
                </button>
              )}
              <button
                type="button"
                onClick={handleClearFilters}
                className="cursor-pointer rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--ink)] hover:border-[var(--ink-muted)]"
              >
                Clear filters
              </button>
            </div>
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
            {trimmedQuery && matchedPeople.length > 0 && (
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
                        const nextCat = from === "explore" ? null : category;
                        setQuery(person.name);
                        setCategory(nextCat);
                        setPage(1);
                        setErrorMessage(null);
                        syncBrowserUrl({ q: person.name, cat: nextCat, gen: genre, pg: 1 });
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

            {movies.length > 0 ? (
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
                {movies.map((movie, idx) => (
                  <FilmCard
                    key={movie.id}
                    movie={movie}
                    variant="portrait"
                    index={idx}
                    from={from}
                  />
                ))}
              </div>
            ) : !isPending && trimmedQuery && matchedPeople.length > 0 && category !== null ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[var(--hairline)] bg-[var(--surface)]/80 p-8 text-center">
                <p className="text-sm text-[var(--ink-muted)]">
                  Matching people found, but no titles match in {activeCategoryLabel ?? "this tab"}
                  {genre !== "All" ? ` (${genre})` : ""}.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCategory(null);
                    setPage(1);
                    setErrorMessage(null);
                    syncBrowserUrl({ q: query, cat: null, gen: genre, pg: 1 });
                  }}
                  className="cursor-pointer rounded-md bg-[var(--ink)] px-4 py-2 text-xs font-medium text-[var(--canvas)] transition-opacity hover:opacity-88"
                >
                  Search all categories
                </button>
              </div>
            ) : null}
          </motion.div>
        )}
      </AnimatePresence>

      {totalPages > 1 && (
        <div className="mt-14 flex items-center justify-between border-t border-[var(--hairline)] pt-6">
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
