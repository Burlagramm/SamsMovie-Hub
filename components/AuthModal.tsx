"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, X } from "lucide-react";
import { logInDemoUser, signUpDemoUser } from "@/lib/auth";
import { useAppContext } from "./AppProvider";

export function AuthModal() {
  const {
    isAuthOpen,
    closeAuth,
    authMode,
    setAuthMode,
    refreshAuth,
    pendingWatchlistMovie,
    completePendingWatchlist,
  } = useAppContext();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setError((prev) => (prev === null ? prev : null));
    setPassword((prev) => (prev === "" ? prev : ""));
  }, [authMode, isAuthOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (authMode === "signup") {
        const res = await signUpDemoUser({ username, email, password });
        if (!res.ok) {
          setError(res.error);
          return;
        }
      } else {
        const res = await logInDemoUser({ identifier, password });
        if (!res.ok) {
          setError(res.error);
          return;
        }
      }
      refreshAuth();
      completePendingWatchlist();
      setUsername("");
      setEmail("");
      setIdentifier("");
      setPassword("");
      closeAuth();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isAuthOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={closeAuth}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 py-10"
          role="dialog"
          aria-modal="true"
          aria-label={authMode === "signup" ? "Sign up" : "Log in"}
        >
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-xl border border-[var(--hairline)] bg-[var(--surface)] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[var(--hairline)] px-6 py-5">
              <div>
                <h2 className="font-display text-xl font-semibold tracking-tight text-[var(--ink)]">
                  {authMode === "signup" ? "Create account" : "Welcome back"}
                </h2>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  Sign in to save your watchlist and personal reviews.
                </p>
              </div>
              <button
                type="button"
                onClick={closeAuth}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                aria-label="Close authentication modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {pendingWatchlistMovie && (
              <div className="mx-6 mt-4 rounded-lg border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-3.5 py-2.5 text-xs text-[var(--ink)]">
                Sign in or create an account to save{" "}
                <span className="font-semibold">{pendingWatchlistMovie.title}</span> to your
                watchlist.
              </div>
            )}

            <div className="px-6 pt-5">
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--hairline)] bg-[var(--canvas)] p-1">
                <button
                  type="button"
                  onClick={() => setAuthMode("login")}
                  className={`rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
                    authMode === "login"
                      ? "bg-[var(--ink)] text-[var(--canvas)]"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode("signup")}
                  className={`rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
                    authMode === "signup"
                      ? "bg-[var(--ink)] text-[var(--canvas)]"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  Sign up
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
              {authMode === "signup" ? (
                <>
                  <div>
                    <label
                      htmlFor="auth-username"
                      className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                    >
                      Username
                    </label>
                    <input
                      id="auth-username"
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. sam_viewer"
                      className="h-10 w-full rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink-muted)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="auth-email"
                      className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                    >
                      Email
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="h-10 w-full rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink-muted)] focus:outline-none"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label
                    htmlFor="auth-identifier"
                    className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                  >
                    Email or username
                  </label>
                  <input
                    id="auth-identifier"
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@example.com"
                    className="h-10 w-full rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink-muted)] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-xs font-medium text-[var(--ink-muted)]"
                >
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={authMode === "signup" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="h-10 w-full rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--ink-muted)] focus:outline-none"
                />
              </div>

              {error && (
                <p className="rounded-md border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-3 py-2 text-xs text-[var(--accent)]" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[var(--ink)] px-4 text-sm font-medium text-[var(--canvas)] transition-opacity hover:opacity-88 disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{authMode === "signup" ? "Create account" : "Log in"}</span>
              </button>

              <p className="text-center text-xs text-[var(--ink-muted)]">
                Keep your watchlist and ratings organized in one place.
              </p>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
