import { fetchDiscoverMovies } from "@/lib/tmdbServer";
import { CatalogBrowseClient } from "@/components/CatalogBrowseClient";
import type { MovieCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

const TV_TABS: { value: MovieCategory; label: string }[] = [
  { value: "tv_airing", label: "On TV This Week" },
  { value: "tv_popular", label: "Popular Shows" },
  { value: "tv_top_rated", label: "Top Rated" },
];

export default async function TvShowsPage({
  searchParams,
}: {
  searchParams: Promise<{ cat?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const rawCat = sp.cat as MovieCategory | undefined;
  const initialCategory: MovieCategory =
    rawCat && TV_TABS.some((t) => t.value === rawCat) ? rawCat : "tv_airing";
  const initialData = await fetchDiscoverMovies(initialCategory, 1);

  return (
    <CatalogBrowseClient
      title="TV Shows"
      eyebrow="Series & Limited Runs"
      description="Track what is airing this week, popular binge-worthy picks, and acclaimed series."
      categories={TV_TABS}
      initialCategory={initialCategory}
      initialData={initialData}
      initialQuery={sp.q || ""}
      from="tv"
      filterMediaType="tv"
      layoutId="tv-category-pill"
    />
  );
}
