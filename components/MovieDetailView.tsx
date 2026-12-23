"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Play,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type { MovieDetail, MovieReview } from "@/lib/types";
import {
  addUserReview,
  deleteUserReview,
  getLastExploreUrl,
  getLastOrigin,
  getUserReviews,
  isInWatchlist,
  type NavOrigin,
} from "@/lib/storage";
import { useAppContext } from "./AppProvider";
import { FilmCard } from "./FilmCard";

const BACK_META: Record<NavOrigin, { label: string; href: string }> = {
  home: { label: "Back to Home", href: "/" },
  discover: { label: "Back to Home", href: "/" },
  movies: { label: "Back to Movies", href: "/movies" },
  tv: { label: "Back to TV Shows", href: "/tv" },
  explore: { label: "Back to Explore", href: "/explore" },
  archive: { label: "Back to Archive", href: "/archive" },
  search: { label: "Back to Search", href: "/explore" },
  watchlist: { label: "Back to Watchlist", href: "/watchlist" },
  journal: { label: "Back to Journal", href: "/journal" },
  profile: { label: "Back to Profile", href: "/profile" },
  news: { label: "Back to News", href: "/news" },
};

const VALID_ORIGINS: NavOrigin[] = [
  "home",
  "discover",
  "movies",
  "tv",
  "explore",
  "archive",
  "search",
  "watchlist",
  "journal",
  "profile",
  "news",
];

interface MovieDetailViewProps {
  movie: MovieDetail;
}

