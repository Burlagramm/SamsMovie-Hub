"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BookmarkCheck, BookmarkMinus, X } from "lucide-react";
import { useAppContext } from "./AppProvider";

export function WatchlistToast() {
  const { toast, dismissToast, pauseToast, resumeToast } = useAppContext();

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-end sm:left-auto sm:right-6 sm:bottom-6 sm:w-[360px]"
    >
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onMouseEnter={pauseToast}
            onMouseLeave={resumeToast}
            onFocusCapture={pauseToast}
            onBlurCapture={resumeToast}
            role="status"
            className="pointer-events-auto w-full overflow-hidden rounded-xl border border-[var(--hairline)] bg-[var(--surface)] shadow-2xl"
          >
            <div className="flex items-start gap-3.5 p-4">
              {toast.posterUrl ? (
                <img
                  src={toast.posterUrl}
                  alt={toast.movieTitle || toast.title}
                  referrerPolicy="no-referrer"
                  className="h-14 w-10 shrink-0 rounded object-cover border border-[var(--hairline)]"
                />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)]/12 text-[var(--accent)]">
                  {toast.kind === "removed" ? (
                    <BookmarkMinus className="h-4 w-4" />
                  ) : (
                    <BookmarkCheck className="h-4 w-4" />
                  )}
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-display text-sm font-semibold text-[var(--ink)]">
                  {toast.title}
                </p>
                {toast.description && (
                  <p className="line-clamp-1 text-xs text-[var(--ink-muted)]">
                    {toast.description}
                  </p>
                )}

                {toast.actionHref && toast.actionLabel && (
                  <div className="pt-1.5">
                    <Link
                      href={toast.actionHref}
                      onClick={dismissToast}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--accent)] px-3 text-xs font-medium text-white transition-opacity hover:opacity-90 whitespace-nowrap"
                    >
                      <span>{toast.actionLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={dismissToast}
                aria-label="Dismiss notification"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
