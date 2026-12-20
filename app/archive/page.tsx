import { fetchDiscoverMovies, searchMovies } from "@/lib/tmdbServer";
import { ArchiveBrowser } from "@/components/ArchiveBrowser";

export const dynamic = "force-dynamic";

export default async function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const initialQuery = (sp.q || "").trim();
  const initialData = initialQuery
    ? await searchMovies(initialQuery, 1)
    : await fetchDiscoverMovies("trending", 1);

  return <ArchiveBrowser initialData={initialData} initialQuery={initialQuery} />;
}
