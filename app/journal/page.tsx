import { getCuratedReviews } from "@/lib/curatedCatalog";
import { JournalView } from "@/components/JournalView";

export default function JournalPage() {
  const seededReviews = getCuratedReviews();
  return <JournalView seededReviews={seededReviews} />;
}
