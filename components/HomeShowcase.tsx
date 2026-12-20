"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Star } from "lucide-react";
import type { Movie, MovieReview } from "@/lib/types";
import { FilmCard } from "./FilmCard";
import { HeroCarousel } from "./HeroCarousel";
import { getUserReviews, setLastOrigin } from "@/lib/storage";

interface HomeShowcaseProps {
  movies: Movie[];
  source: "tmdb" | "curated";
  featuredReviews: MovieReview[];
}

export function HomeShowcase({ movies, source, featuredReviews }: HomeShowcaseProps) {
  const [recentReviews, setRecentReviews] = useState<MovieReview[]>(featuredReviews);

  const featuredKey = featuredReviews.map((r) => r.id).join("|");

  useEffect(() => {
    const sync = () => {
      const local = getUserReviews();
      const combined = [...local, ...featuredReviews].slice(0, 3);
      setRecentReviews((prev) => {
        if (
          prev.length === combined.length &&
          prev.every((item, i) => item.id === combined[i].id)
        ) {
          return prev;
        }
        return combined;
      });
    };
    sync();
    window.addEventListener("samsmovie:storage", sync);
    return () => window.removeEventListener("samsmovie:storage", sync);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [featuredKey]);

  const bentoWide = movies[1];
  const bentoTallA = movies[2];
  const bentoWideB = movies[3];
  const bentoTallB = movies[4];
  const spotlightMovie = movies[5];
  const secondaryMovies = movies.slice(6, 8);

  return (
    <div className="mx-auto max-w-[1320px] px-6 md:px-10">
      {/* 5-Movie Auto-Advancing Hero Carousel */}
      <HeroCarousel movies={movies} source={source} />

      {/* Full-width Editorial Stats Strip */}
      <section className="grid grid-cols-2 gap-6 border-y border-[var(--hairline)] py-7 md:grid-cols-4">
        <div>
          <p className="font-mono text-2xl font-medium tabular-nums text-[var(--ink)]">
            {movies.length}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">Titles in showcase</p>
        </div>
        <div>
          <p className="font-mono text-2xl font-medium tabular-nums text-[var(--ink)]">
            {(
              movies.reduce((acc, m) => acc + m.rating, 0) / Math.max(movies.length, 1)
            ).toFixed(1)}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">Average audience score</p>
        </div>
        <div>
          <p className="font-mono text-2xl font-medium tabular-nums text-[var(--ink)]">
            {source === "tmdb" ? "Live" : "Curated"}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">Catalog data mode</p>
        </div>
        <div>
          <p className="font-mono text-2xl font-medium tabular-nums text-[var(--ink)]">
            {recentReviews.length}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">Recent film notes</p>
        </div>
      </section>

      {/* Subtle Marquee Section Divider */}
      <div
        className="overflow-hidden border-b border-[var(--hairline)] py-4 text-xs font-medium uppercase tracking-[0.14em] text-[var(--ink-muted)]"
        aria-hidden="true"
      >
        <div className="animate-cinema-marquee">
          {Array.from({ length: 8 }).map((_, i) => (
            <span key={i} className="mx-8 whitespace-nowrap font-mono">
              Selected Features · Director Monographs · 35mm &amp; 70mm Archives · Reader Notes
            </span>
          ))}
        </div>
      </div>

      {/* Curated Bento Showcase */}
      <section className="py-20">
        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-[var(--ink-muted)]">01. Selected Works</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[var(--ink)] md:text-4xl">
              Now in the screening room
            </h2>
          </div>
          <Link
            href="/archive"
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-[var(--ink)] transition-colors hover:text-[var(--accent)]"
          >
            <span>Explore full archive</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-12">
          {bentoWide && (
            <div className="md:col-span-8">
              <FilmCard movie={bentoWide} variant="wide" index={0} from="discover" />
            </div>
          )}
          {bentoTallA && (
            <div className="md:col-span-4">
              <FilmCard movie={bentoTallA} variant="portrait" index={1} from="discover" />
            </div>
          )}
          {bentoTallB && (
            <div className="md:col-span-4">
              <FilmCard movie={bentoTallB} variant="portrait" index={2} from="discover" />
            </div>
          )}
          {bentoWideB && (
            <div className="md:col-span-8">
              <FilmCard movie={bentoWideB} variant="wide" index={3} from="discover" />
            </div>
          )}
        </div>
      </section>

      {/* Editorial Feature Spotlight */}
      {spotlightMovie && (
        <section className="border-t border-[var(--hairline)] py-20">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <FilmCard movie={spotlightMovie} variant="standard" index={0} from="discover" />
            </div>
            <div className="space-y-6 lg:col-span-6 lg:pl-6">
              <p className="text-xs font-medium text-[var(--accent)]">
                02. Editor&apos;s Monograph
              </p>
              <blockquote className="font-serif text-3xl italic leading-snug text-[var(--ink)] md:text-4xl [text-wrap:balance]">
                &ldquo;{spotlightMovie.tagline || spotlightMovie.overview.slice(0, 110)}&rdquo;
              </blockquote>
              <p className="max-w-xl text-[15px] leading-relaxed text-[var(--ink-muted)]">
                {spotlightMovie.overview}
              </p>
              <div className="pt-2">
                <Link
                  href={`/movie/${spotlightMovie.id}?from=discover`}
                  onClick={() => setLastOrigin("discover")}
                  className="inline-flex h-11 items-center gap-2 rounded-md border border-[var(--hairline)] bg-[var(--surface)]/92 px-5 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <span>Read monograph &amp; reviews</span>
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Recent Reader Reviews Preview */}
      <section className="border-t border-[var(--hairline)] py-20">
        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-[var(--ink-muted)]">03. Audience Notes</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[var(--ink)] md:text-4xl">
              Latest reflections
            </h2>
          </div>
          <Link
            href="/journal"
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-[var(--ink)] transition-colors hover:text-[var(--accent)]"
          >
            <span>Open review journal</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {recentReviews.map((rev, idx) => (
            <motion.article
              key={rev.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.42, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col justify-between rounded-xl border border-[var(--hairline)] bg-[var(--surface)]/85 p-6"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 text-xs text-[var(--ink-muted)]">
                  <Link
                    href={`/movie/${rev.movieId}?from=discover`}
                    onClick={() => setLastOrigin("discover")}
                    className="truncate font-medium text-[var(--ink)] transition-colors hover:text-[var(--accent)]"
                  >
                    {rev.movieTitle || "Featured Film"}
                  </Link>
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono tabular-nums text-[var(--ink)]">
                    <Star className="h-3 w-3 fill-[var(--accent)] text-[var(--accent)]" />
                    {rev.rating}/10
                  </span>
                </div>
                <h3 className="font-serif text-xl font-medium leading-snug text-[var(--ink)]">
                  {rev.title}
                </h3>
                <p className="line-clamp-4 text-sm leading-relaxed text-[var(--ink-muted)]">
                  {rev.content}
                </p>
              </div>
              <p className="mt-5 text-xs text-[var(--ink-muted)]">
                {rev.author} ·{" "}
                <span className="font-mono tabular-nums">
                  {new Date(rev.createdAt).toLocaleDateString("en-US", {
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </p>
            </motion.article>
          ))}
        </div>
      </section>

      {/* Secondary Upcoming Releases Row */}
      {secondaryMovies.length > 0 && (
        <section className="border-t border-[var(--hairline)] pt-16">
          <div className="mb-8 flex items-end justify-between">
            <div>
              <p className="text-xs font-medium text-[var(--ink-muted)]">04. On the Horizon</p>
              <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-[var(--ink)]">
                Upcoming premieres
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            {secondaryMovies.map((m, i) => (
              <FilmCard key={m.id} movie={m} variant="standard" index={i} from="discover" />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
