"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, Loader2, Newspaper, RefreshCw, Search } from "lucide-react";
import { formatNewsTime, type NewsApiResponse, type NewsArticle } from "@/lib/news";

export function NewsFeedClient() {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [selectedSource, setSelectedSource] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());

  const loadNews = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    else setLoading(true);
    setLoadFailed(false);
    try {
      const res = await fetch(`/api/news${forceRefresh ? "?refresh=1" : ""}`);
      if (!res.ok) {
        setLoadFailed(true);
        return;
      }
      const data: NewsApiResponse = await res.json();
      if (process.env.NODE_ENV === "development") {
        console.debug("[news]", {
          source: data.source,
          count: data.items.length,
          fetchedAt: data.fetchedAt,
        });
      }
      setArticles(data.items);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadNews(false);
  }, [loadNews]);

  const sources = useMemo(() => {
    const names = Array.from(new Set(articles.map((a) => a.source))).sort();
    return ["All", ...names];
  }, [articles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((item) => {
      if (selectedSource !== "All" && item.source !== selectedSource) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q)
      );
    });
  }, [articles, selectedSource, search]);

  return (
    <div className="mx-auto max-w-[1320px] px-5 py-12 md:px-10 md:py-16">
      <div className="flex flex-col gap-6 border-b border-[var(--hairline)] pb-10 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-xl space-y-2">
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            Film &amp; Television
          </p>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-[var(--ink)] md:text-5xl">
            News
          </h1>
          <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
            Latest stories and dispatches from across cinema and streaming. Every card opens the
            original article in a new tab.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter headlines..."
              aria-label="Filter news headlines"
              className="h-10 w-full rounded-md border border-[var(--hairline)] bg-[var(--surface)] pl-9 pr-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink-muted)] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadNews(true)}
            disabled={refreshing}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink-muted)] disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Source filter tabs */}
      {sources.length > 2 && (
        <div className="mt-6 inline-flex flex-wrap items-center gap-1 rounded-lg border border-[var(--hairline)] bg-[var(--surface)]/90 p-1">
          {sources.map((src) => {
            const active = selectedSource === src;
            return (
              <button
                key={src}
                type="button"
                onClick={() => setSelectedSource(src)}
                className={`cursor-pointer whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[var(--ink)] text-[var(--canvas)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {src}
              </button>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[300px] items-center justify-center gap-2 text-sm text-[var(--ink-muted)]">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Loading news...</span>
        </div>
      ) : loadFailed || articles.length === 0 ? (
        <div className="mt-10 flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-xl border border-[var(--hairline)] bg-[var(--surface)]/80 p-10 text-center">
          <Newspaper className="h-6 w-6 text-[var(--ink-muted)]" />
          <p className="font-display text-lg font-medium text-[var(--ink)]">
            No news available right now.
          </p>
          <button
            type="button"
            onClick={() => void loadNews(true)}
            className="cursor-pointer rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--ink)] hover:border-[var(--ink-muted)]"
          >
            Try again
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-10 flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-xl border border-[var(--hairline)] bg-[var(--surface)]/80 p-10 text-center">
          <Newspaper className="h-6 w-6 text-[var(--ink-muted)]" />
          <p className="font-display text-lg font-medium text-[var(--ink)]">
            No matching articles
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setSelectedSource("All");
            }}
            className="cursor-pointer rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--ink)] hover:border-[var(--ink-muted)]"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item, idx) => {
            const hasImage = Boolean(item.imageUrl) && !failedImages.has(item.id);
            return (
              <motion.a
                key={item.id}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: Math.min(idx * 0.03, 0.24) }}
                className="group flex flex-col overflow-hidden rounded-xl border border-[var(--hairline)] bg-[var(--surface)] transition-colors hover:border-[var(--ink-muted)]"
              >
                {hasImage ? (
                  <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[var(--hairline)] bg-[var(--surface-subtle)]">
                    <img
                      src={item.imageUrl || ""}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      onError={() =>
                        setFailedImages((prev) => {
                          if (prev.has(item.id)) return prev;
                          const next = new Set(prev);
                          next.add(item.id);
                          return next;
                        })
                      }
                      className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                    />
                  </div>
                ) : (
                  <div className="flex aspect-[16/9] w-full flex-col justify-between border-b border-[var(--hairline)] bg-[var(--surface-subtle)] p-5">
                    <div className="flex justify-end">
                      <Newspaper className="h-5 w-5 text-[var(--ink-muted)]/70" />
                    </div>
                    <span className="font-mono text-xs uppercase tracking-wide text-[var(--ink-muted)]">
                      {item.source}
                    </span>
                  </div>
                )}

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                    <span className="font-medium text-[var(--ink)]">{item.source}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatNewsTime(item.publishedAt)}
                    </span>
                  </div>

                  <h2 className="mt-2.5 font-display text-lg font-semibold leading-snug tracking-tight text-[var(--ink)] transition-colors group-hover:text-[var(--accent)]">
                    {item.title}
                  </h2>

                  <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-[var(--ink-muted)]">
                    {item.summary}
                  </p>

                  <div className="mt-5 flex items-center gap-1.5 text-xs font-medium text-[var(--ink)]">
                    <span>Read full article</span>
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </div>
                </div>
              </motion.a>
            );
          })}
        </div>
      )}
    </div>
  );
}
