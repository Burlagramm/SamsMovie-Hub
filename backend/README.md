# SamsMovie Hub — Python / FastAPI Backend

This directory contains the FastAPI backend for TMDB discovery/search, home shelves, movie/TV detail fetching, content-based recommendations, and entertainment news scraping with **BeautifulSoup**.

## Local Setup

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
```

Set your environment variables (same values as the root `.env.example`):

```bash
export TMDB_READ_ACCESS_TOKEN="your_token_here"
# or TMDB_API_KEY="your_api_key_here"
export CORS_ORIGINS="http://localhost:3000"
```

Run the FastAPI server from the repository root:

```bash
uvicorn backend.main:app --reload --port 8000
```

Then connect the Next.js frontend to it by setting:

```bash
FASTAPI_BASE_URL=http://127.0.0.1:8000
```

When `FASTAPI_BASE_URL` is configured, Next.js API routes (`/api/tmdb/*`, `/api/news`, `/api/recommendations`) automatically proxy requests to FastAPI. When unset (or unreachable in single-runtime preview environments), Next.js uses its built-in route handlers seamlessly.

## Endpoints

- `GET /api/health`
- `GET /api/tmdb/discover?category=trending&page=1&genre=`
- `GET /api/tmdb/shelves`
- `GET /api/tmdb/search?q=dune&page=1`
- `GET /api/tmdb/movie/{item_id}` (supports `tmdb-*`, `tv-*`, and curated IDs)
- `GET /api/recommendations?genres=Sci-Fi,Drama&watched=&mediaType=all&limit=12`
- `POST /api/recommendations`
- `GET /api/news?refresh=0` (BeautifulSoup RSS/HTML parser + 10-min TTL cache + fallback)
