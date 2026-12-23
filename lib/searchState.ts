import type { Movie, MovieCategory } from "./types";

export const EXPLORE_RESET_EVENT = "samsmovie:explore-reset";

const TV_CATEGORIES = new Set<MovieCategory>(["tv_airing", "tv_popular", "tv_top_rated"]);
const MOVIE_ONLY_CATEGORIES = new Set<MovieCategory>([
  "trending",
  "popular",
  "now_playing",
  "upcoming",
]);

export function filterMoviesByCategoryScope(
  items: Movie[],
  category: MovieCategory | null,
  baseMediaType: "movie" | "tv" | "all"
): Movie[] {
  const byBase =
    baseMediaType === "all"
      ? items
      : items.filter((m) => (baseMediaType === "tv" ? m.mediaType === "tv" : m.mediaType !== "tv"));

  if (!category) return byBase;
  if (TV_CATEGORIES.has(category)) {
    return byBase.filter((m) => m.mediaType === "tv");
  }
  if (MOVIE_ONLY_CATEGORIES.has(category)) {
    return byBase.filter((m) => m.mediaType !== "tv");
  }
  // top_rated or any mixed category preserves both movies and TV shows
  return byBase;
}

export interface BrowseFilterState {
  q: string;
  category: MovieCategory | null;
  genre: string;
  page: number;
}

export interface SearchCacheEntry<T> {
  value: T;
  ts: number;
  hasResults: boolean;
}

export function normalizeQuery(q: string): string {
  return q.trim();
}

export function normalizePage(raw: string | number | undefined | null): number {
  const n = typeof raw === "number" ? raw : Number.parseInt(String(raw ?? ""), 10);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
}

export function normalizeGenre(raw: string | undefined | null, allowed?: readonly string[]): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed || trimmed === "All") return "All";
  if (allowed && !allowed.includes(trimmed)) return "All";
  return trimmed;
}

export function buildBrowseUrl(
  basePath: string,
  state: BrowseFilterState,
  defaultCategory: MovieCategory | null
): string {
  const params = new URLSearchParams();
  const trimmed = normalizeQuery(state.q);
  if (trimmed) {
    params.set("q", trimmed);
  }
  if (state.category && (trimmed || state.category !== defaultCategory)) {
    params.set("category", state.category);
  }
  if (state.genre && state.genre !== "All") {
    params.set("genre", state.genre);
  }
  if (state.page > 1) {
    params.set("page", String(Math.floor(state.page)));
  }
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function parseBrowseParams(
  raw: {
    q?: string | null;
    category?: string | null;
    cat?: string | null;
    genre?: string | null;
    page?: string | null;
  },
  validCategories: readonly MovieCategory[],
  defaultCategory: MovieCategory,
  options?: { allowNullCategoryOnQuery?: boolean; allowedGenres?: readonly string[] }
): BrowseFilterState {
  const q = normalizeQuery(raw.q ?? "");
  const candidateCat = (raw.category || raw.cat || "") as MovieCategory;
  const validCat = validCategories.includes(candidateCat) ? candidateCat : null;

  const category: MovieCategory | null =
    validCat ?? (q && options?.allowNullCategoryOnQuery ? null : defaultCategory);

  const genre = normalizeGenre(raw.genre, options?.allowedGenres);
  const page = normalizePage(raw.page);

  return { q, category, genre, page };
}

export function makeBrowseKey(scope: string, state: BrowseFilterState): string {
  return [
    scope,
    normalizeQuery(state.q).toLowerCase(),
    state.category ?? "all",
    normalizeGenre(state.genre),
    String(normalizePage(state.page)),
  ].join("::");
}

export function shouldCommitResponse(
  requestId: number,
  latestRequestId: number,
  aborted: boolean
): boolean {
  return !aborted && requestId === latestRequestId;
}

export function shouldStoreCacheEntry<T>(
  existing: SearchCacheEntry<T> | undefined,
  nextHasResults: boolean
): boolean {
  // Never overwrite a valid non-empty cached entry with an empty response.
  if (existing?.hasResults && !nextHasResults) {
    return false;
  }
  return true;
}

export function createSearchResultCache<T>(options?: {
  maxEntries?: number;
  ttlMs?: number;
}) {
  const maxEntries = options?.maxEntries ?? 40;
  const ttlMs = options?.ttlMs ?? 5 * 60 * 1000;
  const store = new Map<string, SearchCacheEntry<T>>();

  return {
    get(key: string, now = Date.now()): T | undefined {
      const entry = store.get(key);
      if (!entry) return undefined;
      if (now - entry.ts > ttlMs) {
        store.delete(key);
        return undefined;
      }
      // Refresh recency
      store.delete(key);
      store.set(key, entry);
      return entry.value;
    },
    set(key: string, value: T, hasResults: boolean, now = Date.now()): boolean {
      const existing = store.get(key);
      const validExisting = existing && now - existing.ts <= ttlMs ? existing : undefined;
      if (!shouldStoreCacheEntry(validExisting, hasResults)) {
        return false;
      }
      store.delete(key);
      store.set(key, { value, ts: now, hasResults });
      while (store.size > maxEntries) {
        const oldestKey = store.keys().next().value;
        if (oldestKey === undefined) break;
        store.delete(oldestKey);
      }
      return true;
    },
    delete(key: string): void {
      store.delete(key);
    },
    clear(): void {
      store.clear();
    },
    size(): number {
      return store.size;
    },
  };
}
