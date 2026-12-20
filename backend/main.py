import asyncio
from typing import List, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .news_scraper import fetch_news
from .recommendations import recommend_movies
from .schemas import (
    CatalogResponse,
    HomeShelvesData,
    MovieCategory,
    MovieDetail,
    NewsApiResponse,
    RecommendationRequest,
    RecommendationResponse,
)
from .tmdb_service import (
    fetch_discover_movies,
    fetch_home_shelves,
    fetch_movie_detail,
    search_movies,
)

app = FastAPI(
    title="SamsMovie Hub API",
    version="1.0.0",
    description="Python + FastAPI backend for TMDB discovery/search, content recommendations, and news scraping.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)


@app.get("/api/health")
async def health_check():
    return {
        "status": "ok",
        "tmdbConfigured": settings.has_tmdb_credentials,
    }


@app.get("/api/tmdb/discover", response_model=CatalogResponse)
async def api_discover(
    category: MovieCategory = Query(default="trending"),
    page: int = Query(default=1, ge=1, le=20),
    genre: str = Query(default=""),
):
    return await fetch_discover_movies(category=category, page=page, genre=genre)


@app.get("/api/tmdb/shelves", response_model=HomeShelvesData)
async def api_shelves():
    return await fetch_home_shelves()


@app.get("/api/tmdb/search", response_model=CatalogResponse)
async def api_search(
    q: str = Query(default=""),
    page: int = Query(default=1, ge=1, le=20),
):
    return await search_movies(query=q, page=page)


@app.get("/api/tmdb/movie/{item_id}", response_model=MovieDetail)
async def api_movie_detail(item_id: str):
    detail = await fetch_movie_detail(item_id)
    if not detail:
        raise HTTPException(status_code=404, detail="Title not found")
    return detail


@app.get("/api/recommendations", response_model=RecommendationResponse)
async def api_recommendations_get(
    genres: Optional[str] = Query(default="", description="Comma-separated genre names"),
    watched: Optional[str] = Query(default="", description="Comma-separated movie/show IDs to exclude"),
    mediaType: str = Query(default="all", pattern="^(all|movie|tv)$"),
    limit: int = Query(default=12, ge=1, le=30),
):
    genre_list = [g.strip() for g in (genres or "").split(",") if g.strip()]
    watched_list = [w.strip() for w in (watched or "").split(",") if w.strip()]
    trending_movies, top_rated, tv_popular = await asyncio.gather(
        fetch_discover_movies("trending", 1),
        fetch_discover_movies("top_rated", 1),
        fetch_discover_movies("tv_popular", 1),
    )
    pool = [*trending_movies["results"], *top_rated["results"], *tv_popular["results"]]
    source = (
        "tmdb"
        if any(s["source"] == "tmdb" for s in (trending_movies, top_rated, tv_popular))
        else "curated"
    )
    recs = recommend_movies(pool, genre_list, watched_list, mediaType, limit)
    return {
        "results": recs,
        "source": source,
        "basedOnGenres": genre_list,
    }


@app.post("/api/recommendations", response_model=RecommendationResponse)
async def api_recommendations_post(payload: RecommendationRequest):
    trending_movies, top_rated, tv_popular = await asyncio.gather(
        fetch_discover_movies("trending", 1),
        fetch_discover_movies("top_rated", 1),
        fetch_discover_movies("tv_popular", 1),
    )
    pool = [*trending_movies["results"], *top_rated["results"], *tv_popular["results"]]
    source = (
        "tmdb"
        if any(s["source"] == "tmdb" for s in (trending_movies, top_rated, tv_popular))
        else "curated"
    )
    media_type = payload.preferredMediaType or "all"
    recs = recommend_movies(
        pool,
        payload.favoriteGenres,
        payload.watchedIds,
        media_type,
        payload.limit,
    )
    return {
        "results": recs,
        "source": source,
        "basedOnGenres": payload.favoriteGenres,
    }


@app.get("/api/news", response_model=NewsApiResponse)
async def api_news(refresh: int = Query(default=0, ge=0, le=1)):
    return await fetch_news(refresh=bool(refresh))
