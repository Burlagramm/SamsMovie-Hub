import test from "node:test";
import assert from "node:assert/strict";
import {
  deduplicateMovies,
  extractMatchedPeople,
  rankAndFilterMovies,
} from "./searchRanking";
import type { Movie } from "./types";

function makeMovie(overrides: Partial<Movie> & { id: string; title: string }): Movie {
  return {
    tagline: "",
    overview: "",
    releaseDate: "2020-01-01",
    year: "2020",
    rating: 7.5,
    voteCount: 1000,
    runtime: 120,
    genres: ["Drama"],
    director: "",
    country: "US",
    language: "EN",
    posterUrl: null,
    backdropUrl: null,
    accentTone: "#2D3B4C",
    aspectRatio: "2.39:1",
    categories: ["popular"],
    source: "curated",
    ...overrides,
  };
}

const CATALOG: Movie[] = [
  makeMovie({
    id: "m-alfred-title",
    title: "Alfred's Journey",
    rating: 7.0,
    overview: "A quiet coming-of-age drama.",
  }),
  makeMovie({
    id: "m-psycho",
    title: "Psycho",
    year: "1960",
    rating: 8.5,
    popularity: 95,
    genres: ["Thriller", "Horror"],
    director: "Alfred Hitchcock",
    overview: "A secretary embezzles money and checks into a remote motel.",
    castNames: ["Anthony Perkins", "Janet Leigh"],
  }),
  makeMovie({
    id: "m-vertigo",
    title: "Vertigo",
    year: "1958",
    rating: 8.3,
    popularity: 80,
    genres: ["Mystery", "Thriller"],
    director: "Alfred Hitchcock",
    overview: "A former detective with acrophobia is hired to tail a woman.",
    castNames: ["James Stewart", "Kim Novak"],
  }),
  makeMovie({
    id: "m-se7en",
    title: "Seven",
    year: "1995",
    rating: 8.6,
    popularity: 110,
    genres: ["Crime", "Thriller"],
    director: "David Fincher",
    overview: "Two detectives hunt a serial killer using the seven deadly sins.",
    castNames: ["Brad Pitt", "Morgan Freeman"],
  }),
  makeMovie({
    id: "m-fight-club",
    title: "Fight Club",
    year: "1999",
    rating: 8.8,
    popularity: 120,
    genres: ["Drama"],
    director: "David Fincher",
    overview: "An insomniac office worker forms an underground club.",
    castNames: ["Edward Norton", "Brad Pitt"],
  }),
  makeMovie({
    id: "m-overview-hit",
    title: "The Motel Tape",
    year: "2022",
    rating: 6.9,
    overview: "An archival homage to Alfred Hitchcock suspense techniques.",
    genres: ["Documentary"],
  }),
];

test("partial person prefix 'Alfred' returns title match in Tier 1, metadata match, and directed films in Tier 2", () => {
  const ranked = rankAndFilterMovies(CATALOG, "Alfred");
  assert.deepEqual(
    ranked.map((m) => m.id),
    ["m-alfred-title", "m-overview-hit", "m-psycho", "m-vertigo"]
  );
  assert.equal(ranked[0].matchType, "title");
  assert.equal(ranked[1].matchType, "metadata");
  assert.equal(ranked[2].matchType, "director");
  assert.equal(ranked[2].matchLabel, "Directed by Alfred Hitchcock");
  assert.equal(ranked[3].matchLabel, "Directed by Alfred Hitchcock");
});

test("actor query 'Brad Pitt' matches cast credits ordered by billing/prominence with Starring label", () => {
  const ranked = rankAndFilterMovies(CATALOG, "brad pitt");
  assert.deepEqual(
    ranked.map((m) => m.id),
    ["m-se7en", "m-fight-club"]
  );
  assert.equal(ranked[0].matchType, "cast");
  assert.equal(ranked[0].matchLabel, "Starring Brad Pitt");
  assert.equal(ranked[1].matchLabel, "Starring Brad Pitt");
});

test("multi-word partial token query 'brad p' matches Brad Pitt credits", () => {
  const ranked = rankAndFilterMovies(CATALOG, "brad p");
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].matchLabel, "Starring Brad Pitt");
});

test("extractMatchedPeople aggregates unique credits and sorts by count", () => {
  const people = extractMatchedPeople(CATALOG, "Alfred");
  assert.equal(people.length, 1);
  assert.equal(people[0].name, "Alfred Hitchcock");
  assert.equal(people[0].knownForDepartment, "Directing");
  assert.equal(people[0].creditCount, 2);
});

test("deduplicateMovies merges duplicate IDs and preserves stronger match metadata", () => {
  const merged = deduplicateMovies([
    makeMovie({
      id: "tmdb-539",
      tmdbId: 539,
      title: "Psycho",
      matchType: "cast",
      matchLabel: "Starring Anthony Perkins",
    }),
    makeMovie({
      id: "tmdb-539",
      tmdbId: 539,
      title: "Psycho",
      director: "Alfred Hitchcock",
      matchType: "director",
      matchLabel: "Directed by Alfred Hitchcock",
      popularity: 95,
    }),
  ]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].matchType, "director");
  assert.equal(merged[0].matchLabel, "Directed by Alfred Hitchcock");
  assert.equal(merged[0].popularity, 95);
});

test("non-existent query returns empty results and no matched people", () => {
  const ranked = rankAndFilterMovies(CATALOG, "zzzznonexistent999");
  assert.equal(ranked.length, 0);
  assert.equal(extractMatchedPeople(CATALOG, "zzzznonexistent999").length, 0);
});

test("preserves server-tagged TMDB credit matches even when castNames array is absent", () => {
  const serverTagged = [
    makeMovie({
      id: "tmdb-426",
      tmdbId: 426,
      title: "Vertigo",
      year: "1958",
      rating: 8.3,
      popularity: 77,
      matchType: "director",
      matchLabel: "Directed by Alfred Hitchcock",
    }),
  ];
  const ranked = rankAndFilterMovies(serverTagged, "alfred");
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].matchType, "director");
  assert.equal(ranked[0].matchLabel, "Directed by Alfred Hitchcock");
});

test("TV creator credit uses 'Created by' label", () => {
  const tvShow = [
    makeMovie({
      id: "tv-123",
      mediaType: "tv",
      title: "Alfred Hitchcock Presents",
      director: "Alfred Hitchcock",
    }),
    makeMovie({
      id: "tv-456",
      mediaType: "tv",
      title: "Suspicion Hour",
      director: "Alfred Hitchcock",
    }),
  ];
  const ranked = rankAndFilterMovies(tvShow, "alfred");
  assert.equal(ranked[0].matchType, "title");
  assert.equal(ranked[1].matchType, "director");
  assert.equal(ranked[1].matchLabel, "Created by Alfred Hitchcock");
});
