import { NextRequest, NextResponse } from "next/server";
import { fetchDiscoverMovies } from "@/lib/tmdbServer";
import type { MovieCategory } from "@/lib/types";

const ALLOWED_CATEGORIES: MovieCategory[] = ["trending", "top_rated", "now_playing", "upcoming"];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawCategory = searchParams.get("category") as MovieCategory | null;
  const category: MovieCategory =
    rawCategory && ALLOWED_CATEGORIES.includes(rawCategory) ? rawCategory : "trending";
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
  const genre = searchParams.get("genre") || "";

  const data = await fetchDiscoverMovies(category, page, genre);
  return NextResponse.json(data);
}
