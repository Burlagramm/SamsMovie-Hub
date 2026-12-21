"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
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
  from: NavOrigin;
  filterMediaType?: "movie" | "tv" | "all";
  layoutId: string;
}

const COMBINED_CATEGORY_PAGES = 3;

function buildExploreUrl(q: string, cat: MovieCategory | null): string {
  const params = new URLSearchParams();
  const trimmed = q.trim();
  if (trimmed) params.set("q", trimmed);
  if (cat && (trimmed || cat !== "trending")) params.set("category", cat);
  const qs = params.toString();
  return qs ? `/explore?${qs}` : "/explore";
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
  from,
  filterMediaType = "all",
  layoutId,
}: CatalogBrowseClientProps) {
  const router = useRouter();
  const resetCategory = defaultCategory ?? initialCategory ?? categories[0]?.value ?? "trending";
  const [category, setCategory] = useState<MovieCategory | null>(initialCategory);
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
  const categoryPoolCacheRef = useRef<
    Map<MovieCategory, { items: Movie[]; source: "tmdb" | "curated" }>
  >(new Map());
  const isFirstRenderRef = useRef(true);
  const shouldRefetchInitialRef = useRef(Boolean(initialQuery && initialCategory));
  const lastPropKeyRef = useRef(`${initialQuery}::${initialCategory ?? ""}`);
  const [totalPages, setTotalPages] = useState<number>(initialData.totalPages);
  const [source, setSource] = useState<"tmdb" | "curated">(initialData.source);
  const [loading, setLoading] = useState<boolean>(false);
  const debounceRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Sync incoming URL ?q= / ?category= updates cleanly (e.g., pressing Enter in SearchOverlay while on /explore)
  useEffect(() => {
    const nextKey = `${initialQuery}::${initialCategory ?? ""}`;
    if (lastPropKeyRef.current === nextKey) return;
    lastPropKeyRef.current = nextKey;
    setQuery(initialQuery);
    setCategory(initialCategory);
    setPage(1);
    const nextMovies = initialQuery
      ? rankAndFilterMovies(initialData.results, initialQuery)
      : deduplicateMovies(initialData.results);
    setMovies(nextMovies);
    setMatchedPeople(
      initialQuery
        ? initialData.matchedPeople ?? extractMatchedPeople(nextMovies, initialQuery)
        : []
    );
    setTotalPages(initialData.totalPages);
    setSource(initialData.source);
    if (initialQuery && initialCategory) {
      shouldRefetchInitialRef.current = true;
    }
  }, [initialQuery, initialCategory, initialData.results, initialData.matchedPeople, initialData.totalPages, initialData.source]);

  // Persist current Explore URL so "Back to Explore" restores query + selected category
  useEffect(() => {
    if (from !== "explore") return;
    setLastExploreUrl(buildExploreUrl(query, category));
  }, [from, query, category]);

  const filterByMedia = useCallback(
    (items: Movie[]) => {
      if (filterMediaType === "all") return items;
      return items.filter((m) =>
        filterMediaType === "tv" ? m.mediaType === "tv" : m.mediaType !== "tv"
      );
    },
    [filterMediaType]
  );

  const loadCategoryPool = useCallback(
    async (
      cat: MovieCategory,
      signal: AbortSignal
    ): Promise<{ items: Movie[]; source: "tmdb" | "curated" }> => {
      const cached = categoryPoolCacheRef.current.get(cat);
      if (cached && cached.items.length > 0) {
        return cached;
      }

      const pageNums = Array.from({ length: COMBINED_CATEGORY_PAGES }, (_, i) => i + 1);
      const settled = await Promise.allSettled(
        pageNums.map(async (p) => {
          const res = await fetch(
            `/api/tmdb/discover?category=${encodeURIComponent(cat)}&page=${p}`,
            { signal }
          );
          if (!res.ok) return null;
          return (await res.json()) as CatalogResponse;
        })
      );

      const collected: Movie[] = [];
      let resolvedSource: "tmdb" | "curated" = "tmdb";
      for (const entry of settled) {
        if (entry.status !== "fulfilled" || !entry.value) continue;
        resolvedSource = entry.value.source;
        collected.push(...entry.value.results);
      }

      const deduped = deduplicateMovies(collected);
      const result = { items: deduped, source: resolvedSource };
      if (deduped.length > 0) {
        categoryPoolCacheRef.current.set(cat, result);
      }
      return result;
    },
    []
  );

  const fetchResults = useCallback(
    async (opts: { q: string; cat: MovieCategory | null; gen: string; pg: number }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      try {
        const trimmed = opts.q.trim();

        // Combined mode: search query AND selected category (plus optional genre)
        if (trimmed && opts.cat) {
          const poolRes = await loadCategoryPool(opts.cat, controller.signal);
          if (controller.signal.aborted) return;

          const mediaFiltered = filterByMedia(poolRes.items);
          let ranked = rankAndFilterMovies(mediaFiltered, trimmed);
          if (opts.gen !== "All") {
            ranked = ranked.filter((m) => movieMatchesGenreLabel(m, opts.gen));
          }
          setMovies(ranked);
          setMatchedPeople(extractMatchedPeople(ranked, trimmed));
          setTotalPages(1);
          setSource(poolRes.source);
          return;
        }

        // Standard search across all categories OR browse by category
        const activeCat = opts.cat ?? resetCategory;
        const url = trimmed
          ? `/api/tmdb/search?q=${encodeURIComponent(trimmed)}&page=${opts.pg}`
          : `/api/tmdb/discover?category=${activeCat}&genre=${encodeURIComponent(opts.gen)}&page=${opts.pg}`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;
        const data: CatalogResponse = await res.json();

        const incoming = filterByMedia(data.results);

        if (!trimmed) {
          const deduped = deduplicateMovies(incoming);
          catalogPoolRef.current = deduped;
          setMovies(
            opts.gen !== "All"
              ? deduped.filter((m) => movieMatchesGenreLabel(m, opts.gen))
              : deduped
          );
          setMatchedPeople([]);
        } else {
          const merged =
            trimmed.length === 1 || incoming.length < 5
              ? deduplicateMovies([...incoming, ...catalogPoolRef.current])
              : deduplicateMovies(incoming);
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
    [filterByMedia, loadCategoryPool, resetCategory]
  );

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      if (!shouldRefetchInitialRef.current) return;
      shouldRefetchInitialRef.current = false;
    } else if (shouldRefetchInitialRef.current) {
      shouldRefetchInitialRef.current = false;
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
    if (from === "explore") {
      const target = buildExploreUrl(query, category);
      setLastExploreUrl(target);
      router.replace(target, { scroll: false });
    }
    setPage(1);
    void fetchResults({ q: query, cat: category, gen: genre, pg: 1 });
  };

  const handleClearFilters = () => {
    setQuery("");
    setGenre("All");
    setCategory(resetCategory);
    setPage(1);
    if (from === "explore") {
      setLastExploreUrl("/explore");
      router.replace("/explore", { scroll: false });
    }
  };

  const trimmedQuery = query.trim();
  const activeCategoryLabel = categories.find((t) => t.value === category)?.label ?? null;
  const hasActiveFilters =
    Boolean(trimmedQuery) || genre !== "All" || category !== resetCategory;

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
              setQuery(e.target.value);
              setPage(1);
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
                if (from === "explore") {
                  const target = buildExploreUrl("", nextCat);
                  setLastExploreUrl(target);
                  router.replace(target, { scroll: false });
                }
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
                  // Keep the search query and genre intact so filters combine
                  setCategory(tab.value);
                  setPage(1);
                  if (from === "explore") {
                    const target = buildExploreUrl(query, tab.value);
                    setLastExploreUrl(target);
                    router.replace(target, { scroll: false });
                  }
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
                setGenre(e.target.value);
                setPage(1);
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
            <span>Loading {title.toLowerCase()}...</span>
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
                    const target = buildExploreUrl(query, null);
                    setLastExploreUrl(target);
                    router.replace(target, { scroll: false });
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
            key={`${category}-${genre}-${query}-${page}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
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
                        setQuery(person.name);
                        setPage(1);
                        if (from === "explore") {
                          const target = buildExploreUrl(person.name, null);
                          setCategory(null);
                          setLastExploreUrl(target);
                          router.replace(target, { scroll: false });
                        }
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
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {totalPages > 1 && (
        <div className="mt-14 flex items-center justify-between border-t border-[var(--hairline)] pt-6">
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
