import asyncio
import json
import re
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlencode

import httpx

from .config import settings
from .search_ranking import deduplicate_movies, movie_matches_genre_label, rank_and_filter_movies

DATA_DIR = Path(__file__).resolve().parent / "data"
CURATED_PATH = DATA_DIR / "curated_catalog.json"

GENRE_MAP: Dict[int, str] = {
    28: "Action",
    12: "Adventure",
    16: "Animation",
    35: "Comedy",
    80: "Crime",
    99: "Documentary",
    18: "Drama",
    10751: "Family",
    14: "Fantasy",
    36: "History",
    27: "Horror",
    10402: "Music",
    9648: "Mystery",
    10749: "Romance",
    878: "Sci-Fi",
    53: "Thriller",
    10752: "War",
    37: "Western",
    10759: "Action & Adventure",
    10762: "Kids",
    10763: "News",
    10764: "Reality",
    10765: "Sci-Fi & Fantasy",
    10766: "Soap",
    10767: "Talk",
    10768: "War & Politics",
}

TONE_PALETTE = ["#2D3B4C", "#3A4954", "#5A3921", "#4C3649", "#2D3840", "#423428"]

ENDPOINT_MAP: Dict[str, Tuple[str, str]] = {
    "trending": ("/trending/movie/week", "movie"),
    "now_playing": ("/movie/now_playing", "movie"),
    "popular": ("/movie/popular", "movie"),
    "top_rated": ("/movie/top_rated", "movie"),
    "upcoming": ("/movie/upcoming", "movie"),
    "tv_airing": ("/trending/tv/week", "tv"),
    "tv_popular": ("/tv/popular", "tv"),
    "tv_top_rated": ("/tv/top_rated", "tv"),
}

_tmdb_cache: Dict[str, Tuple[float, Any]] = {}


def sanitize_title(raw: Any) -> str:
    if not isinstance(raw, str):
        return "Untitled"
    cleaned = re.sub(r"[\x00-\x1f\x7f]", " ", raw)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned or "Untitled"


def sanitize_year(raw_date: Any) -> str:
    if not isinstance(raw_date, str):
        return ""
    match = re.search(r"\b(18[8-9]\d|19\d{2}|20[0-3]\d)\b", raw_date)
    return match.group(1) if match else ""


def sanitize_rating(raw: Any) -> float:
    if not isinstance(raw, (int, float)):
        return 0.0
    val = float(raw)
    if val < 0:
        return 0.0
    return min(10.0, round(val, 1))


def load_curated_movies() -> List[dict]:
    if not CURATED_PATH.exists():
        return []
    try:
        raw = json.loads(CURATED_PATH.read_text(encoding="utf-8"))
        return raw if isinstance(raw, list) else []
    except (OSError, json.JSONDecodeError):
        return []


def get_curated_list() -> List[dict]:
    drop_keys = {"budget", "revenue", "status", "cast", "crew", "videos", "reviews", "similar"}
    return [{k: v for k, v in item.items() if k not in drop_keys} for item in load_curated_movies()]


def get_curated_detail(item_id: str) -> Optional[dict]:
    all_items = load_curated_movies()
    found = next((m for m in all_items if m.get("id") == item_id), None)
    if not found:
        return None
    similar = [m for m in get_curated_list() if m.get("id") != item_id][:4]
    return {**found, "similar": similar}


