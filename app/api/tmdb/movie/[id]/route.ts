import { NextRequest, NextResponse } from "next/server";
import { fetchMovieDetail } from "@/lib/tmdbServer";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const movie = await fetchMovieDetail(id);
  if (!movie) {
    return NextResponse.json({ error: "Film not found" }, { status: 404 });
  }
  return NextResponse.json(movie);
}
