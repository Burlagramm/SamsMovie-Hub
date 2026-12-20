import { fetchHomeShelves } from "@/lib/tmdbServer";
import { HomeShowcase } from "@/components/HomeShowcase";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const shelves = await fetchHomeShelves();
  return <HomeShowcase shelves={shelves} />;
}