def _map_tmdb_item(raw: dict, media_type: str = "movie", category: Optional[str] = None) -> dict:
    is_tv = media_type == "tv" or raw.get("media_type") == "tv" or (not raw.get("title") and bool(raw.get("name")))
    resolved_type = "tv" if is_tv else "movie"
    raw_date = (
        raw.get("first_air_date") or raw.get("release_date")
        if is_tv
        else raw.get("release_date") or raw.get("first_air_date")
    )
    year = sanitize_year(raw_date)

    genres: List[str] = []
    if isinstance(raw.get("genres"), list):
        genres = [sanitize_title(g.get("name")) for g in raw["genres"] if isinstance(g, dict)]
    elif isinstance(raw.get("genre_ids"), list):
        genres = [GENRE_MAP[gid] for gid in raw["genre_ids"] if gid in GENRE_MAP]

    runtime_val = 0
    if is_tv and isinstance(raw.get("episode_run_time"), list) and raw["episode_run_time"]:
        try:
            runtime_val = int(raw["episode_run_time"][0])
        except (TypeError, ValueError):
            runtime_val = 0
    elif isinstance(raw.get("runtime"), (int, float)):
        runtime_val = int(raw["runtime"])

    tmdb_id = raw.get("id")
    prefix = "tv" if resolved_type == "tv" else "tmdb"
    poster_path = raw.get("poster_path")
    backdrop_path = raw.get("backdrop_path")
    overview = raw.get("overview")
    overview_clean = overview.strip() if isinstance(overview, str) and overview.strip() else "No synopsis available yet."

    return {
        "id": f"{prefix}-{tmdb_id}",
        "tmdbId": tmdb_id,
        "mediaType": resolved_type,
        "title": sanitize_title(raw.get("name") or raw.get("title") if is_tv else raw.get("title") or raw.get("name")),
        "originalTitle": sanitize_title(
            raw.get("original_name") or raw.get("original_title")
            if is_tv
            else raw.get("original_title") or raw.get("original_name")
        ),
        "tagline": raw.get("tagline", "").strip() if isinstance(raw.get("tagline"), str) else "",
        "overview": overview_clean,
        "releaseDate": raw_date if isinstance(raw_date, str) else "",
        "year": year or "TBA",
        "rating": sanitize_rating(raw.get("vote_average")),
        "voteCount": int(raw.get("vote_count") or 0),
        "runtime": max(0, runtime_val),
        "genres": genres[:3],
        "director": "",
        "country": "",
        "language": str(raw.get("original_language") or "en").upper(),
        "posterUrl": f"{settings.tmdb_image_base}/w500{poster_path}" if poster_path else None,
        "backdropUrl": f"{settings.tmdb_image_base}/w1280{backdrop_path}" if backdrop_path else None,
        "accentTone": TONE_PALETTE[abs(int(tmdb_id or 0)) % len(TONE_PALETTE)],
        "aspectRatio": "2.39:1",
        "categories": [category] if category else ["trending"],
        "source": "tmdb",
    }


async def _tmdb_fetch(path: str, params: Optional[Dict[str, str]] = None) -> Optional[dict]:
    if not settings.has_tmdb_credentials:
        return None

    merged_params = dict(params or {})
    headers = {"Accept": "application/json"}
    if settings.tmdb_read_access_token:
        headers["Authorization"] = f"Bearer {settings.tmdb_read_access_token}"
    elif settings.tmdb_api_key:
        merged_params["api_key"] = settings.tmdb_api_key

    cache_key = f"{path}?{urlencode(sorted(merged_params.items()))}"
    now = time.time()
    cached = _tmdb_cache.get(cache_key)
    if cached and (now - cached[0]) < settings.tmdb_cache_ttl_seconds:
        return cached[1]

    url = f"{settings.tmdb_base_url}{path}"
    if merged_params:
        url = f"{url}?{urlencode(merged_params)}"

    try:
        async with httpx.AsyncClient(timeout=settings.tmdb_timeout_seconds) as client:
            response = await client.get(url, headers=headers)
            if response.status_code != 200:
                return None
            data = response.json()
            _tmdb_cache[cache_key] = (now, data)
            return data
    except (httpx.HTTPError, ValueError):
        return None


