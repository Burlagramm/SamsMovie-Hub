import {
  findLegacyUserIdsByEmail,
  getCurrentSession,
  normalizeEmail,
  removeLegacyUsersByEmail,
} from "./auth";
import type { Movie, MovieReview, WatchlistEntry } from "./types";

export type NavOrigin =
  | "home"
  | "discover"
  | "movies"
  | "tv"
  | "explore"
  | "archive"
  | "search"
  | "watchlist"
  | "journal"
  | "profile"
  | "news";

const THEME_KEY = "samsmovie_theme_v1";
const ORIGIN_KEY = "samsmovie_last_origin_v1";
const EXPLORE_URL_KEY = "samsmovie_last_explore_url_v1";
const WATCHLIST_PREFIX = "samsmovie_watchlist_v1_";
const REVIEWS_KEY = "samsmovie_reviews_v1";

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function emitStorageEvent() {
  if (!isBrowser()) return;
  window.dispatchEvent(new CustomEvent("samsmovie:storage"));
}

function getWatchlistStorageKey(): string | null {
  const session = getCurrentSession();
  return session ? `${WATCHLIST_PREFIX}${session.id}` : null;
}

export function mergeWatchlistEntries(
  primary: WatchlistEntry[],
  incoming: WatchlistEntry[],
): WatchlistEntry[] {
  const byMovieId = new Map<string, WatchlistEntry>();
  for (const entry of primary) {
    byMovieId.set(entry.movieId, entry);
  }
  for (const entry of incoming) {
    const existing = byMovieId.get(entry.movieId);
    if (!existing) {
      byMovieId.set(entry.movieId, entry);
      continue;
    }
    const status =
      existing.status === "watched" || entry.status === "watched"
        ? "watched"
        : "to_watch";
    const earliestAddedAt =
      new Date(entry.addedAt).getTime() < new Date(existing.addedAt).getTime()
        ? entry.addedAt
        : existing.addedAt;
    byMovieId.set(entry.movieId, {
      ...existing,
      status,
      addedAt: earliestAddedAt,
    });
  }
  return Array.from(byMovieId.values()).sort(
    (a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime(),
  );
}

/**
 * Merges any legacy localStorage demo account watchlists/reviews whose email
 * matches the unified Firebase account email (case-insensitive), then deletes
 * the duplicate legacy local user entries so only one account remains per email.
 */
export function migrateLegacyEmailAccount(targetUserId: string, email: string): boolean {
  if (!isBrowser()) return false;
  const normalized = normalizeEmail(email);
  if (!targetUserId || !normalized) return false;

  const legacyIds = findLegacyUserIdsByEmail(normalized).filter((id) => id !== targetUserId);
  if (legacyIds.length === 0) return false;

  const targetKey = `${WATCHLIST_PREFIX}${targetUserId}`;
  let mergedWatchlist = readWatchlistEntries(targetKey);
  for (const legacyId of legacyIds) {
    const legacyKey = `${WATCHLIST_PREFIX}${legacyId}`;
    const legacyEntries = readWatchlistEntries(legacyKey);
    if (legacyEntries.length > 0) {
      mergedWatchlist = mergeWatchlistEntries(mergedWatchlist, legacyEntries);
    }
    try {
      localStorage.removeItem(legacyKey);
    } catch {
      // Ignore storage errors
    }
  }
  try {
    localStorage.setItem(targetKey, JSON.stringify(mergedWatchlist));
  } catch {
    // Ignore storage errors
  }

  const legacyIdSet = new Set(legacyIds);
  const allReviews = readAllUserReviews();
  let changedReviews = false;
  const migratedReviews = allReviews.map((review) => {
    if (review.userId && legacyIdSet.has(review.userId)) {
      changedReviews = true;
      return { ...review, userId: targetUserId };
    }
    return review;
  });
  if (changedReviews) {
    try {
      localStorage.setItem(REVIEWS_KEY, JSON.stringify(migratedReviews));
    } catch {
      // Ignore storage errors
    }
  }

  removeLegacyUsersByEmail(normalized);
  emitStorageEvent();
  return true;
}

export function getStoredTheme(): "light" | "dark" {
  if (!isBrowser()) return "dark";
  try {
    const val = localStorage.getItem(THEME_KEY);
    return val === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function setStoredTheme(theme: "light" | "dark") {
  if (!isBrowser()) return;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
  document.documentElement.classList.toggle("dark", theme === "dark");
}

export function getLastOrigin(): NavOrigin | null {
  if (!isBrowser()) return null;
  try {
    const val = sessionStorage.getItem(ORIGIN_KEY) as NavOrigin | null;
    return val || null;
  } catch {
    return null;
  }
}

export function setLastOrigin(origin: NavOrigin) {
  if (!isBrowser()) return;
  try {
    sessionStorage.setItem(ORIGIN_KEY, origin);
  } catch {
    // Ignore storage errors
  }
}

export function getLastExploreUrl(): string {
  if (!isBrowser()) return "/explore";
  try {
    const raw = sessionStorage.getItem(EXPLORE_URL_KEY);
    if (raw && (raw === "/explore" || raw.startsWith("/explore?"))) return raw;
  } catch {
    // Ignore storage errors
  }
  return "/explore";
}

export function setLastExploreUrl(url: string) {
  if (!isBrowser()) return;
  if (url !== "/explore" && !url.startsWith("/explore?")) return;
  try {
    sessionStorage.setItem(EXPLORE_URL_KEY, url);
  } catch {
    // Ignore storage errors
  }
}

export function resetLastExploreUrl() {
  if (!isBrowser()) return;
  try {
    sessionStorage.removeItem(EXPLORE_URL_KEY);
  } catch {
    // Ignore storage errors
  }
}

function readWatchlistEntries(key: string): WatchlistEntry[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WatchlistEntry[]) : [];
  } catch {
    return [];
  }
}

function writeWatchlistEntries(key: string, entries: WatchlistEntry[]) {
  try {
    localStorage.setItem(key, JSON.stringify(entries));
  } catch {
    // Ignore storage errors
  }
  emitStorageEvent();
}

export function getWatchlist(): WatchlistEntry[] {
  if (!isBrowser()) return [];
  const key = getWatchlistStorageKey();
  if (!key) return [];
  return readWatchlistEntries(key);
}

export function isInWatchlist(movieId: string): boolean {
  return getWatchlist().some((entry) => entry.movieId === movieId);
}

export function addToWatchlist(movie: Movie): { added: boolean; entries: WatchlistEntry[] } {
  if (!isBrowser()) return { added: false, entries: [] };
  const key = getWatchlistStorageKey();
  if (!key) return { added: false, entries: [] };

  const current = readWatchlistEntries(key);
  if (current.some((e) => e.movieId === movie.id)) {
    return { added: false, entries: current };
  }

  const nextEntry: WatchlistEntry = {
    movieId: movie.id,
    mediaType: movie.mediaType,
    title: movie.title,
    year: movie.year,
    director: movie.director,
    runtime: movie.runtime,
    rating: movie.rating,
    genres: movie.genres,
    posterUrl: movie.posterUrl,
    backdropUrl: movie.backdropUrl,
    accentTone: movie.accentTone,
    status: "to_watch",
    addedAt: new Date().toISOString(),
  };

  const next = [nextEntry, ...current];
  writeWatchlistEntries(key, next);
  return { added: true, entries: next };
}

export function removeFromWatchlist(movieId: string) {
  if (!isBrowser()) return;
  const key = getWatchlistStorageKey();
  if (!key) return;
  const current = readWatchlistEntries(key);
  const next = current.filter((e) => e.movieId !== movieId);
  writeWatchlistEntries(key, next);
}

export function toggleWatchlist(movie: Movie): boolean {
  if (!isBrowser()) return false;
  const key = getWatchlistStorageKey();
  if (!key) return false;

  const current = readWatchlistEntries(key);
  const exists = current.some((e) => e.movieId === movie.id);
  if (exists) {
    writeWatchlistEntries(
      key,
      current.filter((e) => e.movieId !== movie.id)
    );
    return false;
  }
  addToWatchlist(movie);
  return true;
}

export function updateWatchlistStatus(movieId: string, status: "to_watch" | "watched") {
  if (!isBrowser()) return;
  const key = getWatchlistStorageKey();
  if (!key) return;
  const current = readWatchlistEntries(key);
  const next = current.map((e) => (e.movieId === movieId ? { ...e, status } : e));
  writeWatchlistEntries(key, next);
}

function readAllUserReviews(): MovieReview[] {
  if (!isBrowser()) return [];
  try {
    const raw = localStorage.getItem(REVIEWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MovieReview[]) : [];
  } catch {
    return [];
  }
}

function writeAllUserReviews(reviews: MovieReview[]) {
  if (!isBrowser()) return;
  try {
    localStorage.setItem(REVIEWS_KEY, JSON.stringify(reviews));
  } catch {
    // Ignore storage errors
  }
  emitStorageEvent();
}

export function getUserReviews(movieId?: string): MovieReview[] {
  const all = readAllUserReviews().sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  if (!movieId) return all;
  return all.filter((r) => r.movieId === movieId);
}

export function getCurrentUserReviews(): MovieReview[] {
  const session = getCurrentSession();
  if (!session) return [];
  return getUserReviews().filter((r) => r.userId === session.id);
}

export function addUserReview(input: {
  movieId: string;
  movieTitle?: string;
  author?: string;
  rating: number;
  title: string;
  content: string;
}): MovieReview {
  const session = getCurrentSession();
  const entry: MovieReview = {
    id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    userId: session?.id,
    movieId: input.movieId,
    movieTitle: input.movieTitle,
    author: input.author?.trim() || session?.displayName || session?.username || "Anonymous Viewer",
    rating: Math.min(10, Math.max(1, Math.round(input.rating))),
    title: input.title.trim() || "Personal note",
    content: input.content.trim(),
    createdAt: new Date().toISOString(),
    source: "user",
  };

  const current = readAllUserReviews();
  writeAllUserReviews([entry, ...current]);
  return entry;
}

export function updateUserReview(
  id: string,
  patch: { rating?: number; title?: string; content?: string }
) {
  const current = readAllUserReviews();
  const next = current.map((rev) => {
    if (rev.id !== id) return rev;
    return {
      ...rev,
      rating:
        typeof patch.rating === "number"
          ? Math.min(10, Math.max(1, Math.round(patch.rating)))
          : rev.rating,
      title: typeof patch.title === "string" ? patch.title.trim() || rev.title : rev.title,
      content: typeof patch.content === "string" ? patch.content.trim() : rev.content,
      updatedAt: new Date().toISOString(),
    };
  });
  writeAllUserReviews(next);
}

export function deleteUserReview(id: string) {
  const current = readAllUserReviews();
  writeAllUserReviews(current.filter((rev) => rev.id !== id));
}

export function exportCurrentUserDemoData(): string | null {
  const session = getCurrentSession();
  if (!session) return null;
  const payload = {
    exportedAt: new Date().toISOString(),
    profile: {
      username: session.username,
      displayName: session.displayName,
      email: session.email,
    },
    watchlist: getWatchlist(),
    reviews: getCurrentUserReviews(),
  };
  return JSON.stringify(payload, null, 2);
}

export function clearCurrentUserDemoData() {
  const session = getCurrentSession();
  if (!session) return;
  const key = `${WATCHLIST_PREFIX}${session.id}`;
  writeWatchlistEntries(key, []);
  const remainingReviews = readAllUserReviews().filter((r) => r.userId !== session.id);
  writeAllUserReviews(remainingReviews);
}
