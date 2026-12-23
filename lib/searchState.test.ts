import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBrowseUrl,
  createSearchResultCache,
  filterMoviesByCategoryScope,
  makeBrowseKey,
  parseBrowseParams,
  shouldCommitResponse,
  shouldStoreCacheEntry,
} from "./searchState";
import type { Movie, MovieCategory } from "./types";

const EXPLORE_CATS: MovieCategory[] = [
  "trending",
  "tv_airing",
  "popular",
  "tv_popular",
  "top_rated",
];

function makeMovie(id: string, mediaType: "movie" | "tv"): Movie {
  return {
    id,
    title: id,
    tagline: "",
    overview: "",
    releaseDate: "2020-01-01",
    year: "2020",
    rating: 8.0,
    voteCount: 1000,
    runtime: 100,
    genres: ["Drama"],
    director: "",
    country: "US",
    language: "en",
    posterUrl: null,
    backdropUrl: null,
    accentTone: "#111",
    aspectRatio: "2:3",
    categories: ["trending"],
    source: "tmdb",
    mediaType,
  };
}

test("buildBrowseUrl preserves q, explicit category, genre, and page", () => {
  assert.equal(
    buildBrowseUrl("/explore", { q: "", category: "trending", genre: "All", page: 1 }, "trending"),
    "/explore"
  );
  assert.equal(
    buildBrowseUrl("/explore", { q: "  Alfred ", category: null, genre: "All", page: 1 }, "trending"),
    "/explore?q=Alfred"
  );
  assert.equal(
    buildBrowseUrl(
      "/explore",
      { q: "Alfred", category: "trending", genre: "Thriller", page: 2 },
      "trending"
    ),
    "/explore?q=Alfred&category=trending&genre=Thriller&page=2"
  );
  assert.equal(
    buildBrowseUrl("/explore", { q: "", category: "top_rated", genre: "Drama", page: 3 }, "trending"),
    "/explore?category=top_rated&genre=Drama&page=3"
  );
});

test("parseBrowseParams keeps null category on Explore queries unless explicit", () => {
  const queryOnly = parseBrowseParams(
    { q: "Alfred Hitchcock" },
    EXPLORE_CATS,
    "trending",
    { allowNullCategoryOnQuery: true, allowedGenres: ["All", "Thriller"] }
  );
  assert.deepEqual(queryOnly, {
    q: "Alfred Hitchcock",
    category: null,
    genre: "All",
    page: 1,
  });

  const combined = parseBrowseParams(
    { q: "Alfred", category: "popular", genre: "Thriller", page: "2" },
    EXPLORE_CATS,
    "trending",
    { allowNullCategoryOnQuery: true, allowedGenres: ["All", "Thriller"] }
  );
  assert.deepEqual(combined, {
    q: "Alfred",
    category: "popular",
    genre: "Thriller",
    page: 2,
  });

  const invalid = parseBrowseParams(
    { category: "nope" as MovieCategory, genre: "Invalid", page: "-4" },
    EXPLORE_CATS,
    "trending",
    { allowNullCategoryOnQuery: true, allowedGenres: ["All", "Drama"] }
  );
  assert.deepEqual(invalid, {
    q: "",
    category: "trending",
    genre: "All",
    page: 1,
  });
});

test("filterMoviesByCategoryScope respects TV, Movie, and mixed tabs", () => {
  const items = [makeMovie("m1", "movie"), makeMovie("t1", "tv")];
  assert.deepEqual(
    filterMoviesByCategoryScope(items, null, "all").map((m) => m.id),
    ["m1", "t1"]
  );
  assert.deepEqual(
    filterMoviesByCategoryScope(items, "trending", "all").map((m) => m.id),
    ["m1"]
  );
  assert.deepEqual(
    filterMoviesByCategoryScope(items, "tv_popular", "all").map((m) => m.id),
    ["t1"]
  );
  assert.deepEqual(
    filterMoviesByCategoryScope(items, "top_rated", "all").map((m) => m.id),
    ["m1", "t1"]
  );
});

test("shouldCommitResponse blocks stale and aborted responses", () => {
  assert.equal(shouldCommitResponse(3, 3, false), true);
  assert.equal(shouldCommitResponse(2, 3, false), false);
  assert.equal(shouldCommitResponse(3, 3, true), false);
});

test("createSearchResultCache never overwrites valid results with empty entry and respects TTL", () => {
  const cache = createSearchResultCache<{ ids: string[] }>({ maxEntries: 2, ttlMs: 1000 });
  const keyA = makeBrowseKey("/explore", { q: "Alfred", category: null, genre: "All", page: 1 });
  const keyB = makeBrowseKey("/explore", { q: "Brad", category: null, genre: "All", page: 1 });
  const keyC = makeBrowseKey("/explore", { q: "Nolan", category: null, genre: "All", page: 1 });

  assert.equal(cache.set(keyA, { ids: ["psycho"] }, true, 100), true);
  // Attempt to overwrite valid cached entry with empty result -> rejected
  assert.equal(shouldStoreCacheEntry({ value: { ids: ["psycho"] }, ts: 100, hasResults: true }, false), false);
  assert.equal(cache.set(keyA, { ids: [] }, false, 120), false);
  assert.deepEqual(cache.get(keyA, 150), { ids: ["psycho"] });

  // Eviction keeps most recently accessed entries
  cache.set(keyB, { ids: ["se7en"] }, true, 200);
  cache.get(keyA, 250);
  cache.set(keyC, { ids: ["memento"] }, true, 300);
  assert.equal(cache.get(keyB, 310), undefined);
  assert.deepEqual(cache.get(keyA, 310), { ids: ["psycho"] });
  assert.deepEqual(cache.get(keyC, 310), { ids: ["memento"] });

  // TTL expiry
  assert.equal(cache.get(keyA, 1500), undefined);
});
