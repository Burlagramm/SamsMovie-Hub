"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { onAuthStateChanged, type User as FirebaseUser } from "firebase/auth";
import {
  AuthApiError,
  getCurrentSession,
  logOutDemoUser,
  normalizeEmail,
  setActiveSession,
  type AuthSession,
} from "@/lib/auth";
import {
  addToWatchlist,
  getStoredTheme,
  migrateLegacyEmailAccount,
  setStoredTheme,
  toggleWatchlist,
} from "@/lib/storage";
import type { Movie } from "@/lib/types";
import {
  auth,
  authFetch,
  firebaseLogOut,
  setMemorySessionToken,
  signInWithGoogle,
} from "../src/lib/firebase.ts";

type Theme = "light" | "dark";

interface ApiPublicUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  username: string;
  hasPassword: boolean;
  hasGoogle: boolean;
}

export interface WatchlistToastData {
  id: number;
  kind: "added" | "removed" | "info";
  title: string;
  description?: string;
  movieTitle?: string;
  posterUrl?: string | null;
  actionLabel?: string;
  actionHref?: string;
}

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (next: Theme) => void;
  openSearch: () => void;
  closeSearch: () => void;
  isSearchOpen: boolean;
  session: AuthSession | null;
  firebaseUser: FirebaseUser | null;
  firebaseAuthReady: boolean;
  signInGoogle: () => Promise<AuthSession>;
  signInEmail: (input: { email: string; password: string }) => Promise<AuthSession>;
  signUpEmail: (input: {
    displayName: string;
    email: string;
    password: string;
  }) => Promise<AuthSession>;
  applyServerUser: (user: ApiPublicUser, sessionToken?: string | null) => AuthSession;
  openAuth: (mode?: "login" | "signup") => void;
  closeAuth: () => void;
  isAuthOpen: boolean;
  authMode: "login" | "signup";
  setAuthMode: (mode: "login" | "signup") => void;
  logOut: () => void;
  refreshAuth: () => void;
  pendingWatchlistMovie: Movie | null;
  clearPendingWatchlist: () => void;
  requestToggleWatchlist: (movie: Movie) => boolean;
  completePendingWatchlist: () => void;
  toast: WatchlistToastData | null;
  showToast: (data: Omit<WatchlistToastData, "id">) => void;
  dismissToast: () => void;
  pauseToast: () => void;
  resumeToast: () => void;
}

const TOAST_AUTO_DISMISS_MS = 4800;

