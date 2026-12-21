"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import type { Movie } from "@/lib/types";
import { setLastOrigin, type NavOrigin } from "@/lib/storage";

interface FilmCardProps {
  movie: Movie;
  variant?: "wide" | "portrait" | "standard";
  index?: number;
  from?: NavOrigin;
}

export function FilmCard({
  movie,
  variant = "standard",
  index = 0,
  from = "archive",
}: FilmCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const src =
    variant === "portrait"
      ? movie.posterUrl || movie.backdropUrl
      : movie.backdropUrl || movie.posterUrl;
  const showImage = Boolean(src) && !imgFailed;

  const aspectClass =
    variant === "wide"
      ? "aspect-[16/9]"
      : variant === "portrait"
      ? "aspect-[3/4]"
      : "aspect-[4/3]";

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: 0.48,
        delay: Math.min(index * 0.05, 0.25),
        ease: [0.16, 1, 0.3, 1],
      }}
      className="group"
    >
      <Link
        href={`/movie/${movie.id}?from=${from}`}
        onClick={() => setLastOrigin(from)}
        className="block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
      >
        <div
          className={`relative w-full overflow-hidden rounded-xl border border-[var(--hairline)] ${aspectClass}`}
          style={{
            background: showImage
              ? "var(--surface)"
              : `linear-gradient(145deg, ${movie.accentTone} 0%, #101014 100%)`,
          }}
        >
          {showImage ? (
            <img
              src={src || ""}
              alt={movie.title}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.035]"
            />
          ) : (
            <div className="flex h-full w-full flex-col justify-between p-6 text-[#f4f3ee]">
              <span className="font-mono text-xs text-white/65 tabular-nums">
                {movie.aspectRatio}
              </span>
              <div>
                <p className="font-display text-2xl font-semibold leading-tight tracking-tight">
                  {movie.title}
                </p>
                {movie.director && (
                  <p className="mt-1 text-xs text-white/70">{movie.director}</p>
                )}
              </div>
            </div>
          )}

          {/* Hover reveal corner cue */}
          <div className="pointer-events-none absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            <ArrowUpRight className="h-4 w-4" />
          </div>
        </div>

        {/* Clean unboxed metadata below image */}
        <div className="mt-3.5 flex items-baseline justify-between gap-4">
          <h3 className="truncate font-display text-base font-semibold tracking-tight text-[var(--ink)] transition-colors group-hover:text-[var(--accent)]">
            {movie.title}
          </h3>
          <span className="shrink-0 font-mono text-xs text-[var(--ink-muted)] tabular-nums">
            {movie.rating.toFixed(1)}
          </span>
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--ink-muted)]">
          <span className="font-mono tabular-nums">{movie.year}</span>
          {movie.runtime > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{movie.runtime} min</span>
            </>
          )}
          {movie.genres[0] && (
            <>
              <span aria-hidden="true">·</span>
              <span>{movie.genres[0]}</span>
            </>
          )}
          {movie.director && !(movie.matchType === "director" && movie.matchLabel) && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{movie.director}</span>
            </>
          )}
        </div>
        {movie.matchLabel && (
          <p className="mt-1.5 truncate text-xs font-medium text-[var(--accent)]">
            {movie.matchLabel}
          </p>
        )}
      </Link>
    </motion.article>
  );
}
