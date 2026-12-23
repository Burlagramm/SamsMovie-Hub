import type { MatchedPerson, MatchType, Movie } from "./types";

// Canonical genre aliases normalizing English & Turkish labels
const GENRE_ALIASES: Record<string, string[]> = {
  action: ["action", "aksiyon"],
  adventure: ["adventure", "macera"],
  animation: ["animation", "animasyon"],
  comedy: ["comedy", "komedi"],
  crime: ["crime", "suc", "suç"],
  documentary: ["documentary", "belgesel"],
  drama: ["drama", "dram"],
  family: ["family", "aile"],
  fantasy: ["fantasy", "fantastik"],
  history: ["history", "tarih", "tarihi"],
  horror: ["horror", "korku"],
  music: ["music", "muzik", "müzik"],
  mystery: ["mystery", "gizem"],
  romance: ["romance", "romantik", "ask", "aşk"],
  "sci-fi": ["sci-fi", "scifi", "science fiction", "bilim kurgu", "bilimkurgu", "bilim"],
  thriller: ["thriller", "gerilim"],
  war: ["war", "savas", "savaş"],
  western: ["western", "kovboy"],
  "neo-noir": ["neo-noir", "noir", "kara film"],
  architecture: ["architecture", "mimari", "mimarlik", "mimarlık"],
};

const MATCH_TYPE_PRIORITY: Record<MatchType, number> = {
  title: 0,
  metadata: 1,
  director: 2,
  cast: 3,
  crew: 4,
};

function foldText(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/\s+/g, " ")
    .trim();
}

function parseReleaseYear(year: string | undefined): number {
  const num = Number.parseInt(year || "", 10);
  return Number.isFinite(num) ? num : 0;
}

export function matchesPersonQuery(personName: string, foldedQuery: string): boolean {
  const name = foldText(personName);
  if (!name || !foldedQuery) return false;

  // Single-character queries match word prefixes only to avoid noisy substring hits
  if (foldedQuery.length === 1) {
    return name.split(/\s+/).some((token) => token.startsWith(foldedQuery));
  }

  if (name.includes(foldedQuery)) return true;

  // Support partial multi-token queries (e.g. "brad p" -> "brad pitt", "a hitch" -> "alfred hitchcock")
  const queryTokens = foldedQuery.split(/\s+/).filter(Boolean);
  if (queryTokens.length > 1) {
    const nameTokens = name.split(/\s+/).filter(Boolean);
    return queryTokens.every((qt) => nameTokens.some((nt) => nt.startsWith(qt)));
  }

  return false;
}

export function formatCreditLabel(
  role: "director" | "cast" | "crew",
  personName: string,
  mediaType?: "movie" | "tv"
): string {
  const clean = personName.trim();
  if (!clean) return "";
  if (role === "director") {
    return mediaType === "tv" ? `Created by ${clean}` : `Directed by ${clean}`;
  }
  if (role === "cast") {
    return `Starring ${clean}`;
  }
  return `Crew: ${clean}`;
}

export function normalizeGenreQuery(rawQuery: string): string[] {
  const q = foldText(rawQuery);
  if (!q) return [];

  const matched = new Set<string>();
  const isSingleChar = q.length === 1;
  const maxSingleCharExpansions = 2;

  for (const [canonical, aliases] of Object.entries(GENRE_ALIASES)) {
    const foldedAliases = aliases.map(foldText);
    const exactMatch = foldedAliases.some((a) => a === q || foldText(canonical) === q);
    const prefixMatch = foldedAliases.some((a) => a.startsWith(q));
    const subMatch = !isSingleChar && foldedAliases.some((a) => a.includes(q));

    if (exactMatch || prefixMatch || subMatch) {
      matched.add(canonical);
      if (isSingleChar && matched.size >= maxSingleCharExpansions) {
        break;
      }
    }
  }

  return Array.from(matched);
}

export function movieMatchesNormalizedGenres(movie: Movie, targetCanonicals: string[]): boolean {
  if (targetCanonicals.length === 0) return false;
  const movieGenres = movie.genres.map(foldText);
  const movieCategories = (movie.categories || []).map(foldText);

  return targetCanonicals.some((canonical) => {
    const aliases = (GENRE_ALIASES[canonical] || [canonical]).map(foldText);
    return (
      movieGenres.some((mg) =>
        aliases.some((alias) => mg === alias || mg.includes(alias) || alias.includes(mg))
      ) ||
      movieCategories.some((mc) => mc.includes(canonical) || aliases.some((a) => mc.includes(a)))
    );
  });
}

