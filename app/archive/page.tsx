import { fetchDiscoverMovies, searchMovies } from "@/lib/tmdbServer";
import { ArchiveBrowser } from "@/components/ArchiveBrowser";
import { CURATED_GENRES } from "@/lib/curatedCatalog";
import { parseBrowseParams } from "@/lib/searchState";
import type { MovieCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

const ARCHIVE_CATEGORIES: MovieCategory[] = ["trending", "top_rated", "now_playing", "upcoming"];

export default async function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; cat?: string; genre?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const parsed = parseBrowseParams(sp, ARCHIVE_CATEGORIES, "trending", {
    allowNullCategoryOnQuery: true,
    allowedGenres: CURATED_GENRES,
  });

  const initialData = parsed.q
    ? await searchMovies(parsed.q, parsed.page)
    : await fetchDiscoverMovies(parsed.category ?? "trending", parsed.page, parsed.genre);

  return (
    <ArchiveBrowser
      initialData={initialData}
      initialQuery={parsed.q}
      initialCategory={parsed.category ?? "trending"}
      initialGenre={parsed.genre}
      initialPage={parsed.page}
    />
  );
}
