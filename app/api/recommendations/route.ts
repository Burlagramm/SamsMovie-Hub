import { NextRequest, NextResponse } from "next/server";
import { proxyToFastApi } from "@/lib/fastapiProxy";
import { deduplicateMovies, normalizeGenreQuery } from "@/lib/searchRanking";
import { fetchDiscoverMovies } from "@/lib/tmdbServer";
import type { Movie } from "@/lib/types";

function scoreCandidate(
  movie: Movie,
  favoriteCanonicals: Set<string>,
  favoriteFolded: Set<string>,
  mediaType: string
): number {
  let score = 0;
  for (const genre of movie.genres) {
    const lower = genre.toLowerCase().trim();
    if (favoriteFolded.has(lower)) {
      score += 3;
      continue;
    }
    if (normalizeGenreQuery(genre).some((c) => favoriteCanonicals.has(c))) {
      score += 3;
    }
  }
  score += (movie.rating || 0) * 0.6;
  if (movie.voteCount > 500) score += 0.6;
  else if (movie.voteCount > 100) score += 0.3;
  if ((mediaType === "movie" || mediaType === "tv") && (movie.mediaType || "movie") === mediaType) {
    score += 1.2;
  }
  return score;
}

async function computeLocalRecommendations(input: {
  favoriteGenres: string[];
  watchedIds: string[];
  mediaType: string;
  limit: number;
}) {
  const [trending, topRated, tvPopular] = await Promise.all([
    fetchDiscoverMovies("trending", 1),
    fetchDiscoverMovies("top_rated", 1),
    fetchDiscoverMovies("tv_popular", 1),
  ]);
  const pool = deduplicateMovies([...trending.results, ...topRated.results, ...tvPopular.results]);
  const excluded = new Set(input.watchedIds.map((id) => id.trim().toLowerCase()).filter(Boolean));
  const favoriteFolded = new Set(input.favoriteGenres.map((g) => g.toLowerCase().trim()).filter(Boolean));
  const favoriteCanonicals = new Set(input.favoriteGenres.flatMap((g) => normalizeGenreQuery(g)));

  const filtered = pool.filter((m) => {
    if (excluded.has(m.id.toLowerCase())) return false;
    if (input.mediaType === "movie" || input.mediaType === "tv") {
      return (m.mediaType || "movie") === input.mediaType;
    }
    return true;
  });

  const ranked = filtered
    .map((movie) => ({
      movie,
      score: scoreCandidate(movie, favoriteCanonicals, favoriteFolded, input.mediaType),
    }))
    .sort((a, b) => b.score - a.score || b.movie.rating - a.movie.rating)
    .slice(0, input.limit)
    .map((entry) => entry.movie);

  const source =
    trending.source === "tmdb" || topRated.source === "tmdb" || tvPopular.source === "tmdb"
      ? "tmdb"
      : "curated";

  return {
    results: ranked,
    source,
    basedOnGenres: input.favoriteGenres,
  };
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const genres = searchParams.get("genres") || "";
  const watched = searchParams.get("watched") || "";
  const rawType = searchParams.get("mediaType") || "all";
  const mediaType = rawType === "movie" || rawType === "tv" ? rawType : "all";
  const limit = Math.min(30, Math.max(1, parseInt(searchParams.get("limit") || "12", 10) || 12));

  const proxied = await proxyToFastApi(
    `/api/recommendations?genres=${encodeURIComponent(genres)}&watched=${encodeURIComponent(watched)}&mediaType=${mediaType}&limit=${limit}`
  );
  if (proxied) return proxied;

  const data = await computeLocalRecommendations({
    favoriteGenres: genres.split(",").map((g) => g.trim()).filter(Boolean),
    watchedIds: watched.split(",").map((id) => id.trim()).filter(Boolean),
    mediaType,
    limit,
  });
  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  let body: {
    favoriteGenres?: string[];
    watchedIds?: string[];
    preferredMediaType?: string;
    limit?: number;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const favoriteGenres = Array.isArray(body.favoriteGenres)
    ? body.favoriteGenres.filter((g): g is string => typeof g === "string").slice(0, 20)
    : [];
  const watchedIds = Array.isArray(body.watchedIds)
    ? body.watchedIds.filter((id): id is string => typeof id === "string").slice(0, 200)
    : [];
  const mediaType =
    body.preferredMediaType === "movie" || body.preferredMediaType === "tv"
      ? body.preferredMediaType
      : "all";
  const limit = Math.min(30, Math.max(1, Number(body.limit) || 12));

  const proxied = await proxyToFastApi("/api/recommendations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      favoriteGenres,
      watchedIds,
      preferredMediaType: mediaType,
      limit,
    }),
  });
  if (proxied) return proxied;

  const data = await computeLocalRecommendations({ favoriteGenres, watchedIds, mediaType, limit });
  return NextResponse.json(data);
}