export function movieMatchesGenreLabel(movie: Movie, selectedGenre: string): boolean {
  const clean = foldText(selectedGenre);
  if (!clean || clean === "all" || clean === "tumu") return true;
  const targets = normalizeGenreQuery(selectedGenre);
  if (targets.length > 0 && movieMatchesNormalizedGenres(movie, targets)) {
    return true;
  }
  return movie.genres.some((g) => foldText(g).includes(clean));
}

function getMovieDedupKey(movie: Movie): string {
  const mediaPrefix = movie.mediaType === "tv" ? "tv" : "tmdb";
  return movie.tmdbId ? `${mediaPrefix}-${movie.tmdbId}` : String(movie.id).toLowerCase();
}

export function deduplicateMovies(movies: Movie[]): Movie[] {
  const byKey = new Map<string, Movie>();

  for (const movie of movies) {
    const key = getMovieDedupKey(movie);
    if (!key) continue;

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, movie);
      continue;
    }

    // Merge metadata while preserving the strongest matchType/matchLabel
    const existingRank = existing.matchType ? MATCH_TYPE_PRIORITY[existing.matchType] : 99;
    const incomingRank = movie.matchType ? MATCH_TYPE_PRIORITY[movie.matchType] : 99;
    const preferIncomingMatch =
      incomingRank < existingRank ||
      (incomingRank === existingRank && Boolean(movie.matchLabel) && !existing.matchLabel);

    byKey.set(key, {
      ...existing,
      ...movie,
      director: movie.director || existing.director,
      castNames:
        movie.castNames && movie.castNames.length >= (existing.castNames?.length || 0)
          ? movie.castNames
          : existing.castNames,
      crewNames:
        movie.crewNames && movie.crewNames.length >= (existing.crewNames?.length || 0)
          ? movie.crewNames
          : existing.crewNames,
      tags: movie.tags && movie.tags.length > 0 ? movie.tags : existing.tags,
      posterUrl: movie.posterUrl || existing.posterUrl,
      backdropUrl: movie.backdropUrl || existing.backdropUrl,
      popularity: Math.max(movie.popularity ?? 0, existing.popularity ?? 0) || undefined,
      billingOrder:
        existing.billingOrder !== undefined && movie.billingOrder !== undefined
          ? Math.min(existing.billingOrder, movie.billingOrder)
          : movie.billingOrder ?? existing.billingOrder,
      matchType: preferIncomingMatch ? movie.matchType : existing.matchType,
      matchLabel: preferIncomingMatch ? movie.matchLabel : existing.matchLabel,
    });
  }

  return Array.from(byKey.values());
}

function findCreditMatch(
  movie: Movie,
  foldedQuery: string
): { role: "director" | "cast" | "crew"; label: string; billingOrder?: number } | null {
  // 1) Local/curated director field
  if (movie.director && matchesPersonQuery(movie.director, foldedQuery)) {
    return {
      role: "director",
      label: formatCreditLabel("director", movie.director, movie.mediaType),
      billingOrder: 0,
    };
  }

  // 2) Pre-tagged person match coming from server TMDB credits lookup
  if (
    movie.matchType === "director" ||
    movie.matchType === "cast" ||
    movie.matchType === "crew"
  ) {
    return {
      role: movie.matchType,
      label: movie.matchLabel || "",
      billingOrder: movie.billingOrder,
    };
  }

  // 3) Local/curated cast names
  const castNames = movie.castNames || [];
  const castIdx = castNames.findIndex((name) => matchesPersonQuery(name, foldedQuery));
  if (castIdx !== -1) {
    return {
      role: "cast",
      label: formatCreditLabel("cast", castNames[castIdx], movie.mediaType),
      billingOrder: castIdx,
    };
  }

  // 4) Local/curated crew names
  const crewNames = movie.crewNames || [];
  const matchedCrew = crewNames.find((name) => matchesPersonQuery(name, foldedQuery));
  if (matchedCrew) {
    return {
      role: "crew",
      label: formatCreditLabel("crew", matchedCrew, movie.mediaType),
    };
  }

  return null;
}