export function MovieDetailView({ movie }: MovieDetailViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { openSearch, requestToggleWatchlist } = useAppContext();

  const [saved, setSaved] = useState(false);
  const [userReviews, setUserReviews] = useState<MovieReview[]>([]);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [backdropFailed, setBackdropFailed] = useState(false);
  const [failedCastImages, setFailedCastImages] = useState<Set<string>>(new Set());
  const [origin, setOrigin] = useState<NavOrigin>(() => {
    const param = searchParams.get("from") as NavOrigin | null;
    if (param && VALID_ORIGINS.includes(param)) {
      return param;
    }
    return movie.mediaType === "tv" ? "tv" : "movies";
  });

  // Review form state
  const [author, setAuthor] = useState("");
  const [reviewTitle, setReviewTitle] = useState("");
  const [rating, setRating] = useState(8);
  const [content, setContent] = useState("");
  const [submittedNotice, setSubmittedNotice] = useState(false);

  useEffect(() => {
    const param = searchParams.get("from") as NavOrigin | null;
    if (param && VALID_ORIGINS.includes(param)) {
      setOrigin(param);
    } else {
      const stored = getLastOrigin();
      setOrigin(stored || (movie.mediaType === "tv" ? "tv" : "movies"));
    }
  }, [searchParams, movie.mediaType]);

  useEffect(() => {
    if (searchParams.get("autoplay") === "1" && movie.videos.length > 0) {
      setTrailerOpen(true);
    }
  }, [searchParams, movie.videos.length]);

  useEffect(() => {
    const sync = () => {
      setSaved(isInWatchlist(movie.id));
      setUserReviews(getUserReviews(movie.id));
    };
    sync();
    window.addEventListener("samsmovie:storage", sync);
    window.addEventListener("samsmovie:auth", sync);
    return () => {
      window.removeEventListener("samsmovie:storage", sync);
      window.removeEventListener("samsmovie:auth", sync);
    };
  }, [movie.id]);

  const handleBack = () => {
    const hasInAppHistory =
      typeof window !== "undefined" &&
      window.history.length > 1 &&
      (getLastOrigin() === origin ||
        (Boolean(document.referrer) &&
          document.referrer.startsWith(window.location.origin)));

    if (origin === "search") {
      if (hasInAppHistory) {
        router.back();
        window.setTimeout(() => openSearch(), 80);
      } else {
        router.push(getLastExploreUrl());
        window.setTimeout(() => openSearch(), 80);
      }
      return;
    }
    if (origin === "explore") {
      if (hasInAppHistory) {
        router.back();
      } else {
        router.push(getLastExploreUrl());
      }
      return;
    }
    if (origin === "archive" || origin === "movies" || origin === "tv") {
      if (hasInAppHistory) {
        router.back();
        return;
      }
    }
    const meta = BACK_META[origin];
    if (meta) {
      router.push(meta.href);
    } else if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  };

  const handleToggleWatchlist = () => {
    const nowSaved = requestToggleWatchlist(movie);
    setSaved(nowSaved);
  };

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    addUserReview({
      movieId: movie.id,
      movieTitle: movie.title,
      author,
      rating,
      title: reviewTitle,
      content,
    });
    setAuthor("");
    setReviewTitle("");
    setRating(8);
    setContent("");
    setSubmittedNotice(true);
    setTimeout(() => setSubmittedNotice(false), 3000);
  };

  const allReviews = [...userReviews, ...movie.reviews];
  const trailer = movie.videos[0] || null;
  const heroSrc = movie.backdropUrl || movie.posterUrl;
  const backInfo = BACK_META[origin];

  return (
    <div>
      {/* Full-bleed hero backdrop with measured contrast scrim */}
      <section
        className="relative min-h-[420px] w-full overflow-hidden border-b border-[var(--hairline)] md:min-h-[520px]"
        style={{
          background:
            heroSrc && !backdropFailed
              ? "#09090d"
              : `linear-gradient(135deg, ${movie.accentTone} 0%, #09090d 100%)`,
        }}
      >
        {heroSrc && !backdropFailed && (
          <img
            src={heroSrc}
            alt={movie.title}
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/48 to-black/25" />

        <div className="relative z-10 mx-auto flex min-h-[420px] max-w-[1320px] flex-col justify-between px-6 py-8 md:min-h-[520px] md:px-10 md:py-10 text-[#f4f3ee]">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex w-fit items-center gap-2 text-xs font-medium text-white/85 transition-colors hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{backInfo.label}</span>
          </button>

          <div className="max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/80 font-mono tabular-nums">
              <span>{movie.year}</span>
              {movie.runtime > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{movie.runtime} min</span>
                </>
              )}
              {movie.aspectRatio && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{movie.aspectRatio}</span>
                </>
              )}
              {movie.genres.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans">{movie.genres.join(" / ")}</span>
                </>
              )}
            </div>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="font-display text-4xl font-semibold tracking-tight md:text-6xl [text-wrap:balance]"
            >
              {movie.title}
            </motion.h1>

            {movie.tagline && (
              <p className="font-serif text-xl italic text-white/85 md:text-2xl">
                &ldquo;{movie.tagline}&rdquo;
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleToggleWatchlist}
                className={`inline-flex h-11 items-center gap-2 rounded-md px-5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  saved
                    ? "bg-[var(--accent)] text-white"
                    : "bg-white text-[#0c0c0f] hover:bg-white/90"
                }`}
              >
                {saved ? (
                  <>
                    <BookmarkCheck className="h-4 w-4" />
                    <span>Saved in watchlist</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="h-4 w-4" />
                    <span>Save to watchlist</span>
                  </>
                )}
              </button>

              {trailer && (
                <button
                  type="button"
                  onClick={() => setTrailerOpen(true)}
                  className="inline-flex h-11 items-center gap-2 rounded-md border border-white/30 bg-black/35 px-5 text-sm font-medium text-white transition-colors hover:bg-black/55 cursor-pointer whitespace-nowrap"
                >
                  <Play className="h-4 w-4" />
                  <span>Watch trailer</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1320px] px-6 py-14 md:px-10">
        {/* Technical specifications & synopsis */}
        <section className="grid grid-cols-1 gap-12 border-b border-[var(--hairline)] pb-14 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-5">
            <p className="text-xs font-medium text-[var(--ink-muted)]">Synopsis</p>
            <p className="max-w-2xl text-base leading-[1.75] text-[var(--ink)] md:text-lg">
              {movie.overview}
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-x-8 gap-y-6 lg:col-span-5 text-sm">
            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Audience score</dt>
              <dd className="mt-1 flex items-center gap-1.5 font-mono text-lg font-medium tabular-nums text-[var(--ink)]">
                <Star className="h-4 w-4 fill-[var(--accent)] text-[var(--accent)]" />
                {movie.rating.toFixed(1)}
                <span className="text-xs text-[var(--ink-muted)]">/ 10</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Votes</dt>
              <dd className="mt-1 font-mono text-lg font-medium tabular-nums text-[var(--ink)]">
                {movie.voteCount.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Director</dt>
              <dd className="mt-1 font-medium text-[var(--ink)]">{movie.director || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Origin</dt>
              <dd className="mt-1 font-medium text-[var(--ink)]">{movie.country || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Language</dt>
              <dd className="mt-1 font-medium text-[var(--ink)]">{movie.language || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Status</dt>
              <dd className="mt-1 font-medium text-[var(--ink)]">{movie.status || "Released"}</dd>
            </div>
          </dl>
        </section>

        {/* Cast & Crew */}
        {(movie.cast.length > 0 || movie.crew.length > 0) && (
          <section className="grid grid-cols-1 gap-12 border-b border-[var(--hairline)] py-14 lg:grid-cols-12">
            {movie.cast.length > 0 && (
              <div className={movie.crew.length > 0 ? "lg:col-span-8" : "lg:col-span-12"}>
                <h2 className="mb-6 font-display text-xl font-semibold tracking-tight text-[var(--ink)]">
                  Principal Cast
                </h2>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
                  {movie.cast.map((member) => {
                    const castKey = `${member.id}-${member.name}`;
                    const showPhoto = Boolean(member.profileUrl) && !failedCastImages.has(castKey);
                    const initials = member.name
                      .split(/\s+/)
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase() || "")
                      .join("");
                    return (
                      <article key={castKey} className="group min-w-0">
                        <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-[var(--hairline)] bg-[var(--surface-subtle)]">
                          {showPhoto ? (
                            <img
                              src={member.profileUrl || ""}
                              alt={member.name}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              decoding="async"
                              onError={() =>
                                setFailedCastImages((prev) => {
                                  if (prev.has(castKey)) return prev;
                                  const next = new Set(prev);
                                  next.add(castKey);
                                  return next;
                                })
                              }
                              className="h-full w-full object-cover object-top transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                            />
                          ) : (
                            <div
                              className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[var(--surface)] to-[var(--surface-subtle)]"
                              aria-hidden="true"
                            >
                              <span className="font-display text-2xl font-semibold tracking-tight text-[var(--ink-muted)]/70">
                                {initials || "?"}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="mt-2.5 min-w-0 space-y-0.5">
                          <p className="truncate text-sm font-medium leading-snug text-[var(--ink)]">
                            {member.name}
                          </p>
                          {member.character && (
                            <p className="line-clamp-2 text-xs leading-snug text-[var(--ink-muted)]">
                              {member.character}
                            </p>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {movie.crew.length > 0 && (
              <div className={movie.cast.length > 0 ? "lg:col-span-4" : "lg:col-span-12"}>
                <h2 className="mb-6 font-display text-xl font-semibold tracking-tight text-[var(--ink)]">
                  Craft &amp; Crew
                </h2>
                <ul className="divide-y divide-[var(--hairline)]">
                  {movie.crew.map((member) => (
                    <li
                      key={`${member.id}-${member.job}`}
                      className="flex items-baseline justify-between gap-4 py-3 text-sm"
                    >
                      <span className="font-medium text-[var(--ink)]">{member.name}</span>
                      <span className="text-right text-[var(--ink-muted)]">{member.job}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* Reviews & Write a Review */}
        <section className="grid grid-cols-1 gap-14 py-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[var(--ink)]">
              Add your review
            </h2>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              Record your rating and impressions. Notes appear here and inside the Journal.
            </p>

            <form
              onSubmit={handleSubmitReview}
              className="mt-6 space-y-5 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-6"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="rev-author"
                    className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                  >
                    Your name
                  </label>
                  <input
                    id="rev-author"
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="e.g. Sam Rivera"
                    className="h-10 w-full rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink-muted)] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="rev-rating"
                    className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                  >
                    Rating ({rating} / 10)
                  </label>
                  <input
                    id="rev-rating"
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    value={rating}
                    onChange={(e) => setRating(Number(e.target.value))}
                    className="mt-2 w-full accent-[var(--accent)] cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="rev-title"
                  className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                >
                  Headline
                </label>
                <input
                  id="rev-title"
                  type="text"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="A concise takeaway..."
                  className="h-10 w-full rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink-muted)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="rev-content"
                  className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                >
                  Review
                </label>
                <textarea
                  id="rev-content"
                  required
                  rows={4}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Share thoughts on pacing, cinematography, score, or performances..."
                  className="w-full rounded-md border border-[var(--hairline)] bg-[var(--canvas)] p-3 text-sm leading-relaxed text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink-muted)] focus:outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <button
                  type="submit"
                  className="inline-flex h-10 items-center rounded-md bg-[var(--ink)] px-5 text-sm font-medium text-[var(--canvas)] transition-opacity hover:opacity-88 cursor-pointer"
                >
                  Publish review
                </button>
                {submittedNotice && (
                  <span className="text-xs font-medium text-[var(--accent)]">
                    Review saved
                  </span>
                )}
              </div>
            </form>
          </div>

          <div className="lg:col-span-7">
            <div className="flex items-baseline justify-between border-b border-[var(--hairline)] pb-4">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-[var(--ink)]">
                Reviews
              </h2>
              <span className="font-mono text-xs text-[var(--ink-muted)] tabular-nums">
                {allReviews.length} {allReviews.length === 1 ? "entry" : "entries"}
              </span>
            </div>

            {allReviews.length === 0 ? (
              <p className="py-12 text-sm text-[var(--ink-muted)]">
                No reviews yet for this title. Be the first to add your thoughts.
              </p>
            ) : (
              <div className="divide-y divide-[var(--hairline)]">
                {allReviews.map((rev) => (
                  <article key={rev.id} className="py-7 space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                        <span className="font-medium text-[var(--ink)]">{rev.author}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {new Date(rev.createdAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                        {rev.source === "user" && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[var(--accent)]">Your note</span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-medium tabular-nums text-[var(--ink)]">
                          <Star className="h-3 w-3 fill-[var(--accent)] text-[var(--accent)]" />
                          {rev.rating}/10
                        </span>
                        {rev.source === "user" && (
                          <button
                            type="button"
                            onClick={() => deleteUserReview(rev.id)}
                            className="text-[var(--ink-muted)] transition-colors hover:text-[var(--accent)] cursor-pointer"
                            aria-label="Delete review"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <h3 className="font-serif text-xl font-medium text-[var(--ink)]">
                      {rev.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[var(--ink-muted)] whitespace-pre-line">
                      {rev.content}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Similar Films */}
        {movie.similar.length > 0 && (
          <section className="border-t border-[var(--hairline)] pt-14">
            <h2 className="mb-8 font-display text-2xl font-semibold tracking-tight text-[var(--ink)]">
              More to explore
            </h2>
            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {movie.similar.map((item, idx) => (
                <FilmCard
                  key={item.id}
                  movie={item}
                  variant="standard"
                  index={idx}
                  from={item.mediaType === "tv" ? "tv" : origin}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Trailer Modal */}
      <AnimatePresence>
        {trailerOpen && trailer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setTrailerOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
            role="dialog"
            aria-modal="true"
            aria-label={trailer.name}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl overflow-hidden rounded-xl border border-white/15 bg-black"
            >
              <button
                type="button"
                onClick={() => setTrailerOpen(false)}
                className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black cursor-pointer"
                aria-label="Close trailer"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="aspect-video w-full">
                <iframe
                  src={`https://www.youtube.com/embed/${trailer.key}?autoplay=1&rel=0`}
                  title={trailer.name}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