async def fetch_discover_movies(
    category: str = "trending",
    page: int = 1,
    genre: str = "",
) -> dict:
    safe_category = category if category in ENDPOINT_MAP else "trending"
    safe_page = max(1, min(20, int(page)))
    path, media_type = ENDPOINT_MAP[safe_category]

    data = await _tmdb_fetch(path, {"page": str(safe_page), "language": "en-US"})
    if data and isinstance(data.get("results"), list) and data["results"]:
        mapped = deduplicate_movies(
            [_map_tmdb_item(item, media_type, safe_category) for item in data["results"] if isinstance(item, dict)]
        )
        if genre and genre != "All":
            mapped = [m for m in mapped if movie_matches_genre_label(m, genre)]
        return {
            "results": mapped,
            "page": int(data.get("page") or 1),
            "totalPages": min(int(data.get("total_pages") or 1), 20),
            "totalResults": int(data.get("total_results") or len(mapped)),
            "source": "tmdb",
            "category": safe_category,
        }

    curated = deduplicate_movies(get_curated_list())
    if safe_category in ("tv_airing", "tv_popular", "tv_top_rated"):
        curated = [{**m, "mediaType": "tv"} for m in curated]
    elif safe_category != "trending":
        filtered = [m for m in curated if safe_category in m.get("categories", [])]
        if filtered:
            curated = filtered
    if genre and genre != "All":
        curated = [m for m in curated if movie_matches_genre_label(m, genre)]
    return {
        "results": curated,
        "page": 1,
        "totalPages": 1,
        "totalResults": len(curated),
        "source": "curated",
        "category": safe_category,
    }


async def fetch_home_shelves() -> dict:
    trending, now_playing, popular_movies, tv_this_week, popular_shows, coming_soon = (
        await asyncio.gather(
            fetch_discover_movies("trending", 1),
            fetch_discover_movies("now_playing", 1),
            fetch_discover_movies("popular", 1),
            fetch_discover_movies("tv_airing", 1),
            fetch_discover_movies("tv_popular", 1),
            fetch_discover_movies("upcoming", 1),
        )
    )

    source = (
        "tmdb"
        if any(s["source"] == "tmdb" for s in (trending, now_playing, tv_this_week))
        else "curated"
    )
    spotlight = [
        m for m in trending["results"] if m.get("backdropUrl") or m.get("posterUrl")
    ][:5]
    if not spotlight:
        spotlight = trending["results"][:5]

    return {
        "source": source,
        "spotlight": spotlight,
        "trendingMovies": trending["results"][:16],
        "nowPlaying": now_playing["results"][:16],
        "popularMovies": popular_movies["results"][:16],
        "tvThisWeek": tv_this_week["results"][:16],
        "popularShows": popular_shows["results"][:16],
        "comingSoon": coming_soon["results"][:16],
    }


async def search_movies(query: str, page: int = 1) -> dict:
    cleaned = query.strip()
    safe_page = max(1, min(20, int(page)))
    if not cleaned:
        return await fetch_discover_movies("trending", safe_page)

    movie_data, tv_data = await asyncio.gather(
        _tmdb_fetch(
            "/search/movie",
            {"query": cleaned, "page": str(safe_page), "include_adult": "false", "language": "en-US"},
        ),
        _tmdb_fetch(
            "/search/tv",
            {"query": cleaned, "page": str(safe_page), "include_adult": "false", "language": "en-US"},
        ),
    )

    curated_pool = get_curated_list()
    has_tmdb = (movie_data and isinstance(movie_data.get("results"), list)) or (
        tv_data and isinstance(tv_data.get("results"), list)
    )

    if has_tmdb:
        tmdb_movies = [
            _map_tmdb_item(item, "movie")
            for item in (movie_data or {}).get("results", [])
            if isinstance(item, dict)
        ]
        tmdb_tv = [
            _map_tmdb_item(item, "tv")
            for item in (tv_data or {}).get("results", [])
            if isinstance(item, dict)
        ]
        merged_pool = deduplicate_movies([*tmdb_movies, *tmdb_tv])

        if len(cleaned) == 1 or len(merged_pool) < 6:
            trending_fb = await _tmdb_fetch("/trending/all/week", {"page": "1", "language": "en-US"})
            fb_mapped = [
                _map_tmdb_item(item, "tv" if item.get("media_type") == "tv" else "movie", "trending")
                for item in (trending_fb or {}).get("results", [])
                if isinstance(item, dict) and item.get("media_type") in ("movie", "tv")
            ]
            merged_pool = deduplicate_movies([*merged_pool, *fb_mapped, *curated_pool])

        ranked = rank_and_filter_movies(merged_pool, cleaned)
        total_pages = min(
            max(int((movie_data or {}).get("total_pages") or 1), int((tv_data or {}).get("total_pages") or 1)),
            20,
        )
        return {
            "results": ranked,
            "page": int((movie_data or {}).get("page") or 1),
            "totalPages": total_pages,
            "totalResults": len(ranked),
            "source": "tmdb",
        }

    ranked_curated = rank_and_filter_movies(curated_pool, cleaned)
    return {
        "results": ranked_curated,
        "page": 1,
        "totalPages": 1,
        "totalResults": len(ranked_curated),
        "source": "curated",
    }


