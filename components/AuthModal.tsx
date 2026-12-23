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
    signInGoogle,
    pendingWatchlistMovie,
    completePendingWatchlist,
  } = useAppContext();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      await signInGoogle();
      completePendingWatchlist();
      closeAuth();
    } catch (err) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        return;
      }
      setError("Could not complete Google sign-in. Please try again.");
    } finally {
      setGoogleLoading(false);
    }
  };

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
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || submitting}
                className="inline-flex h-10 w-full items-center justify-center gap-2.5 rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-4 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink-muted)] disabled:opacity-50 cursor-pointer"
              >
                {googleLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3.01h3.88c2.27-2.09 3.58-5.17 3.58-8.84Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.1A12 12 0 0 0 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29v-3.1H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.39l4.01-3.1Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4.01 3.1C6.23 6.87 8.88 4.76 12 4.76Z"
                    />
                  </svg>
                )}
                <span>Continue with Google</span>
              </button>

              <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                <span className="h-px flex-1 bg-[var(--hairline)]" />
                <span>or</span>
                <span className="h-px flex-1 bg-[var(--hairline)]" />
              </div>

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
