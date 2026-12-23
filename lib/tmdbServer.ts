import { getCuratedDetail, getCuratedList } from "./curatedCatalog";
import {
  deduplicateMovies,
  extractMatchedPeople,
  formatCreditLabel,
  movieMatchesGenreLabel,
  rankAndFilterMovies,
} from "./searchRanking";
import type {
  CastMember,
  CatalogResponse,
  CrewMember,
  HomeShelvesData,
  MatchedPerson,
  MediaType,
  Movie,
  MovieCategory,
  MovieDetail,
  MovieReview,
  MovieVideo,
} from "./types";

const TMDB_BASE = "https://api.themoviedb.org/3";
const TMDB_IMG = "https://image.tmdb.org/t/p";

const GENRE_MAP: Record<number, string> = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Sci-Fi",
  53: "Thriller",
  10752: "War",
  37: "Western",
  // TV genres
  10759: "Action & Adventure",
  10762: "Kids",
  10763: "News",
  10764: "Reality",
  10765: "Sci-Fi & Fantasy",
  10766: "Soap",
  10767: "Talk",
  10768: "War & Politics",
};

const TONE_PALETTE = ["#2D3B4C", "#3A4954", "#5A3921", "#4C3649", "#2D3840", "#423428"];

function sanitizeTitle(raw: unknown): string {
  if (typeof raw !== "string") return "Untitled";
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || "Untitled";
}

function sanitizeYear(rawDate: unknown): string {
  if (typeof rawDate !== "string") return "";
  const match = rawDate.match(/\b(18[8-9]\d|19\d{2}|20[0-3]\d)\b/);
  return match ? match[1] : "";
}

function sanitizeRating(raw: unknown): number {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) return 0;
  return Math.min(10, Math.round(raw * 10) / 10);
}

function getAuthConfig(): { headers: Record<string, string>; query: string } | null {
  const token = process.env.TMDB_READ_ACCESS_TOKEN?.trim();
  const apiKey = process.env.TMDB_API_KEY?.trim();

  if (token) {
    return {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      query: "",
    };
  }
  if (apiKey) {
    return {
      headers: { Accept: "application/json" },
      query: `api_key=${encodeURIComponent(apiKey)}`,
    };
  }
  return null;
}

