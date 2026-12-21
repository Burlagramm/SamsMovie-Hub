import asyncio
import json
import re
import time
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from typing import Dict, List, Optional, Tuple
from urllib.parse import urljoin, urlparse

import httpx
from bs4 import BeautifulSoup

from .config import settings

DATA_DIR = Path(__file__).resolve().parent / "data"
FALLBACK_NEWS_PATH = DATA_DIR / "news_fallback.json"

# Fixed allowlist of public entertainment/cinema RSS feeds (no user-supplied URLs)
FEED_SOURCES: List[Tuple[str, str]] = [
    ("Variety Film", "https://variety.com/v/film/feed/"),
    ("The Hollywood Reporter", "https://www.hollywoodreporter.com/c/movies/feed/"),
    ("Collider", "https://collider.com/feed/"),
]

# Fixed allowlist of public article hostnames eligible for og:image enrichment
ALLOWED_ARTICLE_HOSTS = {
    "variety.com",
    "www.variety.com",
    "hollywoodreporter.com",
    "www.hollywoodreporter.com",
    "collider.com",
    "www.collider.com",
}

MAX_FEED_BYTES = 2_500_000
MAX_OG_HTML_BYTES = 650_000
MAX_OG_ENRICH_COUNT = 8
OG_TIMEOUT_SECONDS = 4.5
MAX_REDIRECTS = 2
_news_cache: Optional[Tuple[float, List[dict]]] = None


def is_safe_http_url(raw: Optional[str]) -> Optional[str]:
    if not raw or not isinstance(raw, str):
        return None
    cleaned = raw.strip()
    try:
        parsed = urlparse(cleaned)
    except ValueError:
        return None
    if parsed.scheme in ("http", "https") and parsed.netloc:
        return cleaned
    return None


def _html_to_plain_text(raw: str) -> str:
    if not raw:
        return ""
    soup = BeautifulSoup(raw, "html.parser")
    for tag in soup(["script", "style"]):
        tag.decompose()
    text = soup.get_text(" ", strip=True)
    return re.sub(r"\s+", " ", text).strip()


