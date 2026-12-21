"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Info,
  Play,
  Star,
} from "lucide-react";
import type { Movie } from "@/lib/types";
import { getWatchlist, setLastOrigin } from "@/lib/storage";
import { useAppContext } from "./AppProvider";

interface HeroCarouselProps {
  movies: Movie[];
  source: "tmdb" | "curated";
}

const AUTO_ADVANCE_MS = 3000;

export function HeroCarousel({ movies, source }: HeroCarouselProps) {
  const { requestToggleWatchlist } = useAppContext();
  const slides = useMemo(() => movies.slice(0, 6), [movies]);
  const slideIdsKey = useMemo(() => slides.map((s) => s.id).join("|"), [slides]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [timerSeed, setTimerSeed] = useState(0);
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const touchStartX = useRef<number | null>(null);
  const slideImagesKey = useMemo(
    () => slides.map((s) => s.backdropUrl || s.posterUrl || "").join("|"),
    [slides]
  );

  // Preload all spotlight frames ahead of auto-advance so switching never stalls on decode/network
  useEffect(() => {
    if (!slideImagesKey) return;
    const urls = slideImagesKey.split("|").filter(Boolean);
    const preloaded: HTMLImageElement[] = [];
    for (const url of urls) {
      const img = new window.Image();
      img.referrerPolicy = "no-referrer";
      img.decoding = "async";
      img.src = url;
      preloaded.push(img);
    }
    return () => {
      preloaded.length = 0;
    };
  }, [slideImagesKey]);

  useEffect(() => {
    const allowed = new Set(slideIdsKey ? slideIdsKey.split("|") : []);
    const syncSaved = () => {
      const next = new Set(
        getWatchlist()
          .map((item) => item.movieId)
          .filter((id) => allowed.has(id))
      );
      setSavedIds((prev) => {
        if (prev.size === next.size && Array.from(prev).every((id) => next.has(id))) {
          return prev;
        }
        return next;
      });
    };
    syncSaved();
    window.addEventListener("samsmovie:storage", syncSaved);
    window.addEventListener("samsmovie:auth", syncSaved);
    return () => {
      window.removeEventListener("samsmovie:storage", syncSaved);
      window.removeEventListener("samsmovie:auth", syncSaved);
    };
  }, [slideIdsKey]);

  const count = slides.length;
  const activeMovie = slides[activeIndex];
  const isPaused = isHovered || isFocused;

  const goTo = useCallback(
    (nextIndex: number) => {
      if (count === 0) return;
      const wrapped = ((nextIndex % count) + count) % count;
      setActiveIndex(wrapped);
      setTimerSeed((s) => s + 1);
    },
    [count]
  );

  const handleNext = useCallback(() => goTo(activeIndex + 1), [activeIndex, goTo]);
  const handlePrev = useCallback(() => goTo(activeIndex - 1), [activeIndex, goTo]);

  useEffect(() => {
    if (count <= 1 || isPaused) return;
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(id);
  }, [count, isPaused, timerSeed]);

  if (!activeMovie) return null;

  const isSaved = savedIds.has(activeMovie.id);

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

  return (
    <section
      className="relative pt-6 pb-8 lg:pt-8"
      aria-roledescription="carousel"
      aria-label="Trending spotlight"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setTimerSeed((s) => s + 1);
      }}
      onFocusCapture={() => setIsFocused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsFocused(false);
          setTimerSeed((s) => s + 1);
        }
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div
        className="relative min-h-[420px] w-full overflow-hidden rounded-2xl border border-[var(--hairline)] md:min-h-[500px] lg:min-h-[540px]"
        style={{ backgroundColor: activeMovie.accentTone || "#09090d" }}
      >
        {/* All slides stay mounted and stacked so switching crossfades cleanly without blank flashes */}
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {slides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            const slideImg = slide.backdropUrl || slide.posterUrl;
            const slideFailed = failedImages.has(slide.id);
            return (
              <motion.div
                key={slide.id}
                initial={false}
                animate={{
                  opacity: isActive ? 1 : 0,
                  scale: isActive ? 1 : 1.035,
                }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className={`absolute inset-0 will-change-[opacity,transform] ${
                  isActive ? "z-[1]" : "z-0"
                }`}
              >
                {slideImg && !slideFailed ? (
                  <img
                    src={slideImg}
                    alt={isActive ? slide.title : ""}
                    referrerPolicy="no-referrer"
                    loading="eager"
                    decoding="async"
                    onError={() =>
                      setFailedImages((prev) => {
                        if (prev.has(slide.id)) return prev;
                        const next = new Set(prev);
                        next.add(slide.id);
                        return next;
                      })
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div
                    className="h-full w-full"
                    style={{
                      background: `linear-gradient(135deg, ${slide.accentTone || "#1c1f28"} 0%, #09090d 100%)`,
                    }}
                  />
                )}
              </motion.div>
            );
          })}
          {/* Static contrast scrim above all slides for stable readability during crossfade */}
          <div className="absolute inset-0 z-[2] bg-gradient-to-t from-black/92 via-black/48 to-black/18" />
          <div className="absolute inset-0 z-[2] bg-gradient-to-r from-black/82 via-black/38 to-transparent" />
        </div>

        {/* Spotlight content overlay */}
        <div className="relative z-10 flex min-h-[420px] flex-col justify-between p-6 md:min-h-[500px] md:p-10 lg:min-h-[540px] lg:p-12 text-[#f4f3ee]">
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs font-medium text-white/80">
              Trending Spotlight
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous spotlight movie"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white transition-colors hover:bg-black/75 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next spotlight movie"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white transition-colors hover:bg-black/75 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="grid max-w-2xl flex-1">
              <AnimatePresence mode="sync" initial={false}>
                <motion.div
                  key={`copy-${activeMovie.id}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6, pointerEvents: "none" }}
                  transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                  className="col-start-1 row-start-1 space-y-3.5"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs text-white/85 font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1 font-medium text-white">
                      <Star className="h-3.5 w-3.5 fill-[var(--accent)] text-[var(--accent)]" />
                      {activeMovie.rating > 0 ? activeMovie.rating.toFixed(1) : "—"}
                    </span>
                    {activeMovie.year && activeMovie.year !== "TBA" && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeMovie.year}</span>
                      </>
                    )}
                    {activeMovie.genres.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-sans text-white/80">
                          {activeMovie.genres.slice(0, 3).join(" / ")}
                        </span>
                      </>
                    )}
                  </div>

                  <h1 className="font-display text-[clamp(2rem,4.6vw,3.9rem)] font-semibold leading-[1.0] tracking-[-0.03em] text-white [text-wrap:balance]">
                    {activeMovie.title}
                  </h1>

                  <p className="line-clamp-3 max-w-xl text-sm leading-relaxed text-white/82 md:text-[15px]">
                    {activeMovie.overview}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Link
                      href={`/movie/${activeMovie.id}?from=discover&autoplay=1`}
                      onClick={() => setLastOrigin("discover")}
                      className="inline-flex h-11 items-center gap-2 rounded-md bg-white px-5 text-sm font-medium text-[#0c0c0f] transition-colors hover:bg-white/90 whitespace-nowrap"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>Watch now</span>
                    </Link>
                    <Link
                      href={`/movie/${activeMovie.id}?from=discover`}
                      onClick={() => setLastOrigin("discover")}
                      className="inline-flex h-11 items-center gap-2 rounded-md border border-white/30 bg-black/45 px-5 text-sm font-medium text-white transition-colors hover:bg-black/70 whitespace-nowrap"
                    >
                      <Info className="h-4 w-4" />
                      <span>Details</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => requestToggleWatchlist(activeMovie)}
                      aria-label={
                        isSaved
                          ? `Remove ${activeMovie.title} from watchlist`
                          : `Add ${activeMovie.title} to watchlist`
                      }
                      className={`inline-flex h-11 items-center gap-2 rounded-md border px-4 text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        isSaved
                          ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                          : "border-white/30 bg-black/45 text-white hover:bg-black/70"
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
            </div>

            {/* Pagination dots */}
            <div
              className="flex items-center gap-2 self-start lg:self-end"
              role="tablist"
              aria-label="Choose trending spotlight slide"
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
