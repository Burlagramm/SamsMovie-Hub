import { fetchDiscoverMovies } from "@/lib/tmdbServer";
import { getCuratedReviews } from "@/lib/curatedCatalog";
import { HomeShowcase } from "@/components/HomeShowcase";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await fetchDiscoverMovies("trending", 1);
  const featuredReviews = getCuratedReviews().slice(0, 3);

  return (
    <HomeShowcase
      movies={data.results}
      source={data.source}
      featuredReviews={featuredReviews}
    />
  );
}
