import { fetchDiscoverMovies, searchMovies } from "@/lib/tmdbServer";
import { CatalogBrowseClient } from "@/components/CatalogBrowseClient";
import { CURATED_GENRES } from "@/lib/curatedCatalog";
import { parseBrowseParams } from "@/lib/searchState";
import type { MovieCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

const EXPLORE_TABS: { value: MovieCategory; label: string }[] = [
  { value: "trending", label: "Trending Movies" },
  { value: "tv_airing", label: "Trending TV" },
  { value: "popular", label: "Popular Movies" },
  { value: "tv_popular", label: "Popular Shows" },
  { value: "top_rated", label: "Top Rated" },
];

const VALID_CATEGORIES = EXPLORE_TABS.map((t) => t.value);

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; cat?: string; genre?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const parsed = parseBrowseParams(sp, VALID_CATEGORIES, "trending", {
    allowNullCategoryOnQuery: true,
    allowedGenres: CURATED_GENRES,
  });

  const initialData = parsed.q
    ? await searchMovies(parsed.q, parsed.page)
    : await fetchDiscoverMovies(parsed.category ?? "trending", parsed.page, parsed.genre);

  return (
    <CatalogBrowseClient
      title="Explore"
      eyebrow="Movies & TV Index"
      description="Search across movies and TV shows with ranked results, category filtering, and English/Turkish genre matching."
      categories={EXPLORE_TABS}
      initialCategory={parsed.category}
      defaultCategory="trending"
      initialData={initialData}
      initialQuery={parsed.q}
      initialGenre={parsed.genre}
      initialPage={parsed.page}
      basePath="/explore"
      from="explore"
      filterMediaType="all"
      layoutId="explore-category-pill"
    />
  );
}
