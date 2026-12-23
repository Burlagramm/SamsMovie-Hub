import { fetchDiscoverMovies, searchMovies } from "@/lib/tmdbServer";
import { CatalogBrowseClient } from "@/components/CatalogBrowseClient";
import { CURATED_GENRES } from "@/lib/curatedCatalog";
import { parseBrowseParams } from "@/lib/searchState";
import type { MovieCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

const MOVIE_TABS: { value: MovieCategory; label: string }[] = [
  { value: "trending", label: "Trending" },
  { value: "now_playing", label: "Now Playing" },
  { value: "popular", label: "Popular" },
  { value: "top_rated", label: "Top Rated" },
  { value: "upcoming", label: "Coming Soon" },
];

const VALID_CATEGORIES = MOVIE_TABS.map((t) => t.value);

export default async function MoviesPage({
  searchParams,
}: {
  searchParams: Promise<{ cat?: string; category?: string; q?: string; genre?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const parsed = parseBrowseParams(sp, VALID_CATEGORIES, "trending", {
    allowedGenres: CURATED_GENRES,
  });
  const activeCategory = parsed.category ?? "trending";
  const initialData = parsed.q
    ? await searchMovies(parsed.q, parsed.page)
    : await fetchDiscoverMovies(activeCategory, parsed.page, parsed.genre);

  return (
    <CatalogBrowseClient
      title="Movies"
      eyebrow="Feature Films"
      description="Browse trending releases, cinema runs, crowd favourites, and upcoming premieres."
      categories={MOVIE_TABS}
      initialCategory={activeCategory}
      defaultCategory="trending"
      initialData={initialData}
      initialQuery={parsed.q}
      initialGenre={parsed.genre}
      initialPage={parsed.page}
      basePath="/movies"
      from="movies"
      filterMediaType="movie"
      layoutId="movies-category-pill"
    />
  );
}
