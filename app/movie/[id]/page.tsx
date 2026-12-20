import { Suspense } from "react";
import { notFound } from "next/navigation";
import { fetchMovieDetail } from "@/lib/tmdbServer";
import { MovieDetailView } from "@/components/MovieDetailView";

export const dynamic = "force-dynamic";

export default async function MovieDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const movie = await fetchMovieDetail(id);

  if (!movie) {
    notFound();
  }

  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <MovieDetailView movie={movie} />
    </Suspense>
  );
}
