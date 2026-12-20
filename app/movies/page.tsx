import { fetchDiscoverMovies } from "@/lib/tmdbServer";
import { CatalogBrowseClient } from "@/components/CatalogBrowseClient";
import type { MovieCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

const MOVIE_TABS: { value: MovieCategory; label: string }[] = [
  { value: "trending", label: "Trending" },
  { value: "now_playing", label: "Now Playing" },
  { value: "popular", label: "Popular" },
  { value: "top_rated", label: "Top Rated" },
  { value: "upcoming", label: "Coming Soon" },
];

export default async function MoviesPage({
  searchParams,
}: {
  searchParams: Promise<{ cat?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const rawCat = sp.cat as MovieCategory | undefined;
  const initialCategory: MovieCategory =
    rawCat && MOVIE_TABS.some((t) => t.value === rawCat) ? rawCat : "trending";
  const initialData = await fetchDiscoverMovies(initialCategory, 1);

  return (
    <CatalogBrowseClient
      title="Movies"
      eyebrow="Feature Films"
      description="Browse trending releases, cinema runs, crowd favourites, and upcoming premieres."
      categories={MOVIE_TABS}
      initialCategory={initialCategory}
      initialData={initialData}
      initialQuery={sp.q || ""}
      from="movies"
      filterMediaType="movie"
      layoutId="movies-category-pill"
    />
  );
}