export function extractMatchedPeople(movies: Movie[], rawQuery: string): MatchedPerson[] {
  const q = foldText(rawQuery);
  if (!q) return [];

  const people = new Map<string, { person: MatchedPerson; seenMovies: Set<string> }>();

  const addMatch = (name: string, dept: string, movieKey: string) => {
    const cleanName = name.trim();
    if (!cleanName || !matchesPersonQuery(cleanName, q)) return;
    const key = foldText(cleanName);
    const existing = people.get(key);
    if (!existing) {
      people.set(key, {
        person: {
          id: `person-${key.replace(/\s+/g, "-")}`,
          name: cleanName,
          knownForDepartment: dept,
          profileUrl: null,
          creditCount: 1,
        },
        seenMovies: new Set([movieKey]),
      });
      return;
    }
    if (!existing.seenMovies.has(movieKey)) {
      existing.seenMovies.add(movieKey);
      existing.person.creditCount += 1;
    }
    if (dept === "Directing" && existing.person.knownForDepartment !== "Directing") {
      existing.person.knownForDepartment = dept;
    }
  };

  for (const movie of movies) {
    const movieKey = getMovieDedupKey(movie);
    if (movie.director) addMatch(movie.director, "Directing", movieKey);
    for (const castName of movie.castNames || []) {
      addMatch(castName, "Acting", movieKey);
    }
    for (const crewName of movie.crewNames || []) {
      addMatch(crewName, "Crew", movieKey);
    }
  }

  return Array.from(people.values())
    .map((entry) => entry.person)
    .sort((a, b) => {
      if (b.creditCount !== a.creditCount) return b.creditCount - a.creditCount;
      const aStarts = foldText(a.name).startsWith(q) ? 0 : 1;
      const bStarts = foldText(b.name).startsWith(q) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return a.name.localeCompare(b.name);
    });
}

/**
 * Ranks non-empty search queries strictly in two tiers:
 * - Tier 1: Direct title matches (prefix > substring) and metadata matches (genre/tags/overview/tagline)
 * - Tier 2: Credit matches (director / cast / crew), ordered by popularity, billing order, release year, and rating
 */
export function rankAndFilterMovies(movies: Movie[], rawQuery: string): Movie[] {
  const deduped = deduplicateMovies(movies);
  const q = foldText(rawQuery);
  if (!q) return deduped;

  const isSingleChar = q.length === 1;
  const matchedGenres = normalizeGenreQuery(rawQuery);

  const tier1Prefix: Movie[] = [];
  const tier1Contains: Movie[] = [];
  const tier1Metadata: Movie[] = [];
  const tier2Credits: Movie[] = [];

  for (const movie of deduped) {
    const title = foldText(movie.title);
    const originalTitle = foldText(movie.originalTitle || "");

    if (title.startsWith(q) || (originalTitle && originalTitle.startsWith(q))) {
      tier1Prefix.push({ ...movie, matchType: "title", matchLabel: undefined });
      continue;
    }

    if (title.includes(q) || (originalTitle && originalTitle.includes(q))) {
      tier1Contains.push({ ...movie, matchType: "title", matchLabel: undefined });
      continue;
    }

    const overviewHit = !isSingleChar && foldText(movie.overview || "").includes(q);
    const taglineHit = !isSingleChar && foldText(movie.tagline || "").includes(q);
    const tagHit = !isSingleChar && (movie.tags || []).some((t) => foldText(t).includes(q));
    const genreHit = movieMatchesNormalizedGenres(movie, matchedGenres);

    if (genreHit || tagHit || overviewHit || taglineHit) {
      if (!isSingleChar || tier1Metadata.length < 6) {
        tier1Metadata.push({ ...movie, matchType: "metadata", matchLabel: undefined });
      }
      continue;
    }

    const creditHit = findCreditMatch(movie, q);
    if (creditHit) {
      tier2Credits.push({
        ...movie,
        matchType: creditHit.role,
        matchLabel: creditHit.label || movie.matchLabel,
        billingOrder: creditHit.billingOrder ?? movie.billingOrder,
      });
    }
  }

  const byScoreAndTitle = (a: Movie, b: Movie) => {
    if (b.rating !== a.rating) return b.rating - a.rating;
    return a.title.localeCompare(b.title);
  };

  const byCreditRelevance = (a: Movie, b: Movie) => {
    const score = (m: Movie) => {
      const roleBoost = m.matchType === "director" ? 25 : m.matchType === "crew" ? 10 : 0;
      const voteBoost = Math.log10(Math.max(1, m.voteCount) + 1) * 20;
      const popBoost = Math.min(25, Math.log10(Math.max(1, m.popularity ?? 0) + 1) * 10);
      const billBoost = m.billingOrder !== undefined ? Math.max(0, 10 - m.billingOrder) : 0;
      return roleBoost + voteBoost + popBoost + billBoost + m.rating * 1.5;
    };
    const scoreDiff = score(b) - score(a);
    if (Math.abs(scoreDiff) > 0.01) return scoreDiff;

    const yearDiff = parseReleaseYear(b.year) - parseReleaseYear(a.year);
    if (yearDiff !== 0) return yearDiff;

    return a.title.localeCompare(b.title);
  };

  tier1Prefix.sort(byScoreAndTitle);
  tier1Contains.sort(byScoreAndTitle);
  tier1Metadata.sort(byScoreAndTitle);
  tier2Credits.sort(byCreditRelevance);

  return [...tier1Prefix, ...tier1Contains, ...tier1Metadata, ...tier2Credits];
}