async def fetch_movie_detail(item_id: str) -> Optional[dict]:
    curated = get_curated_detail(item_id)
    if curated:
        return curated

    is_tv = item_id.startswith("tv-")
    numeric_id = item_id[5:] if item_id.startswith("tmdb-") else (item_id[3:] if is_tv else item_id)
    if not re.fullmatch(r"\d+", numeric_id):
        return None

    path = f"/tv/{numeric_id}" if is_tv else f"/movie/{numeric_id}"
    raw = await _tmdb_fetch(path, {"append_to_response": "credits,videos,reviews,similar", "language": "en-US"})
    if not raw:
        return None

    media_type = "tv" if is_tv else "movie"
    base = _map_tmdb_item(raw, media_type)
    credits = raw.get("credits") or {}
    crew_raw = credits.get("crew") or []

    if is_tv:
        created_by = raw.get("created_by") or []
        creator_name = (
            created_by[0].get("name")
            if created_by and isinstance(created_by[0], dict)
            else next((c.get("name") for c in crew_raw if c.get("job") == "Executive Producer"), "—")
        )
    else:
        creator_name = next((c.get("name") for c in crew_raw if c.get("job") == "Director"), "—")

    cast = [
        {
            "id": int(c.get("id") or 0),
            "name": sanitize_title(c.get("name")),
            "character": c.get("character") or "Cast",
            "profileUrl": f"{settings.tmdb_image_base}/w342{c['profile_path']}" if c.get("profile_path") else None,
        }
        for c in (credits.get("cast") or [])[:12]
        if isinstance(c, dict)
    ]

    allowed_jobs = {
        "Director",
        "Executive Producer",
        "Director of Photography",
        "Original Music Composer",
        "Editor",
        "Screenplay",
        "Production Design",
    }
    crew = [
        {
            "id": int(c.get("id") or 0),
            "name": sanitize_title(c.get("name")),
            "job": c.get("job", ""),
            "department": c.get("department", ""),
        }
        for c in crew_raw
        if isinstance(c, dict) and c.get("job") in allowed_jobs
    ][:8]

    videos = [
        {
            "id": str(v.get("id", "")),
            "key": str(v.get("key", "")),
            "name": sanitize_title(v.get("name")),
            "site": str(v.get("site", "")),
            "type": str(v.get("type", "")),
        }
        for v in (raw.get("videos") or {}).get("results", [])
        if isinstance(v, dict) and v.get("site") == "YouTube" and v.get("type") in ("Trailer", "Teaser")
    ][:3]

    reviews = [
        {
            "id": str(r.get("id", "")),
            "movieId": base["id"],
            "movieTitle": base["title"],
            "author": sanitize_title(r.get("author") or "Viewer"),
            "rating": float((r.get("author_details") or {}).get("rating") or 8),
            "title": "Audience Review",
            "content": str(r.get("content") or ""),
            "createdAt": str(r.get("created_at") or ""),
            "source": "tmdb",
        }
        for r in (raw.get("reviews") or {}).get("results", [])[:12]
        if isinstance(r, dict)
    ]

    similar = [
        _map_tmdb_item(m, media_type)
        for m in (raw.get("similar") or {}).get("results", [])[:8]
        if isinstance(m, dict)
    ]

    prod_countries = raw.get("production_countries") or []
    origin_country = raw.get("origin_country") or []
    country = (
        prod_countries[0].get("name")
        if prod_countries and isinstance(prod_countries[0], dict)
        else (origin_country[0] if origin_country else "International")
    )

    return {
        **base,
        "director": creator_name or "—",
        "country": country or "International",
        "budget": int(raw.get("budget") or 0),
        "revenue": int(raw.get("revenue") or 0),
        "status": str(raw.get("status") or ("Returning Series" if is_tv else "Released")),
        "cast": cast,
        "crew": crew,
        "videos": videos,
        "reviews": reviews,
        "similar": similar,
    }
