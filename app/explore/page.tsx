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
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const sp = await searchParams;
  const initialQuery = (sp.q || "").trim();
  const rawCategory = sp.category as MovieCategory | undefined;
  const validCategory =
    rawCategory && EXPLORE_TABS.some((t) => t.value === rawCategory) ? rawCategory : null;

  // When arriving from header search (?q=...) without an explicit category tab,
  // search across all categories. Otherwise default to "trending".
  const initialCategory: MovieCategory | null =
    validCategory ?? (initialQuery ? null : "trending");

  const initialData = initialQuery
    ? await searchMovies(initialQuery, 1)
    : await fetchDiscoverMovies(initialCategory ?? "trending", 1);

  return (
    <CatalogBrowseClient
      title="Explore"
      eyebrow="Movies & TV Index"
      description="Search across movies and TV shows with ranked results, category filtering, and English/Turkish genre matching."
      categories={EXPLORE_TABS}
      initialCategory={initialCategory}
      defaultCategory="trending"
      initialData={initialData}
      initialQuery={initialQuery}
      from="explore"
      filterMediaType="all"
      layoutId="explore-category-pill"
    />
  );
}
