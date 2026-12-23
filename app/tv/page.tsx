import { fetchDiscoverMovies, searchMovies } from "@/lib/tmdbServer";
import { CatalogBrowseClient } from "@/components/CatalogBrowseClient";
import { CURATED_GENRES } from "@/lib/curatedCatalog";
import { parseBrowseParams } from "@/lib/searchState";
import type { MovieCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

const TV_TABS: { value: MovieCategory; label: string }[] = [
  { value: "tv_airing", label: "On TV This Week" },
  { value: "tv_popular", label: "Popular Shows" },
  { value: "tv_top_rated", label: "Top Rated" },
];

const VALID_CATEGORIES = TV_TABS.map((t) => t.value);

export default async function TvShowsPage({
  searchParams,
}: {
  searchParams: Promise<{ cat?: string; category?: string; q?: string; genre?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const parsed = parseBrowseParams(sp, VALID_CATEGORIES, "tv_airing", {
    allowedGenres: CURATED_GENRES,
  });
  const activeCategory = parsed.category ?? "tv_airing";
  const initialData = parsed.q
    ? await searchMovies(parsed.q, parsed.page)
    : await fetchDiscoverMovies(activeCategory, parsed.page, parsed.genre);

  return (
    <CatalogBrowseClient
      title="TV Shows"
      eyebrow="Series & Limited Runs"
      description="Track what is airing this week, popular binge-worthy picks, and acclaimed series."
      categories={TV_TABS}
      initialCategory={activeCategory}
      defaultCategory="tv_airing"
      initialData={initialData}
      initialQuery={parsed.q}
      initialGenre={parsed.genre}
      initialPage={parsed.page}
      basePath="/tv"
      from="tv"
      filterMediaType="tv"
      layoutId="tv-category-pill"
    />
  );
}
