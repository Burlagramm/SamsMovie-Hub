"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import type { Movie } from "@/lib/types";
import { setLastOrigin, type NavOrigin } from "@/lib/storage";

interface MediaShelfProps {
  title: string;
  subtitle: string;
  items: Movie[];
  href?: string;
  from: NavOrigin;
}

const DRAG_THRESHOLD_PX = 6;

export function MediaShelf({ title, subtitle, items, href, from }: MediaShelfProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const isPointerDownRef = useRef(false);
  const startXRef = useRef(0);
  const startScrollLeftRef = useRef(0);
  const didDragRef = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [failedImages, setFailedImages] = useState<Set<string>>(new Set());

  const scrollByAmount = useCallback((delta: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: "smooth" });
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const el = scrollerRef.current;
    if (!el) return;
    isPointerDownRef.current = true;
    didDragRef.current = false;
    startXRef.current = e.clientX;
    startScrollLeftRef.current = el.scrollLeft;
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPointerDownRef.current) return;
    const el = scrollerRef.current;
    if (!el) return;
    const dx = e.clientX - startXRef.current;
    if (Math.abs(dx) > DRAG_THRESHOLD_PX) {
      didDragRef.current = true;
    }
    el.scrollLeft = startScrollLeftRef.current - dx;
  };

  const endDrag = () => {
    isPointerDownRef.current = false;
    setDragging(false);
    // Reset click suppression on next tick so click handler reads it cleanly
    window.setTimeout(() => {
      didDragRef.current = false;
    }, 0);
  };

  const handleCardClick = (e: React.MouseEvent) => {
    if (didDragRef.current) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    setLastOrigin(from);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    if (!el) return;
    // Allow horizontal wheel scrolling naturally; convert vertical shift/horizontal overflow gently
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (e.shiftKey && el.scrollWidth > el.clientWidth) {
      el.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  };

  if (items.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-xl font-semibold tracking-tight text-[var(--ink)] md:text-2xl">
            {title}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)] md:text-sm">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {href && (
            <Link
              href={href}
              className="mr-1 hidden text-xs font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)] sm:inline whitespace-nowrap"
            >
              See all
            </Link>
          )}
          <button
            type="button"
            onClick={() => scrollByAmount(-560)}
            aria-label={`Scroll ${title} left`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--surface)]/90 text-[var(--ink)] transition-colors hover:border-[var(--ink-muted)] cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount(560)}
            aria-label={`Scroll ${title} right`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--surface)]/90 text-[var(--ink)] transition-colors hover:border-[var(--ink-muted)] cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={() => {
          if (isPointerDownRef.current) endDrag();
        }}
        onWheel={handleWheel}
        className={`shelf-scroller flex gap-3.5 overflow-x-auto pb-2 select-none md:gap-4 ${
          dragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        {items.map((item) => {
          const imgSrc = item.posterUrl || item.backdropUrl;
          const imgFailed = failedImages.has(item.id);
          const showImg = Boolean(imgSrc) && !imgFailed;

          return (
            <Link
              key={item.id}
              href={`/movie/${item.id}?from=${from}`}
              draggable={false}
              onClick={handleCardClick}
              className="group relative aspect-[2/3] w-[148px] shrink-0 overflow-hidden rounded-xl border border-[var(--hairline)] bg-[var(--surface)] transition-transform duration-200 hover:-translate-y-0.5 sm:w-[168px] md:w-[186px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              style={
                !showImg
                  ? {
                      background: `linear-gradient(155deg, ${item.accentTone} 0%, #0d0d12 100%)`,
                    }
                  : undefined
              }
            >
              {showImg ? (
                <img
                  src={imgSrc || ""}
                  alt={item.title}
                  draggable={false}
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
                  className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.05]"
                />
              ) : (
                <div className="flex h-full w-full items-start p-3 text-xs font-mono text-white/45">
                  {item.year && item.year !== "TBA" ? item.year : "—"}
                </div>
              )}

              {/* Dark gradient scrim for crisp overlaid title + rating */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/92 via-black/32 to-transparent" />

              {/* Overlaid metadata */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3 text-[#f4f3ee]">
                <h3 className="line-clamp-2 font-display text-sm font-semibold leading-snug tracking-tight text-white">
                  {item.title}
                </h3>
                <div className="mt-1 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-white/80">
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3 w-3 fill-[var(--accent)] text-[var(--accent)]" />
                    {item.rating > 0 ? item.rating.toFixed(1) : "—"}
                  </span>
                  {item.year && item.year !== "TBA" && (
                    <span className="text-white/65">{item.year}</span>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
