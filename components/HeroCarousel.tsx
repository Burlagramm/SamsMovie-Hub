"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Star,
} from "lucide-react";
import type { Movie } from "@/lib/types";
import { isInWatchlist, setLastOrigin, toggleWatchlist } from "@/lib/storage";

interface HeroCarouselProps {
  movies: Movie[];
  source: "tmdb" | "curated";
}

const AUTO_ADVANCE_MS = 5000;

export function HeroCarousel({ movies, source }: HeroCarouselProps) {
  const slides = useMemo(() => movies.slice(0, 5), [movies]);
  const slideIdsKey = useMemo(() => slides.map((s) => s.id).join("|"), [slides]);
  const slidesRef = useRef(slides);
  slidesRef.current = slides;

  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [isHovered, setIsHovered] = useState(false);
  const [timerSeed, setTimerSeed] = useState(0);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
  const touchStartX = useRef<number | null>(null);

  const count = slides.length;
  const activeMovie = slides[activeIndex];

  const syncWatchlist = useCallback(() => {
    const next = new Set<string>();
    for (const m of slidesRef.current) {
      if (isInWatchlist(m.id)) next.add(m.id);
    }
    setSavedIds((prev) => {
      if (prev.size === next.size && [...next].every((id) => prev.has(id))) {
        return prev;
      }
      return next;
    });
  }, []);

  useEffect(() => {
    syncWatchlist();
    window.addEventListener("samsmovie:storage", syncWatchlist);
    window.addEventListener("samsmovie:auth", syncWatchlist);
    return () => {
      window.removeEventListener("samsmovie:storage", syncWatchlist);
      window.removeEventListener("samsmovie:auth", syncWatchlist);
    };
  }, [slideIdsKey, syncWatchlist]);

  const goTo = useCallback(
    (nextIndex: number, dir?: number) => {
      if (count === 0) return;
      const wrapped = ((nextIndex % count) + count) % count;
      setDirection(dir ?? (wrapped > activeIndex ? 1 : -1));
      setActiveIndex(wrapped);
      setTimerSeed((s) => s + 1);
    },
    [count, activeIndex]
  );

  const handleNext = useCallback(() => goTo(activeIndex + 1, 1), [activeIndex, goTo]);
  const handlePrev = useCallback(() => goTo(activeIndex - 1, -1), [activeIndex, goTo]);

  useEffect(() => {
    if (count <= 1 || isHovered) return;
    const id = window.setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % count);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(id);
  }, [count, isHovered, timerSeed]);

  if (!activeMovie) return null;

  const isSaved = savedIds.has(activeMovie.id);
  const imgSrc = activeMovie.backdropUrl || activeMovie.posterUrl;
  const imgFailed = failedImages.has(activeMovie.id);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 48) {
      if (delta < 0) handleNext();
      else handlePrev();
    }
  };

  const handleToggleSave = () => {
    toggleWatchlist(activeMovie);
    syncWatchlist();
  };

  return (
    <section
      className="relative pt-8 pb-10 lg:pt-10"
      aria-roledescription="carousel"
      aria-label="Featured films"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setTimerSeed((s) => s + 1);
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div
        className="relative min-h-[440px] w-full overflow-hidden rounded-2xl border border-[var(--hairline)] md:min-h-[520px] lg:min-h-[560px]"
        style={{ backgroundColor: activeMovie.accentTone || "#09090d" }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeMovie.id}
            initial={{ opacity: 0.25, x: direction > 0 ? 28 : -28, scale: 1.02 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0.2, x: direction > 0 ? -24 : 24 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0"
          >
            {imgSrc && !imgFailed ? (
              <img
                src={imgSrc}
                alt={activeMovie.title}
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedImages((prev) => {
                    if (prev.has(activeMovie.id)) return prev;
                    const next = new Set(prev);
                    next.add(activeMovie.id);
                    return next;
                  })
                }
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className="h-full w-full"
                style={{
                  background: `linear-gradient(135deg, ${activeMovie.accentTone} 0%, #09090d 100%)`,
                }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/48 to-black/18" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/78 via-black/32 to-transparent" />
          </motion.div>
        </AnimatePresence>

        {/* Slide content overlay */}
        <div className="relative z-10 flex min-h-[440px] flex-col justify-between p-6 md:min-h-[520px] md:p-10 lg:min-h-[560px] lg:p-12 text-[#f4f3ee]">
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs font-medium text-white/80">
              Featured Premiere · {source === "tmdb" ? "Live TMDB" : "Studio Showcase"}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous featured movie"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white transition-colors hover:bg-black/70 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next featured movie"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white transition-colors hover:bg-black/70 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <AnimatePresence mode="wait">
              <motion.div
                key={`copy-${activeMovie.id}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                className="max-w-2xl space-y-4"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-white/80 font-mono tabular-nums">
                  <span>{activeMovie.year}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-white">
                    <Star className="h-3.5 w-3.5 fill-[var(--accent)] text-[var(--accent)]" />
                    {activeMovie.rating.toFixed(1)}
                  </span>
                  {activeMovie.runtime > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{activeMovie.runtime} min</span>
                    </>
                  )}
                  {activeMovie.genres.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-sans">{activeMovie.genres.slice(0, 2).join(" / ")}</span>
                    </>
                  )}
                </div>

                <h1 className="font-display text-[clamp(2.2rem,5vw,4.25rem)] font-semibold leading-[0.98] tracking-[-0.03em] text-white [text-wrap:balance]">
                  {activeMovie.title}
                </h1>

                <p className="max-w-xl text-sm leading-relaxed text-white/82 md:text-[15px] line-clamp-3">
                  {activeMovie.overview}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    href={`/movie/${activeMovie.id}?from=discover`}
                    onClick={() => setLastOrigin("discover")}
                    className="inline-flex h-11 items-center gap-2 rounded-md bg-white px-5 text-sm font-medium text-[#0c0c0f] transition-colors hover:bg-white/90 whitespace-nowrap"
                  >
                    <span>View Details</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={handleToggleSave}
                    aria-label={
                      isSaved
                        ? `Remove ${activeMovie.title} from watchlist`
                        : `Add ${activeMovie.title} to watchlist`
                    }
                    className={`inline-flex h-11 items-center gap-2 rounded-md border px-5 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      isSaved
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                        : "border-white/30 bg-black/40 text-white hover:bg-black/65"
                    }`}
                  >
                    {isSaved ? (
                      <>
                        <BookmarkCheck className="h-4 w-4" />
                        <span>In Watchlist</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-4 w-4" />
                        <span>Add to Watchlist</span>
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Pagination dots */}
            <div
              className="flex items-center gap-2 self-start lg:self-end"
              role="tablist"
              aria-label="Choose featured film"
            >
              {slides.map((slide, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                    onClick={() => goTo(idx)}
                    className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                      active ? "w-8 bg-white" : "w-2 bg-white/40 hover:bg-white/70"
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
