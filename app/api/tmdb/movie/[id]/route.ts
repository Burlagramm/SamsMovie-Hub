import { NextRequest, NextResponse } from "next/server";
import { proxyToFastApi } from "@/lib/fastapiProxy";
import { fetchMovieDetail } from "@/lib/tmdbServer";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
    return NextResponse.json({ error: "Invalid ID" }, { status: 400 });
  }

  const proxied = await proxyToFastApi(`/api/tmdb/movie/${encodeURIComponent(id)}`);
  if (proxied) return proxied;

  const movie = await fetchMovieDetail(id);
  if (!movie) {
    return NextResponse.json({ error: "Film not found" }, { status: 404 });
  }
  return NextResponse.json(movie);
}