const ThemeContext = createContext<ThemeContextValue | null>(null);

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function toAuthSession(user: ApiPublicUser): AuthSession {
  const email = normalizeEmail(user.email);
  return {
    id: user.uid,
    username: user.username || (email ? email.split("@")[0] : "member"),
    displayName: user.displayName || user.username || "Member",
    email,
    hasPassword: user.hasPassword,
    hasGoogle: user.hasGoogle,
    provider: "unified",
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseAuthReady, setFirebaseAuthReady] = useState(false);
  const firebaseUserRef = useRef<FirebaseUser | null>(null);
  const sessionRef = useRef<AuthSession | null>(null);
  const syncingGoogleUidRef = useRef<string | null>(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [pendingWatchlistMovie, setPendingWatchlistMovie] = useState<Movie | null>(null);
  const pendingMovieRef = useRef<Movie | null>(null);

  const [toast, setToast] = useState<WatchlistToastData | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastPausedRef = useRef(false);

  const clearToastTimer = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }, []);

  const dismissToast = useCallback(() => {
    clearToastTimer();
    setToast(null);
  }, [clearToastTimer]);

  const scheduleToastDismiss = useCallback(() => {
    clearToastTimer();
    if (toastPausedRef.current) return;
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, TOAST_AUTO_DISMISS_MS);
  }, [clearToastTimer]);

  const showToast = useCallback(
    (data: Omit<WatchlistToastData, "id">) => {
      toastPausedRef.current = false;
      setToast({ ...data, id: Date.now() });
      scheduleToastDismiss();
    },
    [scheduleToastDismiss]
  );

  const pauseToast = useCallback(() => {
    toastPausedRef.current = true;
    clearToastTimer();
  }, [clearToastTimer]);

  const resumeToast = useCallback(() => {
    toastPausedRef.current = false;
    if (toast) {
      scheduleToastDismiss();
    }
  }, [toast, scheduleToastDismiss]);

  useEffect(() => {
    return () => clearToastTimer();
  }, [clearToastTimer]);

  const applyServerUser = useCallback(
    (user: ApiPublicUser, sessionToken?: string | null): AuthSession => {
      if (sessionToken !== undefined) {
        setMemorySessionToken(sessionToken);
      }
      const nextSession = toAuthSession(user);
      setActiveSession(nextSession);
      if (nextSession.email) {
        migrateLegacyEmailAccount(nextSession.id, nextSession.email);
      }
      sessionRef.current = nextSession;
      setSession(nextSession);
      return nextSession;
    },
    [],
  );

  const syncGoogleTokenWithServer = useCallback(
    async (user: FirebaseUser): Promise<{ session: AuthSession; linkedExisting: boolean }> => {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/auth/google-sync", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "X-Requested-With": "samsmovie",
        },
        credentials: "include",
      });
      const data = await parseJsonSafe<{
        user?: ApiPublicUser;
        sessionToken?: string;
        linkedExisting?: boolean;
        error?: string;
      }>(res);

      if (!res.ok || !data?.user) {
        throw new AuthApiError(
          data?.error || "Could not complete Google sign-in.",
          "GOOGLE_SYNC_FAILED",
          res.status || 500,
        );
      }

      const nextSession = applyServerUser(data.user, data.sessionToken ?? null);
      return { session: nextSession, linkedExisting: Boolean(data.linkedExisting) };
    },
    [applyServerUser],
  );

  const refreshAuth = useCallback(() => {
    const next = getCurrentSession();
    sessionRef.current = next;
    setSession((prev) => {
      if (!prev && !next) return prev;
      if (
        prev &&
        next &&
        prev.id === next.id &&
        prev.username === next.username &&
        prev.displayName === next.displayName &&
        prev.email === next.email &&
        prev.hasPassword === next.hasPassword &&
        prev.hasGoogle === next.hasGoogle
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const initial = getStoredTheme();
    setThemeState((prev) => (prev === initial ? prev : initial));
    document.documentElement.classList.toggle("dark", initial === "dark");
    refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    let active = true;
    let firebaseResolved = false;
    let serverResolved = false;

    const markReady = () => {
      if (active && firebaseResolved && serverResolved) {
        setFirebaseAuthReady(true);
      }
    };

    // 1. Restore any existing unified email/password or Google cookie session.
    fetch("/api/auth/me", { credentials: "include" })
      .then((res) => parseJsonSafe<{ user?: ApiPublicUser | null }>(res))
      .then((data) => {
        if (!active) return;
        if (data?.user && !sessionRef.current) {
          applyServerUser(data.user);
        }
      })
      .catch(() => {
        // Ignore network errors during initial passive check
      })
      .finally(() => {
        serverResolved = true;
        markReady();
      });

    // 2. Sync active Firebase Google user into the same unified Cloud SQL account row.
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      firebaseUserRef.current = user;
      setFirebaseUser(user);

      if (user) {
        if (syncingGoogleUidRef.current !== user.uid) {
          syncingGoogleUidRef.current = user.uid;
          try {
            const { linkedExisting } = await syncGoogleTokenWithServer(user);
            if (active && linkedExisting) {
              showToast({
                kind: "info",
                title: "Account linked",
                description: "Google sign-in is now linked to your existing email account.",
              });
            }
          } catch (err) {
            console.error("Google account sync failed:", err);
          } finally {
            syncingGoogleUidRef.current = null;
          }
        }
      }
      firebaseResolved = true;
      markReady();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [applyServerUser, showToast, syncGoogleTokenWithServer]);

  useEffect(() => {
    const onAuth = () => refreshAuth();
    window.addEventListener("samsmovie:auth", onAuth);
    window.addEventListener("storage", onAuth);
    return () => {
      window.removeEventListener("samsmovie:auth", onAuth);
      window.removeEventListener("storage", onAuth);
    };
  }, [refreshAuth]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setIsSearchOpen(false);
        setIsAuthOpen(false);
        dismissToast();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dismissToast]);

  const setTheme = useCallback((next: Theme) => {
    setThemeState((prev) => (prev === next ? prev : next));
    setStoredTheme(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      setStoredTheme(next);
      return next;
    });
  }, []);

  const openSearch = useCallback(() => setIsSearchOpen(true), []);
  const closeSearch = useCallback(() => setIsSearchOpen(false), []);

  const openAuth = useCallback((mode: "login" | "signup" = "login") => {
    setAuthMode(mode);
    setIsAuthOpen(true);
  }, []);

  const clearPendingWatchlist = useCallback(() => {
    pendingMovieRef.current = null;
    setPendingWatchlistMovie(null);
  }, []);

  const closeAuth = useCallback(() => {
    setIsAuthOpen(false);
    pendingMovieRef.current = null;
    setPendingWatchlistMovie(null);
  }, []);

  const showAddedToast = useCallback(
    (movie: Movie, prefix = "Added to Watchlist") => {
      showToast({
        kind: "added",
        title: prefix,
        description: movie.title,
        movieTitle: movie.title,
        posterUrl: movie.posterUrl || movie.backdropUrl,
        actionLabel: "Go to Watchlist",
        actionHref: "/watchlist",
      });
    },
    [showToast]
  );

  const requestToggleWatchlist = useCallback(
    (movie: Movie): boolean => {
      const current = sessionRef.current ?? getCurrentSession();
      if (!current) {
        pendingMovieRef.current = movie;
        setPendingWatchlistMovie(movie);
        setAuthMode("login");
        setIsAuthOpen(true);
        return false;
      }

      const nowSaved = toggleWatchlist(movie);
      if (nowSaved) {
        showAddedToast(movie);
      } else {
        showToast({
          kind: "removed",
          title: "Removed from Watchlist",
          description: movie.title,
          movieTitle: movie.title,
        });
      }
      return nowSaved;
    },
    [showAddedToast, showToast]
  );

  const completePendingWatchlist = useCallback(() => {
    const pending = pendingMovieRef.current;
    if (!pending) return;
    pendingMovieRef.current = null;
    setPendingWatchlistMovie(null);

    const { added } = addToWatchlist(pending);
    showAddedToast(pending, added ? "Added to Watchlist" : "Already in Watchlist");
  }, [showAddedToast]);

  const signInGoogle = useCallback(async (): Promise<AuthSession> => {
    const credential = await signInWithGoogle();
    firebaseUserRef.current = credential.user;
    setFirebaseUser(credential.user);
    syncingGoogleUidRef.current = credential.user.uid;
    try {
      const { session: synced, linkedExisting } = await syncGoogleTokenWithServer(credential.user);
      setFirebaseAuthReady(true);
      if (linkedExisting) {
        showToast({
          kind: "info",
          title: "Account linked",
          description: "Google sign-in is now linked to your existing email account.",
        });
      }
      return synced;
    } finally {
      syncingGoogleUidRef.current = null;
    }
  }, [showToast, syncGoogleTokenWithServer]);

  const signInEmail = useCallback(
    async (input: { email: string; password: string }): Promise<AuthSession> => {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "samsmovie",
        },
        credentials: "include",
        body: JSON.stringify({
          email: normalizeEmail(input.email),
          password: input.password,
        }),
      });
      const data = await parseJsonSafe<{
        user?: ApiPublicUser;
        sessionToken?: string;
        code?: string;
        error?: string;
      }>(res);

      if (!res.ok || !data?.user) {
        throw new AuthApiError(
          data?.error || "Incorrect email or password.",
          data?.code || "INVALID_CREDENTIALS",
          res.status || 401,
        );
      }

      const nextSession = applyServerUser(data.user, data.sessionToken ?? null);
      setFirebaseAuthReady(true);
      return nextSession;
    },
    [applyServerUser],
  );

  const signUpEmail = useCallback(
    async (input: {
      displayName: string;
      email: string;
      password: string;
    }): Promise<AuthSession> => {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "samsmovie",
        },
        credentials: "include",
        body: JSON.stringify({
          displayName: input.displayName.trim(),
          email: normalizeEmail(input.email),
          password: input.password,
        }),
      });
      const data = await parseJsonSafe<{
        user?: ApiPublicUser;
        sessionToken?: string;
        code?: string;
        error?: string;
      }>(res);

      if (!res.ok || !data?.user) {
        throw new AuthApiError(
          data?.error || "Could not create your account.",
          data?.code || "SIGNUP_FAILED",
          res.status || 400,
        );
      }

      const nextSession = applyServerUser(data.user, data.sessionToken ?? null);
      setFirebaseAuthReady(true);
      return nextSession;
    },
    [applyServerUser],
  );

  const logOut = useCallback(() => {
    authFetch("/api/auth/logout", { method: "POST" }).catch(() => {
      // Ignore logout network error
    });
    setMemorySessionToken(null);
    logOutDemoUser();
    sessionRef.current = null;
    if (firebaseUserRef.current) {
      firebaseLogOut().catch((err) => {
        console.error("Sign out error:", err);
      });
      firebaseUserRef.current = null;
      setFirebaseUser(null);
    }
    setSession(null);
    showToast({
      kind: "info",
      title: "Signed out",
      description: "See you next time.",
    });
  }, [showToast]);

  const value = useMemo(
    () => ({
      theme,
      toggleTheme,
      setTheme,
      openSearch,
      closeSearch,
      isSearchOpen,
      session,
      firebaseUser,
      firebaseAuthReady,
      signInGoogle,
      signInEmail,
      signUpEmail,
      applyServerUser,
      openAuth,
      closeAuth,
      isAuthOpen,
      authMode,
      setAuthMode,
      logOut,
      refreshAuth,
      pendingWatchlistMovie,
      clearPendingWatchlist,
      requestToggleWatchlist,
      completePendingWatchlist,
      toast,
      showToast,
      dismissToast,
      pauseToast,
      resumeToast,
    }),
    [
      theme,
      toggleTheme,
      setTheme,
      openSearch,
      closeSearch,
      isSearchOpen,
      session,
      firebaseUser,
      firebaseAuthReady,
      signInGoogle,
      signInEmail,
      signUpEmail,
      applyServerUser,
      openAuth,
      closeAuth,
      isAuthOpen,
      authMode,
      logOut,
      refreshAuth,
      pendingWatchlistMovie,
      clearPendingWatchlist,
      requestToggleWatchlist,
      completePendingWatchlist,
      toast,
      showToast,
      dismissToast,
      pauseToast,
      resumeToast,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppContext() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useAppContext must be used inside AppProvider");
  return ctx;
}
