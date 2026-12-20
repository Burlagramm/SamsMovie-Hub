import { NextRequest, NextResponse } from "next/server";
import { proxyToFastApi } from "@/lib/fastapiProxy";
import { searchMovies } from "@/lib/tmdbServer";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") || "";
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

  const proxied = await proxyToFastApi(
    `/api/tmdb/search?q=${encodeURIComponent(query)}&page=${page}`
  );
  if (proxied) return proxied;

  const data = await searchMovies(query, page);
  return NextResponse.json(data);
}
