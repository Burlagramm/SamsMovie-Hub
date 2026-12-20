import { NextResponse } from "next/server";
import { proxyToFastApi } from "@/lib/fastapiProxy";
import { FALLBACK_NEWS_ITEMS, type NewsApiResponse, type NewsArticle } from "@/lib/news";

export const dynamic = "force-dynamic";

interface FeedSource {
  name: string;
  url: string;
}

// Fixed allowlist of public entertainment/cinema RSS feeds (no user-supplied URLs)
const FEED_SOURCES: FeedSource[] = [
  { name: "Variety Film", url: "https://variety.com/v/film/feed/" },
  { name: "The Hollywood Reporter", url: "https://www.hollywoodreporter.com/c/movies/feed/" },
  { name: "Collider", url: "https://collider.com/feed/" },
];

const CACHE_TTL_MS = 10 * 60 * 1000;
const FETCH_TIMEOUT_MS = 4500;

let cachedPayload: { data: NewsArticle[]; fetchedAt: number } | null = null;

function isSafeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function decodeEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code > 0 && code < 1114112
        ? String.fromCodePoint(code)
        : " ";
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 1114112
        ? String.fromCodePoint(code)
        : " ";
    });
}

function stripTagsToPlainText(raw: string): string {
  const unwrapped = decodeEntities(raw);
  return decodeEntities(
    unwrapped
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(block: string, tagName: string): string {
  const re = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const match = block.match(re);
  return match ? match[1] : "";
}

function extractImageUrl(block: string): string | null {
  const mediaMatch = block.match(/<(?:media:content|media:thumbnail|enclosure)[^>]+url=["']([^"']+)["']/i);
  if (mediaMatch) {
    const safe = isSafeHttpUrl(decodeEntities(mediaMatch[1]));
    if (safe) return safe;
  }
  const desc = decodeEntities(extractTag(block, "content:encoded") || extractTag(block, "description"));
  const imgMatch = desc.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch) {
    return isSafeHttpUrl(decodeEntities(imgMatch[1]));
  }
  return null;
}

function parseRssXml(xml: string, sourceName: string): NewsArticle[] {
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  const results: NewsArticle[] = [];

  for (const rawItem of itemMatches.slice(0, 8)) {
    const title = stripTagsToPlainText(extractTag(rawItem, "title"));
    const rawLink = stripTagsToPlainText(extractTag(rawItem, "link"));
    const safeUrl = isSafeHttpUrl(rawLink);
    if (!title || !safeUrl) continue;

    const rawDesc =
      extractTag(rawItem, "description") ||
      extractTag(rawItem, "content:encoded") ||
      extractTag(rawItem, "summary");
    const plainDesc = stripTagsToPlainText(rawDesc);
    const summary =
      plainDesc.length > 200 ? `${plainDesc.slice(0, 197).trimEnd()}...` : plainDesc;

    const pubRaw = stripTagsToPlainText(
      extractTag(rawItem, "pubDate") || extractTag(rawItem, "published") || extractTag(rawItem, "dc:date")
    );
    const parsedDate = pubRaw ? new Date(pubRaw) : null;
    const publishedAt =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toISOString()
        : new Date().toISOString();

    const imageUrl = extractImageUrl(rawItem);

    results.push({
      id: `${sourceName.toLowerCase().replace(/\s+/g, "-")}-${safeUrl}`,
      title,
      summary: summary || "Read the full story at the original publisher.",
      url: safeUrl,
      source: sourceName,
      publishedAt,
      imageUrl,
    });
  }

  return results;
}

async function fetchSingleFeed(feed: FeedSource): Promise<NewsArticle[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(feed.url, {
      signal: controller.signal,
      headers: {
        Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
        "User-Agent": "SamsMovieHub-Reader/1.0",
      },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const xml = await res.text();
    if (!xml || xml.length > 2_500_000) return [];
    return parseRssXml(xml, feed.name);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const bypassCache = searchParams.get("refresh") === "1";

  const proxied = await proxyToFastApi(`/api/news?refresh=${bypassCache ? 1 : 0}`);
  if (proxied) return proxied;

  const now = Date.now();
  if (!bypassCache && cachedPayload && now - cachedPayload.fetchedAt < CACHE_TTL_MS) {
    const body: NewsApiResponse = {
      items: cachedPayload.data,
      source: "cache",
      fetchedAt: new Date(cachedPayload.fetchedAt).toISOString(),
      note: "Showing cached headlines refreshed within the last 10 minutes.",
    };
    return NextResponse.json(body);
  }

  const settled = await Promise.allSettled(FEED_SOURCES.map((f) => fetchSingleFeed(f)));
  const combined: NewsArticle[] = [];
  const seenUrls = new Set<string>();

  for (const res of settled) {
    if (res.status !== "fulfilled") continue;
    for (const item of res.value) {
      if (seenUrls.has(item.url)) continue;
      seenUrls.add(item.url);
      combined.push(item);
    }
  }

  combined.sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  if (combined.length >= 3) {
    const sliced = combined.slice(0, 18);
    cachedPayload = { data: sliced, fetchedAt: now };
    const body: NewsApiResponse = {
      items: sliced,
      source: "live",
      fetchedAt: new Date(now).toISOString(),
    };
    return NextResponse.json(body);
  }

  if (cachedPayload && cachedPayload.data.length > 0) {
    const body: NewsApiResponse = {
      items: cachedPayload.data,
      source: "cache",
      fetchedAt: new Date(cachedPayload.fetchedAt).toISOString(),
      note: "Live RSS feeds were slow to respond; showing previously cached headlines.",
    };
    return NextResponse.json(body);
  }

  const body: NewsApiResponse = {
    items: FALLBACK_NEWS_ITEMS,
    source: "fallback",
    fetchedAt: new Date(now).toISOString(),
    note: "Live RSS feeds are currently unreachable; showing curated sample film headlines.",
  };
  return NextResponse.json(body);
}