def _parse_pub_date(raw_date: str) -> str:
    if not raw_date:
        return datetime.now(timezone.utc).isoformat()
    try:
        dt = parsedate_to_datetime(raw_date)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    except (TypeError, ValueError, OverflowError):
        pass
    try:
        dt = datetime.fromisoformat(raw_date.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    except ValueError:
        return datetime.now(timezone.utc).isoformat()


def _extract_image_url(item_tag) -> Optional[str]:
    for tag_name in ("media:content", "media:thumbnail", "enclosure"):
        found = item_tag.find(tag_name)
        if found and found.get("url"):
            safe = is_safe_http_url(found.get("url"))
            if safe:
                return safe

    for body_tag in ("content:encoded", "description"):
        found = item_tag.find(body_tag)
        if found and found.get_text():
            inner_soup = BeautifulSoup(found.get_text(), "html.parser")
            img = inner_soup.find("img")
            if img and img.get("src"):
                safe = is_safe_http_url(img.get("src"))
                if safe:
                    return safe
    return None


def parse_rss_with_beautifulsoup(xml_text: str, source_name: str) -> List[dict]:
    soup = BeautifulSoup(xml_text, "xml")
    items = soup.find_all("item")[:8]
    if not items:
        items = soup.find_all("entry")[:8]

    articles: List[dict] = []
    source_slug = re.sub(r"\s+", "-", source_name.lower())

    for item in items:
        title_tag = item.find("title")
        title = _html_to_plain_text(title_tag.get_text() if title_tag else "")

        link_tag = item.find("link")
        raw_link = ""
        if link_tag:
            raw_link = link_tag.get("href") or link_tag.get_text() or ""
        safe_url = is_safe_http_url(raw_link)
        if not title or not safe_url:
            continue

        desc_tag = item.find("description") or item.find("content:encoded") or item.find("summary")
        plain_desc = _html_to_plain_text(desc_tag.get_text() if desc_tag else "")
        summary = f"{plain_desc[:197].rstrip()}..." if len(plain_desc) > 200 else plain_desc

        pub_tag = item.find("pubDate") or item.find("published") or item.find("dc:date")
        published_at = _parse_pub_date(pub_tag.get_text(strip=True) if pub_tag else "")
        image_url = _extract_image_url(item)

        articles.append(
            {
                "id": f"{source_slug}-{safe_url}",
                "title": title,
                "summary": summary or "Read the full story at the original publisher.",
                "url": safe_url,
                "source": source_name,
                "publishedAt": published_at,
                "imageUrl": image_url,
            }
        )

    return articles


def load_fallback_news() -> List[dict]:
    if not FALLBACK_NEWS_PATH.exists():
        return []
    try:
        raw = json.loads(FALLBACK_NEWS_PATH.read_text(encoding="utf-8"))
        return raw if isinstance(raw, list) else []
    except (OSError, json.JSONDecodeError):
        return []


async def _fetch_feed(source_name: str, feed_url: str) -> List[dict]:
    try:
        async with httpx.AsyncClient(
            timeout=settings.news_timeout_seconds,
            follow_redirects=True,
            headers={
                "Accept": "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
                "User-Agent": "SamsMovieHub-Reader/1.0",
            },
        ) as client:
            res = await client.get(feed_url)
            if res.status_code != 200 or len(res.content) > MAX_FEED_BYTES:
                return []
            return parse_rss_with_beautifulsoup(res.text, source_name)
    except httpx.HTTPError:
        return []


def is_allowed_article_url(raw: Optional[str]) -> Optional[str]:
    safe = is_safe_http_url(raw)
    if not safe:
        return None
    try:
        parsed = urlparse(safe)
    except ValueError:
        return None
    if parsed.username or parsed.password:
        return None
    host = (parsed.hostname or "").lower()
    if host not in ALLOWED_ARTICLE_HOSTS:
        return None
    return safe


def extract_og_image_from_html(html: str) -> Optional[str]:
    if not html:
        return None
    soup = BeautifulSoup(html, "html.parser")
    for attr_name, key in (
        ("property", "og:image:secure_url"),
        ("property", "og:image"),
        ("name", "twitter:image:src"),
        ("name", "twitter:image"),
    ):
        tag = soup.find("meta", attrs={attr_name: re.compile(f"^{re.escape(key)}$", re.I)})
        if tag and tag.get("content"):
            safe = is_safe_http_url(tag.get("content"))
            if safe:
                return safe
    return None


async def _fetch_og_image(article_url: str) -> Optional[str]:
    current_url = is_allowed_article_url(article_url)
    if not current_url:
        return None
    try:
        async with httpx.AsyncClient(
            timeout=OG_TIMEOUT_SECONDS,
            follow_redirects=False,
            headers={
                "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
                "User-Agent": "SamsMovieHub-Reader/1.0",
            },
        ) as client:
            for _ in range(MAX_REDIRECTS + 1):
                async with client.stream("GET", current_url) as res:
                    if 300 <= res.status_code < 400:
                        location = res.headers.get("location")
                        if not location:
                            return None
                        next_url = is_allowed_article_url(urljoin(current_url, location))
                        if not next_url:
                            return None
                        current_url = next_url
                        continue

                    if res.status_code != 200:
                        return None
                    content_type = (res.headers.get("content-type") or "").lower()
                    if content_type and "text/html" not in content_type:
                        return None

                    buf = bytearray()
                    async for chunk in res.aiter_bytes():
                        buf.extend(chunk)
                        if len(buf) >= MAX_OG_HTML_BYTES or b"</head>" in bytes(buf).lower():
                            break
                    html = bytes(buf[:MAX_OG_HTML_BYTES]).decode("utf-8", errors="ignore")
                    return extract_og_image_from_html(html)
            return None
    except (httpx.HTTPError, ValueError):
        return None


async def _enrich_missing_images(items: List[dict]) -> List[dict]:
    missing_indices = [
        idx
        for idx, item in enumerate(items)
        if not item.get("imageUrl") and is_allowed_article_url(item.get("url"))
    ][:MAX_OG_ENRICH_COUNT]
    if not missing_indices:
        return items

    enriched = list(items)
    results = await asyncio.gather(
        *[_fetch_og_image(items[idx]["url"]) for idx in missing_indices],
        return_exceptions=True,
    )
    for idx, res in zip(missing_indices, results):
        if isinstance(res, str) and res:
            enriched[idx] = {**enriched[idx], "imageUrl": res}
    return enriched


async def fetch_news(refresh: bool = False) -> dict:
    global _news_cache
    now = time.time()

    if not refresh and _news_cache and (now - _news_cache[0]) < settings.news_cache_ttl_seconds:
        return {
            "items": _news_cache[1],
            "source": "cache",
            "fetchedAt": datetime.fromtimestamp(_news_cache[0], tz=timezone.utc).isoformat(),
        }

    batches = await asyncio.gather(
        *[_fetch_feed(name, url) for name, url in FEED_SOURCES],
        return_exceptions=True,
    )

    combined: List[dict] = []
    seen_urls = set()
    for batch in batches:
        if not isinstance(batch, list):
            continue
        for item in batch:
            url = item.get("url")
            if not url or url in seen_urls:
                continue
            seen_urls.add(url)
            combined.append(item)

    combined.sort(key=lambda x: x.get("publishedAt", ""), reverse=True)

    if len(combined) >= 3:
        sliced = await _enrich_missing_images(combined[:18])
        _news_cache = (now, sliced)
        return {
            "items": sliced,
            "source": "live",
            "fetchedAt": datetime.fromtimestamp(now, tz=timezone.utc).isoformat(),
        }

    if _news_cache and _news_cache[1]:
        return {
            "items": _news_cache[1],
            "source": "cache",
            "fetchedAt": datetime.fromtimestamp(_news_cache[0], tz=timezone.utc).isoformat(),
        }

    return {
        "items": load_fallback_news(),
        "source": "fallback",
        "fetchedAt": datetime.fromtimestamp(now, tz=timezone.utc).isoformat(),
    }