async function tmdbFetch<T>(path: string, params: Record<string, string> = {}): Promise<T | null> {
  const auth = getAuthConfig();
  if (!auth) return null;

  const search = new URLSearchParams(params);
  const queryString = [auth.query, search.toString()].filter(Boolean).join("&");
  const url = `${TMDB_BASE}${path}${queryString ? `?${queryString}` : ""}`;

  try {
    const res = await fetch(url, {
      headers: auth.headers,
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function mapTmdbItem(raw: any, mediaType: MediaType = "movie", category?: MovieCategory): Movie {
  const isTv = mediaType === "tv" || raw.media_type === "tv" || (!raw.title && Boolean(raw.name));
  const resolvedType: MediaType = isTv ? "tv" : "movie";
  const rawDate = isTv ? raw.first_air_date || raw.release_date : raw.release_date || raw.first_air_date;
  const year = sanitizeYear(rawDate);
  const genres: string[] = Array.isArray(raw.genres)
    ? raw.genres.map((g: any) => sanitizeTitle(g.name))
    : Array.isArray(raw.genre_ids)
    ? raw.genre_ids.map((id: number) => GENRE_MAP[id]).filter(Boolean)
    : [];

  const runtimeVal = isTv
    ? Array.isArray(raw.episode_run_time) && raw.episode_run_time[0]
      ? Number(raw.episode_run_time[0])
      : 0
    : typeof raw.runtime === "number"
    ? raw.runtime
    : 0;

  return {
    id: resolvedType === "tv" ? `tv-${raw.id}` : `tmdb-${raw.id}`,
    tmdbId: raw.id,
    mediaType: resolvedType,
    title: sanitizeTitle(isTv ? raw.name || raw.title : raw.title || raw.name),
    originalTitle: sanitizeTitle(
      isTv ? raw.original_name || raw.original_title : raw.original_title || raw.original_name
    ),
    tagline: typeof raw.tagline === "string" ? raw.tagline.trim() : "",
    overview:
      typeof raw.overview === "string" && raw.overview.trim()
        ? raw.overview.trim()
        : "No synopsis available yet.",
    releaseDate: typeof rawDate === "string" ? rawDate : "",
    year: year || "TBA",
    rating: sanitizeRating(raw.vote_average),
    voteCount: typeof raw.vote_count === "number" ? raw.vote_count : 0,
    runtime: Number.isFinite(runtimeVal) ? runtimeVal : 0,
    genres: genres.slice(0, 3),
    director: "",
    country: "",
    language: (raw.original_language || "en").toUpperCase(),
    posterUrl: raw.poster_path ? `${TMDB_IMG}/w500${raw.poster_path}` : null,
    backdropUrl: raw.backdrop_path ? `${TMDB_IMG}/w1280${raw.backdrop_path}` : null,
    accentTone: TONE_PALETTE[Math.abs(raw.id || 0) % TONE_PALETTE.length],
    aspectRatio: "2.39:1",
    categories: category ? [category] : ["trending"],
    source: "tmdb",
    popularity: typeof raw.popularity === "number" && Number.isFinite(raw.popularity) ? raw.popularity : undefined,
  };
}

function getEndpoint(category: MovieCategory): { path: string; mediaType: MediaType } {
  switch (category) {
    case "now_playing":
      return { path: "/movie/now_playing", mediaType: "movie" };
    case "popular":
      return { path: "/movie/popular", mediaType: "movie" };
    case "top_rated":
      return { path: "/movie/top_rated", mediaType: "movie" };
    case "upcoming":
      return { path: "/movie/upcoming", mediaType: "movie" };
    case "tv_airing":
      return { path: "/trending/tv/week", mediaType: "tv" };
    case "tv_popular":
      return { path: "/tv/popular", mediaType: "tv" };
    case "tv_top_rated":
      return { path: "/tv/top_rated", mediaType: "tv" };
    case "trending":
    default:
      return { path: "/trending/movie/week", mediaType: "movie" };
  }
}

export async function fetchDiscoverMovies(
  category: MovieCategory = "trending",
  page = 1,
  genre = ""
): Promise<CatalogResponse> {
  const { path, mediaType } = getEndpoint(category);
  const data = await tmdbFetch<any>(path, {
    page: String(page),
    language: "en-US",
  });

  if (data && Array.isArray(data.results) && data.results.length > 0) {
    let mapped = deduplicateMovies(
      data.results.map((item: any) => mapTmdbItem(item, mediaType, category))
    );
    if (genre && genre !== "All") {
      mapped = mapped.filter((m: Movie) => movieMatchesGenreLabel(m, genre));
    }
    return {
      results: mapped,
      page: data.page || 1,
      totalPages: Math.min(data.total_pages || 1, 20),
      totalResults: data.total_results || mapped.length,
      source: "tmdb",
      category,
    };
  }

  let curated = deduplicateMovies(getCuratedList());
  if (category === "tv_airing" || category === "tv_popular" || category === "tv_top_rated") {
    curated = curated.map((m) => ({ ...m, mediaType: "tv" as const }));
  } else if (category !== "trending") {
    const filtered = curated.filter((m) => m.categories.includes(category));
    if (filtered.length > 0) curated = filtered;
  }
  if (genre && genre !== "All") {
    curated = curated.filter((m) => movieMatchesGenreLabel(m, genre));
  }
  return {
    results: curated,
    page: 1,
    totalPages: 1,
    totalResults: curated.length,
    source: "curated",
    category,
  };
}

export async function fetchHomeShelves(): Promise<HomeShelvesData> {
  const [trending, nowPlaying, popularMovies, tvThisWeek, popularShows, comingSoon] =
    await Promise.all([
      fetchDiscoverMovies("trending", 1),
      fetchDiscoverMovies("now_playing", 1),
      fetchDiscoverMovies("popular", 1),
      fetchDiscoverMovies("tv_airing", 1),
      fetchDiscoverMovies("tv_popular", 1),
      fetchDiscoverMovies("upcoming", 1),
    ]);

  const source: "tmdb" | "curated" =
    trending.source === "tmdb" ||
    nowPlaying.source === "tmdb" ||
    tvThisWeek.source === "tmdb"
      ? "tmdb"
      : "curated";

  const spotlight = trending.results.filter((m) => Boolean(m.backdropUrl || m.posterUrl)).slice(0, 5);

  return {
    source,
    spotlight: spotlight.length > 0 ? spotlight : trending.results.slice(0, 5),
    trendingMovies: trending.results.slice(0, 16),
    nowPlaying: nowPlaying.results.slice(0, 16),
    popularMovies: popularMovies.results.slice(0, 16),
    tvThisWeek: tvThisWeek.results.slice(0, 16),
    popularShows: popularShows.results.slice(0, 16),
    comingSoon: comingSoon.results.slice(0, 16),
  };
}

const TALK_OR_NEWS_GENRE_IDS = new Set([10763, 10767]); // News, Talk

function isSelfOrGuestRole(character: unknown): boolean {
  if (typeof character !== "string") return false;
  const normalized = character.trim().toLowerCase();
  return (
    normalized === "self" ||
    normalized.startsWith("self -") ||
    normalized.startsWith("self (") ||
    normalized.includes("uncredited") ||
    normalized.includes("archive footage")
  );
}

function personCreditScore(item: Movie, isSelfRole = false): number {
  const roleBoost = item.matchType === "director" ? 40 : item.matchType === "crew" ? 20 : 10;
  const billingBoost = item.billingOrder !== undefined ? Math.max(0, 15 - item.billingOrder) : 0;
  const voteScore = Math.log10(Math.max(1, item.voteCount) + 1) * 18;
  const popScore = Math.min(25, Math.log10(Math.max(1, item.popularity ?? 0) + 1) * 12);
  const ratingScore = item.rating * 1.5;
  const selfPenalty = isSelfRole ? 35 : 0;
  return roleBoost + billingBoost + voteScore + popScore + ratingScore - selfPenalty;
}

async function fetchPersonCredits(
  person: { id: number; name: string; known_for_department?: string; profile_path?: string | null }
): Promise<{ person: MatchedPerson; credits: Movie[] }> {
  const personName = sanitizeTitle(person.name);
  const data = await tmdbFetch<any>(`/person/${person.id}/combined_credits`, {
    language: "en-US",
  });

  const credits: Array<{ movie: Movie; score: number }> = [];
  if (data) {
    const rawCrew: any[] = Array.isArray(data.crew) ? data.crew : [];
    const rawCast: any[] = Array.isArray(data.cast) ? data.cast : [];

    // Prioritize directing / creator credits
    for (const item of rawCrew) {
      if (!item || (item.media_type !== "movie" && item.media_type !== "tv")) continue;
      const genreIds: number[] = Array.isArray(item.genre_ids) ? item.genre_ids : [];
      if (item.media_type === "tv" && genreIds.some((gid) => TALK_OR_NEWS_GENRE_IDS.has(gid))) continue;

      const isDirector = item.job === "Director" || item.job === "Series Director" || item.job === "Creator";
      const isKeyCrew =
        isDirector ||
        item.job === "Screenplay" ||
        item.job === "Writer" ||
        item.job === "Executive Producer" ||
        item.job === "Director of Photography" ||
        item.job === "Original Music Composer";
      if (!isKeyCrew) continue;

      const mediaType: MediaType = item.media_type === "tv" ? "tv" : "movie";
      const mapped = mapTmdbItem(item, mediaType);
      const role = isDirector ? "director" : "crew";
      const movie: Movie = {
        ...mapped,
        director: isDirector ? personName : mapped.director,
        matchType: role,
        matchLabel:
          role === "director"
            ? formatCreditLabel("director", personName, mediaType)
            : `${item.job}: ${personName}`,
        billingOrder: isDirector ? 0 : 1,
      };
      credits.push({ movie, score: personCreditScore(movie, false) });
    }

    for (const item of rawCast) {
      if (!item || (item.media_type !== "movie" && item.media_type !== "tv")) continue;
      const genreIds: number[] = Array.isArray(item.genre_ids) ? item.genre_ids : [];
      if (item.media_type === "tv" && genreIds.some((gid) => TALK_OR_NEWS_GENRE_IDS.has(gid))) continue;

      const mediaType: MediaType = item.media_type === "tv" ? "tv" : "movie";
      const mapped = mapTmdbItem(item, mediaType);
      const order = typeof item.order === "number" && Number.isFinite(item.order) ? item.order : 99;
      const selfRole = isSelfOrGuestRole(item.character);
      const movie: Movie = {
        ...mapped,
        castNames: [personName],
        matchType: "cast",
        matchLabel: formatCreditLabel("cast", personName, mediaType),
        billingOrder: order,
      };
      credits.push({ movie, score: personCreditScore(movie, selfRole) });
    }
  }

  // Sort by combined prominence before deduping so director credits beat cameo/self rows
  credits.sort((a, b) => b.score - a.score);
  const dedupedCredits = deduplicateMovies(credits.map((entry) => entry.movie)).slice(0, 24);

  return {
    person: {
      id: person.id,
      name: personName,
      knownForDepartment:
        typeof person.known_for_department === "string" && person.known_for_department
          ? person.known_for_department
          : "Acting",
      profileUrl: person.profile_path ? `${TMDB_IMG}/w185${person.profile_path}` : null,
      creditCount: dedupedCredits.length,
    },
    credits: dedupedCredits,
  };
}

export async function searchMovies(query: string, page = 1): Promise<CatalogResponse> {
  const trimmed = query.trim();
  if (!trimmed) {
    return fetchDiscoverMovies("trending", page);
  }

  const [multiData, personData] = await Promise.all([
    tmdbFetch<any>("/search/multi", {
      query: trimmed,
      page: String(page),
      language: "en-US",
      include_adult: "false",
    }),
    page === 1 && trimmed.length >= 2
      ? tmdbFetch<any>("/search/person", {
          query: trimmed,
          page: "1",
          language: "en-US",
          include_adult: "false",
        })
      : Promise.resolve(null),
  ]);

  const curatedPool = getCuratedList();

  if (
    (multiData && Array.isArray(multiData.results)) ||
    (personData && Array.isArray(personData.results))
  ) {
    const rawMulti: any[] = Array.isArray(multiData?.results) ? multiData.results : [];
    const mediaHits = rawMulti
      .filter((item: any) => item && (item.media_type === "movie" || item.media_type === "tv"))
      .map((item: any) => mapTmdbItem(item, item.media_type === "tv" ? "tv" : "movie"));

    // Collect top unique people (deduped by TMDB ID and normalized name to avoid duplicate entries)
    const rawPeopleCandidates: any[] = [
      ...(Array.isArray(personData?.results) ? personData.results : []),
      ...rawMulti.filter((item: any) => item && item.media_type === "person"),
    ];
    const seenPersonIds = new Set<number>();
    const seenPersonNames = new Set<string>();
    const topPeople: any[] = [];
    for (const p of rawPeopleCandidates) {
      if (!p || typeof p.id !== "number" || seenPersonIds.has(p.id)) continue;
      const normName = sanitizeTitle(p.name).toLowerCase();
      if (!normName || seenPersonNames.has(normName)) continue;
      seenPersonIds.add(p.id);
      seenPersonNames.add(normName);
      topPeople.push(p);
      if (topPeople.length >= 3) break;
    }

    const creditBundles =
      page === 1 && topPeople.length > 0
        ? await Promise.all(topPeople.map((p) => fetchPersonCredits(p)))
        : [];

    const personCreditMovies: Movie[] = [];
    const matchedPeople: MatchedPerson[] = [];

    for (const bundle of creditBundles) {
      if (bundle.credits.length > 0) {
        matchedPeople.push(bundle.person);
        personCreditMovies.push(...bundle.credits);
      } else {
        // Fallback to TMDB known_for array if combined_credits request failed
        const rawPerson = topPeople.find((p) => p.id === bundle.person.id);
        const knownFor: any[] = Array.isArray(rawPerson?.known_for) ? rawPerson.known_for : [];
        const kfCredits = knownFor
          .filter((item) => item && (item.media_type === "movie" || item.media_type === "tv"))
          .map((item) => {
            const mediaType: MediaType = item.media_type === "tv" ? "tv" : "movie";
            const isDirector = bundle.person.knownForDepartment === "Directing";
            return {
              ...mapTmdbItem(item, mediaType),
              director: isDirector ? bundle.person.name : "",
              castNames: isDirector ? [] : [bundle.person.name],
              matchType: (isDirector ? "director" : "cast") as "director" | "cast",
              matchLabel: formatCreditLabel(isDirector ? "director" : "cast", bundle.person.name, mediaType),
            };
          });
        if (kfCredits.length > 0) {
          matchedPeople.push({ ...bundle.person, creditCount: kfCredits.length });
          personCreditMovies.push(...kfCredits);
        }
      }
    }

    // Merge curated entries so local credit/metadata matches are also discoverable
    const pool = deduplicateMovies([
      ...mediaHits,
      ...personCreditMovies,
      ...(trimmed.length === 1 || mediaHits.length < 5 ? curatedPool : []),
    ]);

    const ranked = rankAndFilterMovies(pool, trimmed);

    // Also include curated people if TMDB didn't return any for this query
    const mergedPeople =
      matchedPeople.length > 0 ? matchedPeople : extractMatchedPeople(ranked, trimmed);

    return {
      results: ranked,
      matchedPeople: mergedPeople,
      page: multiData?.page || 1,
      totalPages: Math.min(multiData?.total_pages || 1, 20),
      totalResults: Math.max(ranked.length, Number(multiData?.total_results || 0)),
      source: "tmdb",
    };
  }

  const curated = rankAndFilterMovies(curatedPool, trimmed);
  const matchedPeople = extractMatchedPeople(curated, trimmed);
  return {
    results: curated,
    matchedPeople,
    page: 1,
    totalPages: 1,
    totalResults: curated.length,
    source: "curated",
  };
}

export async function fetchMovieDetail(id: string): Promise<MovieDetail | null> {
  const curated = getCuratedDetail(id);
  if (curated) return curated;

  let mediaType: MediaType = "movie";
  let numericId = "";

  if (id.startsWith("tv-")) {
    mediaType = "tv";
    numericId = id.slice(3);
  } else if (id.startsWith("tmdb-")) {
    mediaType = "movie";
    numericId = id.slice(5);
  } else if (/^\d+$/.test(id)) {
    mediaType = "movie";
    numericId = id;
  } else {
    return null;
  }

  if (!/^\d+$/.test(numericId)) return null;

  const data = await tmdbFetch<any>(`/${mediaType}/${numericId}`, {
    language: "en-US",
    append_to_response: "credits,videos,reviews,similar",
  });

  if (!data) return null;

  const base = mapTmdbItem(data, mediaType);
  const rawCast: any[] = Array.isArray(data.credits?.cast) ? data.credits.cast : [];
  const rawCrew: any[] = Array.isArray(data.credits?.crew) ? data.credits.crew : [];
  const rawVideos: any[] = Array.isArray(data.videos?.results) ? data.videos.results : [];
  const rawReviews: any[] = Array.isArray(data.reviews?.results) ? data.reviews.results : [];
  const rawSimilar: any[] = Array.isArray(data.similar?.results) ? data.similar.results : [];

  const directorEntry =
    mediaType === "tv"
      ? Array.isArray(data.created_by) && data.created_by[0]
        ? data.created_by[0].name
        : rawCrew.find((c) => c.job === "Director" || c.job === "Executive Producer")?.name || ""
      : rawCrew.find((c) => c.job === "Director")?.name || "";

  const cast: CastMember[] = rawCast.slice(0, 12).map((member) => ({
    id: member.id,
    name: sanitizeTitle(member.name),
    character: typeof member.character === "string" ? member.character.trim() : "",
    profileUrl: member.profile_path ? `${TMDB_IMG}/w342${member.profile_path}` : null,
  }));

  const preferredJobs = new Set([
    "Director",
    "Screenplay",
    "Writer",
    "Director of Photography",
    "Original Music Composer",
    "Composer",
    "Editor",
    "Production Design",
    "Executive Producer",
  ]);
  const crew: CrewMember[] = rawCrew
    .filter((c) => preferredJobs.has(c.job))
    .slice(0, 8)
    .map((member) => ({
      id: member.id,
      name: sanitizeTitle(member.name),
      job: member.job || "",
      department: member.department || "",
    }));

  const videos: MovieVideo[] = rawVideos
    .filter((v) => v.site === "YouTube" && typeof v.key === "string" && v.key)
    .sort((a, b) => (a.type === "Trailer" ? -1 : b.type === "Trailer" ? 1 : 0))
    .slice(0, 4)
    .map((v) => ({
      id: String(v.id || v.key),
      key: v.key,
      name: sanitizeTitle(v.name || "Trailer"),
      site: v.site,
      type: v.type || "Video",
    }));

  const reviews: MovieReview[] = rawReviews.slice(0, 6).map((rev) => ({
    id: String(rev.id || `${base.id}-${Math.random()}`),
    movieId: base.id,
    movieTitle: base.title,
    author: sanitizeTitle(rev.author || "Viewer"),
    rating: sanitizeRating(rev.author_details?.rating) || 8,
    title: `Review by ${sanitizeTitle(rev.author || "Viewer")}`,
    content: typeof rev.content === "string" ? rev.content.trim() : "",
    createdAt: rev.created_at || new Date().toISOString(),
    source: "tmdb",
  }));

  const similar: Movie[] = deduplicateMovies(
    rawSimilar.slice(0, 8).map((item) => mapTmdbItem(item, mediaType))
  ).slice(0, 4);

  const country =
    Array.isArray(data.production_countries) && data.production_countries[0]
      ? data.production_countries[0].name
      : Array.isArray(data.origin_country) && data.origin_country[0]
      ? data.origin_country[0]
      : "";

  return {
    ...base,
    director: sanitizeTitle(directorEntry || "—"),
    country,
    budget: typeof data.budget === "number" ? data.budget : 0,
    revenue: typeof data.revenue === "number" ? data.revenue : 0,
    status: typeof data.status === "string" ? data.status : "Released",
    cast,
    crew,
    videos,
    reviews,
    similar,
  };
}
