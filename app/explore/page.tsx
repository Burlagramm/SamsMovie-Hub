import { fetchDiscoverMovies, searchMovies } from "@/lib/tmdbServer";
import { CatalogBrowseClient } from "@/components/CatalogBrowseClient";
import type { MovieCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

const EXPLORE_TABS: { value: MovieCategory; label: string }[] = [
  { value: "trending", label: "Trending Movies" },
  { value: "tv_airing", label: "Trending TV" },
  { value: "popular", label: "Popular Movies" },
  { value: "tv_popular", label: "Popular Shows" },
  { value: "top_rated", label: "Top Rated" },
];

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const initialQuery = (sp.q || "").trim();
  const initialData = initialQuery
    ? await searchMovies(initialQuery, 1)
    : await fetchDiscoverMovies("trending", 1);

  return (
    <CatalogBrowseClient
      title="Explore"
      eyebrow="Movies & TV Index"
      description="Search across movies and TV shows with ranked results and English/Turkish genre matching."
      categories={EXPLORE_TABS}
      initialCategory="trending"
      initialData={initialData}
      initialQuery={initialQuery}
      from="explore"
      filterMediaType="all"
      layoutId="explore-category-pill"
    />
  );
}
