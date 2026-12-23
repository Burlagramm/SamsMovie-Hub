"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  Check,
  Download,
  LogOut,
  Pencil,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { updateLocalSessionDisplayName } from "@/lib/auth";
import { authFetch, updateFirebaseDisplayName } from "../src/lib/firebase.ts";
import {
  addUserReview,
  clearCurrentUserDemoData,
  deleteUserReview,
  exportCurrentUserDemoData,
  getCurrentUserReviews,
  getWatchlist,
  removeFromWatchlist,
  setLastOrigin,
  updateUserReview,
  updateWatchlistStatus,
} from "@/lib/storage";
import type { MovieReview, WatchlistEntry } from "@/lib/types";
import { useAppContext } from "./AppProvider";

type ProfileTab = "account" | "watchlist" | "reviews";
type WatchlistFilter = "all" | "to_watch" | "watched";

export function ProfileView() {
  const { session, openAuth, logOut, refreshAuth, applyServerUser, showToast } = useAppContext();

  const [tab, setTab] = useState<ProfileTab>("watchlist");
  const [watchlist, setWatchlist] = useState<WatchlistEntry[]>([]);
  const [reviews, setReviews] = useState<MovieReview[]>([]);
  const [wlFilter, setWlFilter] = useState<WatchlistFilter>("all");

  // Display name editor
  const [displayNameDraft, setDisplayNameDraft] = useState("");
  const [nameFeedback, setNameFeedback] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  // Password management
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordFeedback, setPasswordFeedback] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  // New review form
  const [newMovieTitle, setNewMovieTitle] = useState("");
  const [newMovieId, setNewMovieId] = useState("");
  const [newRating, setNewRating] = useState(8);
  const [newHeadline, setNewHeadline] = useState("");
  const [newContent, setNewContent] = useState("");

  // Edit review state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRating, setEditRating] = useState(8);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");

  useEffect(() => {
    const sync = () => {
      setWatchlist(getWatchlist());
      setReviews(getCurrentUserReviews());
    };
    sync();
    window.addEventListener("samsmovie:storage", sync);
    window.addEventListener("samsmovie:auth", sync);
    return () => {
      window.removeEventListener("samsmovie:storage", sync);
      window.removeEventListener("samsmovie:auth", sync);
    };
  }, []);

  useEffect(() => {
    if (session) {
      setDisplayNameDraft(session.displayName || session.username);
    }
  }, [session]);

  const stats = useMemo(() => {
    const watchedCount = watchlist.filter((item) => item.status === "watched").length;
    const avgRating =
      reviews.length > 0
        ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
        : "—";
    return {
      watchlistCount: watchlist.length,
      watchedCount,
      reviewsCount: reviews.length,
      avgRating,
    };
  }, [watchlist, reviews]);

  const filteredWatchlist = watchlist.filter((item) =>
    wlFilter === "all" ? true : item.status === wlFilter
  );

  if (!session) {
    return (
      <div className="mx-auto max-w-[1320px] px-6 py-16 md:px-10">
        <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)]/80 px-6 py-24 text-center">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--ink)] md:text-4xl">
            Your Profile
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
            Sign in or create an account to manage your display name, watchlist queue,
            and personal ratings &amp; reviews.
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuth("login")}
              className="inline-flex h-11 cursor-pointer items-center rounded-md bg-[var(--ink)] px-6 text-sm font-medium text-[var(--canvas)] transition-opacity hover:opacity-88"
            >
              Log in / Sign up
            </button>
            <Link
              href="/explore"
              className="inline-flex h-11 items-center gap-2 rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-5 text-sm font-medium text-[var(--ink)] hover:border-[var(--ink-muted)]"
            >
              <span>Browse Explore</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const initials = (session.displayName || session.username)
    .slice(0, 2)
    .toUpperCase();

  const handleSaveDisplayName = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({ displayName: displayNameDraft }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: {
          id: number;
          uid: string;
          email: string;
          displayName: string;
          username: string;
          hasPassword: boolean;
          hasGoogle: boolean;
        };
        error?: string;
      };
      if (!res.ok || !data.user) {
        throw new Error(data.error || "Could not update display name.");
      }
      await updateFirebaseDisplayName(data.user.displayName).catch(() => {});
      applyServerUser(data.user);
      const localRes = updateLocalSessionDisplayName(data.user.displayName);
      refreshAuth();
      setNameFeedback("Display name updated.");
      showToast({
        kind: "info",
        title: "Profile updated",
        description: `Display name set to ${localRes.ok ? localRes.session.displayName : data.user.displayName}`,
      });
      window.setTimeout(() => setNameFeedback(null), 2500);
    } catch (err) {
      setNameFeedback(
        err instanceof Error ? err.message : "Could not update display name.",
      );
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);
    if (newPassword.length < 6) {
      setPasswordFeedback("Password must be at least 6 characters.");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await authFetch("/api/auth/set-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: session.hasPassword ? currentPassword : "",
          newPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: {
          id: number;
          uid: string;
          email: string;
          displayName: string;
          username: string;
          hasPassword: boolean;
          hasGoogle: boolean;
        };
        error?: string;
      };
      if (!res.ok || !data.user) {
        throw new Error(data.error || "Could not update password.");
      }
      applyServerUser(data.user);
      setCurrentPassword("");
      setNewPassword("");
      setPasswordFeedback(
        session.hasPassword
          ? "Password updated."
          : "Password added. You can now sign in with Google or email & password.",
      );
      showToast({
        kind: "info",
        title: session.hasPassword ? "Password updated" : "Password added",
        description: `Both sign-in methods now unlock ${data.user.email}.`,
      });
    } catch (err) {
      setPasswordFeedback(
        err instanceof Error ? err.message : "Could not update password.",
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const handleExport = () => {
    const json = exportCurrentUserDemoData();
    if (!json) return;
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `samsmovie-${session.username.toLowerCase().replace(/[^a-z0-9_-]/g, "")}-data.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast({
      kind: "info",
      title: "Data exported",
      description: "Downloaded a copy of your watchlist and reviews.",
    });
  };

  const handleClearData = () => {
    clearCurrentUserDemoData();
    setConfirmClear(false);
    showToast({
      kind: "info",
      title: "Data cleared",
      description: "Your watchlist and personal reviews have been reset.",
    });
  };

  const handleCreateReview = (e: React.FormEvent) => {
    e.preventDefault();
    const titleClean = newMovieTitle.trim();
    const contentClean = newContent.trim();
    if (!titleClean || !contentClean) return;

    const linkedId =
      newMovieId ||
      watchlist.find((w) => w.title.toLowerCase() === titleClean.toLowerCase())?.movieId ||
      "";

    addUserReview({
      movieId: linkedId || `note-${Date.now()}`,
      movieTitle: titleClean,
      author: session.displayName || session.username,
      rating: newRating,
      title: newHeadline,
      content: contentClean,
    });
    setNewMovieTitle("");
    setNewMovieId("");
    setNewRating(8);
    setNewHeadline("");
    setNewContent("");
    showToast({
      kind: "info",
      title: "Review saved",
      description: titleClean,
    });
  };

  const startEdit = (rev: MovieReview) => {
    setEditingId(rev.id);
    setEditRating(rev.rating);
    setEditTitle(rev.title);
    setEditContent(rev.content);
  };

  const saveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || !editContent.trim()) return;
    updateUserReview(editingId, {
      rating: editRating,
      title: editTitle,
      content: editContent,
    });
    setEditingId(null);
    showToast({
      kind: "info",
      title: "Review updated",
    });
  };

  return (
    <div className="mx-auto max-w-[1320px] px-5 py-12 md:px-10 md:py-16">
      {/* Profile header */}
      <div className="flex flex-col gap-6 border-b border-[var(--hairline)] pb-10 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-start gap-5">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[var(--hairline)] bg-[var(--ink)] font-display text-xl font-semibold text-[var(--canvas)]">
            {initials}
          </div>
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-3xl font-semibold tracking-tight text-[var(--ink)] md:text-4xl truncate">
                {session.displayName || session.username}
              </h1>
            </div>
            <p className="text-sm text-[var(--ink-muted)] truncate">
              @{session.username} <span aria-hidden="true">·</span> {session.email}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={logOut}
          className="inline-flex h-10 w-fit cursor-pointer items-center gap-2 rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)] whitespace-nowrap"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign out</span>
        </button>
      </div>

      {/* Editorial stats summary */}
      <div className="grid grid-cols-2 gap-4 border-b border-[var(--hairline)] py-7 sm:grid-cols-4 md:gap-8">
        <div>
          <p className="text-xs text-[var(--ink-muted)]">Watchlist</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--ink)]">
            {stats.watchlistCount}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--ink-muted)]">Watched</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--ink)]">
            {stats.watchedCount}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--ink-muted)]">Reviews</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--ink)]">
            {stats.reviewsCount}
          </p>
        </div>
        <div>
          <p className="text-xs text-[var(--ink-muted)]">Avg rating</p>
          <p className="mt-1 font-mono text-2xl font-medium tabular-nums text-[var(--ink)]">
            {stats.avgRating}
          </p>
        </div>
      </div>

      {/* Profile tabs */}
      <div className="mt-8 inline-flex flex-wrap items-center gap-1 rounded-lg border border-[var(--hairline)] bg-[var(--surface)]/90 p-1">
        {(
          [
            { value: "watchlist", label: `Watchlist (${stats.watchlistCount})` },
            { value: "reviews", label: `Reviews (${stats.reviewsCount})` },
            { value: "account", label: "Account" },
          ] as { value: ProfileTab; label: string }[]
        ).map((item) => {
          const active = tab === item.value;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => setTab(item.value)}
              className={`relative cursor-pointer whitespace-nowrap rounded-md px-4 py-2 text-xs font-medium transition-colors ${
                active ? "text-[var(--canvas)]" : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="profile-tab-indicator"
                  className="absolute inset-0 rounded-md bg-[var(--ink)]"
                  transition={{ type: "spring", stiffness: 450, damping: 34 }}
                />
              )}
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="mt-8">
        <AnimatePresence mode="wait">
          {tab === "watchlist" && (
            <motion.div
              key="watchlist"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-[var(--ink-muted)]">
                  Manage titles saved to your personal queue.
                </p>
                <div className="inline-flex items-center gap-1 rounded-md border border-[var(--hairline)] bg-[var(--surface)] p-1">
                  {(
                    [
                      { value: "all", label: "All" },
                      { value: "to_watch", label: "To Watch" },
                      { value: "watched", label: "Watched" },
                    ] as { value: WatchlistFilter; label: string }[]
                  ).map((f) => (
                    <button
                      key={f.value}
                      type="button"
                      onClick={() => setWlFilter(f.value)}
                      className={`cursor-pointer rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                        wlFilter === f.value
                          ? "bg-[var(--ink)] text-[var(--canvas)]"
                          : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredWatchlist.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[var(--hairline)] bg-[var(--surface)]/75 px-6 py-16 text-center">
                  <p className="font-display text-lg font-medium text-[var(--ink)]">
                    {watchlist.length === 0 ? "No saved titles yet" : "No titles in this filter"}
                  </p>
                  <p className="max-w-sm text-sm text-[var(--ink-muted)]">
                    Add movies or TV shows from the home spotlight or Explore to build your queue.
                  </p>
                  <Link
                    href="/explore"
                    className="mt-1 inline-flex h-10 items-center gap-2 rounded-md bg-[var(--ink)] px-5 text-xs font-medium text-[var(--canvas)]"
                  >
                    <span>Explore titles</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-[var(--hairline)]">
                  {filteredWatchlist.map((entry) => (
                    <li
                      key={entry.movieId}
                      className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center"
                    >
                      <Link
                        href={`/movie/${entry.movieId}?from=profile`}
                        onClick={() => setLastOrigin("profile")}
                        className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-lg border border-[var(--hairline)] sm:w-40"
                        style={{ backgroundColor: entry.accentTone }}
                      >
                        {(entry.backdropUrl || entry.posterUrl) && (
                          <img
                            src={entry.backdropUrl || entry.posterUrl || ""}
                            alt={entry.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        )}
                      </Link>
                      <div className="min-w-0 flex-1 space-y-1">
                        <Link
                          href={`/movie/${entry.movieId}?from=profile`}
                          onClick={() => setLastOrigin("profile")}
                          className="font-display text-lg font-semibold text-[var(--ink)] transition-colors hover:text-[var(--accent)]"
                        >
                          {entry.title}
                        </Link>
                        <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                          <span>{entry.year}</span>
                          <span aria-hidden="true">·</span>
                          <span>{entry.rating.toFixed(1)}</span>
                          {entry.genres[0] && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-sans">{entry.genres.slice(0, 2).join(" / ")}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            updateWatchlistStatus(
                              entry.movieId,
                              entry.status === "watched" ? "to_watch" : "watched"
                            )
                          }
                          className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                            entry.status === "watched"
                              ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                              : "border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink-muted)]"
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{entry.status === "watched" ? "Watched" : "Mark watched"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            removeFromWatchlist(entry.movieId);
                            showToast({
                              kind: "removed",
                              title: "Removed from Watchlist",
                              description: entry.title,
                            });
                          }}
                          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                          aria-label={`Remove ${entry.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </motion.div>
          )}

          {tab === "reviews" && (
            <motion.div
              key="reviews"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 gap-10 lg:grid-cols-12"
            >
              {/* Write a new personal review */}
              <div className="lg:col-span-5">
                <h2 className="font-display text-xl font-semibold tracking-tight text-[var(--ink)]">
                  Write a personal review
                </h2>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  Log a quick rating and note saved to your profile.
                </p>

                <form
                  onSubmit={handleCreateReview}
                  className="mt-5 space-y-4 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-5"
                >
                  {watchlist.length > 0 && (
                    <div>
                      <label
                        htmlFor="prof-wl-pick"
                        className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                      >
                        Pick from watchlist (optional)
                      </label>
                      <select
                        id="prof-wl-pick"
                        value={newMovieId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setNewMovieId(id);
                          const match = watchlist.find((w) => w.movieId === id);
                          if (match) setNewMovieTitle(match.title);
                        }}
                        className="h-10 w-full cursor-pointer rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 text-xs text-[var(--ink)] focus:border-[var(--ink-muted)] focus:outline-none"
                      >
                        <option value="">Select a saved title...</option>
                        {watchlist.map((w) => (
                          <option key={w.movieId} value={w.movieId}>
                            {w.title} ({w.year})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="prof-rev-movie"
                      className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                    >
                      Movie or show title
                    </label>
                    <input
                      id="prof-rev-movie"
                      type="text"
                      required
                      value={newMovieTitle}
                      onChange={(e) => {
                        setNewMovieTitle(e.target.value);
                        if (newMovieId) setNewMovieId("");
                      }}
                      placeholder="e.g. Dune: Part Three"
                      className="h-10 w-full rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink-muted)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prof-rev-rating"
                      className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                    >
                      Rating ({newRating} / 10)
                    </label>
                    <input
                      id="prof-rev-rating"
                      type="range"
                      min={1}
                      max={10}
                      step={1}
                      value={newRating}
                      onChange={(e) => setNewRating(Number(e.target.value))}
                      className="w-full cursor-pointer accent-[var(--accent)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prof-rev-headline"
                      className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                    >
                      Headline
                    </label>
                    <input
                      id="prof-rev-headline"
                      type="text"
                      value={newHeadline}
                      onChange={(e) => setNewHeadline(e.target.value)}
                      placeholder="Short takeaway..."
                      className="h-10 w-full rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink-muted)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prof-rev-body"
                      className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                    >
                      Review
                    </label>
                    <textarea
                      id="prof-rev-body"
                      required
                      rows={4}
                      value={newContent}
                      onChange={(e) => setNewContent(e.target.value)}
                      placeholder="What stood out to you?"
                      className="w-full resize-none rounded-md border border-[var(--hairline)] bg-[var(--canvas)] p-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink-muted)] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-md bg-[var(--ink)] px-4 text-sm font-medium text-[var(--canvas)] transition-opacity hover:opacity-88"
                  >
                    Save review
                  </button>
                </form>
              </div>

              {/* Saved personal reviews list with edit & delete */}
              <div className="lg:col-span-7">
                <div className="flex items-baseline justify-between border-b border-[var(--hairline)] pb-4">
                  <h2 className="font-display text-xl font-semibold tracking-tight text-[var(--ink)]">
                    Your reviews
                  </h2>
                  <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                    {reviews.length} {reviews.length === 1 ? "entry" : "entries"}
                  </span>
                </div>

                {reviews.length === 0 ? (
                  <p className="py-12 text-sm text-[var(--ink-muted)]">
                    You haven&apos;t posted any personal reviews yet. Write one using the form or
                    on any movie detail page.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--hairline)]">
                    {reviews.map((rev) => {
                      const isEditing = editingId === rev.id;
                      const isLinkable = rev.movieId && !rev.movieId.startsWith("note-");

                      return (
                        <article key={rev.id} className="py-6">
                          {isEditing ? (
                            <form onSubmit={saveEdit} className="space-y-3 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-4">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-[var(--ink)]">
                                  Editing: {rev.movieTitle || "Review"}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="cursor-pointer text-[var(--ink-muted)] hover:text-[var(--ink)]"
                                  aria-label="Cancel edit"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                              <div>
                                <label className="mb-1 block text-xs text-[var(--ink-muted)]">
                                  Rating ({editRating}/10)
                                </label>
                                <input
                                  type="range"
                                  min={1}
                                  max={10}
                                  value={editRating}
                                  onChange={(e) => setEditRating(Number(e.target.value))}
                                  className="w-full accent-[var(--accent)] cursor-pointer"
                                />
                              </div>
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                className="h-9 w-full rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] focus:outline-none"
                                placeholder="Headline"
                              />
                              <textarea
                                required
                                rows={3}
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                className="w-full resize-none rounded-md border border-[var(--hairline)] bg-[var(--canvas)] p-3 text-sm text-[var(--ink)] focus:outline-none"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  type="submit"
                                  className="h-9 cursor-pointer rounded-md bg-[var(--ink)] px-4 text-xs font-medium text-[var(--canvas)]"
                                >
                                  Save changes
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="h-9 cursor-pointer rounded-md border border-[var(--hairline)] px-4 text-xs font-medium text-[var(--ink-muted)]"
                                >
                                  Cancel
                                </button>
                              </div>
                            </form>
                          ) : (
                            <div className="space-y-2.5">
                              <div className="flex items-start justify-between gap-4">
                                <div className="min-w-0 space-y-0.5">
                                  {isLinkable ? (
                                    <Link
                                      href={`/movie/${rev.movieId}?from=profile`}
                                      onClick={() => setLastOrigin("profile")}
                                      className="font-display text-base font-semibold text-[var(--ink)] transition-colors hover:text-[var(--accent)]"
                                    >
                                      {rev.movieTitle || "View title"}
                                    </Link>
                                  ) : (
                                    <p className="font-display text-base font-semibold text-[var(--ink)]">
                                      {rev.movieTitle || "Personal note"}
                                    </p>
                                  )}
                                  <p className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                                    {new Date(rev.updatedAt || rev.createdAt).toLocaleDateString(
                                      "en-US",
                                      { month: "short", day: "numeric", year: "numeric" }
                                    )}
                                    {rev.updatedAt ? " · edited" : ""}
                                  </p>
                                </div>

                                <div className="flex items-center gap-2.5 shrink-0">
                                  <span className="inline-flex items-center gap-1 font-mono text-xs font-medium tabular-nums text-[var(--ink)]">
                                    <Star className="h-3 w-3 fill-[var(--accent)] text-[var(--accent)]" />
                                    {rev.rating}/10
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => startEdit(rev)}
                                    aria-label={`Edit review for ${rev.movieTitle || "title"}`}
                                    className="cursor-pointer p-1 text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)]"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      deleteUserReview(rev.id);
                                      showToast({ kind: "info", title: "Review deleted" });
                                    }}
                                    aria-label={`Delete review for ${rev.movieTitle || "title"}`}
                                    className="cursor-pointer p-1 text-[var(--ink-muted)] transition-colors hover:text-[var(--accent)]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                              <h3 className="font-serif text-lg font-medium text-[var(--ink)]">
                                {rev.title}
                              </h3>
                              <p className="text-sm leading-relaxed text-[var(--ink-muted)] whitespace-pre-line">
                                {rev.content}
                              </p>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {tab === "account" && (
            <motion.div
              key="account"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 gap-8 lg:grid-cols-12"
            >
              <div className="space-y-5 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-6 lg:col-span-7">
                <h2 className="font-display text-xl font-semibold tracking-tight text-[var(--ink)]">
                  Account details
                </h2>

                <form onSubmit={handleSaveDisplayName} className="space-y-4">
                  <div>
                    <label
                      htmlFor="profile-display-name"
                      className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                    >
                      Display name
                    </label>
                    <input
                      id="profile-display-name"
                      type="text"
                      value={displayNameDraft}
                      onChange={(e) => setDisplayNameDraft(e.target.value)}
                      className="h-10 w-full rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink-muted)] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <p className="mb-1 text-xs font-medium text-[var(--ink-muted)]">Username</p>
                      <p className="rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--ink)] font-mono">
                        @{session.username}
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-medium text-[var(--ink-muted)]">Email</p>
                      <p className="truncate rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--ink)]">
                        {session.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="submit"
                      className="inline-flex h-10 cursor-pointer items-center rounded-md bg-[var(--ink)] px-5 text-xs font-medium text-[var(--canvas)] hover:opacity-88"
                    >
                      Save display name
                    </button>
                    {nameFeedback && (
                      <span className="text-xs text-[var(--accent)]">{nameFeedback}</span>
                    )}
                  </div>
                </form>

                <div className="border-t border-[var(--hairline)] pt-5 space-y-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-semibold text-[var(--ink)]">
                      Sign-in methods &amp; password
                    </h3>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {session.hasGoogle ? "Google connected" : "Google not connected"}
                      {" · "}
                      {session.hasPassword ? "Password set" : "No password set yet"}
                    </p>
                  </div>

                  <form onSubmit={handleSavePassword} className="space-y-3">
                    {session.hasPassword && (
                      <div>
                        <label
                          htmlFor="profile-current-password"
                          className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                        >
                          Current password
                        </label>
                        <input
                          id="profile-current-password"
                          type="password"
                          required
                          autoComplete="current-password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          className="h-10 w-full rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink-muted)] focus:outline-none"
                        />
                      </div>
                    )}
                    <div>
                      <label
                        htmlFor="profile-new-password"
                        className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                      >
                        {session.hasPassword ? "New password" : "Add a password for email login"}
                      </label>
                      <input
                        id="profile-new-password"
                        type="password"
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        className="h-10 w-full rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink-muted)] focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={savingPassword}
                        className="inline-flex h-10 cursor-pointer items-center rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-5 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink-muted)] disabled:opacity-50"
                      >
                        {session.hasPassword ? "Update password" : "Set password"}
                      </button>
                      {passwordFeedback && (
                        <span className="text-xs text-[var(--accent)]">{passwordFeedback}</span>
                      )}
                    </div>
                  </form>
                </div>
              </div>

              <div className="space-y-5 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-6 lg:col-span-5">
                <div className="space-y-1.5">
                  <h2 className="font-display text-xl font-semibold tracking-tight text-[var(--ink)]">
                    Your data
                  </h2>
                  <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                    Export a copy of your watchlist and reviews, or reset your account lists.
                  </p>
                </div>

                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={handleExport}
                    className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-4 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink-muted)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export my data</span>
                  </button>

                  {!confirmClear ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-4 text-xs font-medium text-[var(--accent)] transition-colors hover:border-[var(--accent)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Clear watchlist &amp; reviews</span>
                    </button>
                  ) : (
                    <div className="rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/10 p-3 space-y-2.5">
                      <p className="text-xs text-[var(--ink)]">
                        Remove all saved watchlist items and personal reviews for this account?
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleClearData}
                          className="h-8 cursor-pointer rounded-md bg-[var(--accent)] px-3 text-xs font-medium text-white"
                        >
                          Yes, clear data
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClear(false)}
                          className="h-8 cursor-pointer rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
