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
import { getCurrentSession, logOutDemoUser, type AuthSession } from "@/lib/auth";
import {
  addToWatchlist,
  getStoredTheme,
  setStoredTheme,
  toggleWatchlist,
} from "@/lib/storage";
import type { Movie } from "@/lib/types";
import { auth, firebaseLogOut, signInWithGoogle } from "../src/lib/firebase.ts";

type Theme = "light" | "dark";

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
  signInGoogle: () => Promise<FirebaseUser>;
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

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseAuthReady, setFirebaseAuthReady] = useState(false);
  const firebaseUserRef = useRef<FirebaseUser | null>(null);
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

  const toFirebaseSession = useCallback((user: FirebaseUser): AuthSession => {
    const email = user.email ?? "";
    const fallbackName = email ? email.split("@")[0] : "Member";
    const displayName = user.displayName || fallbackName;
    return {
      id: user.uid,
      username: fallbackName,
      displayName,
      email,
    };
  }, []);

  const refreshAuth = useCallback(() => {
    const fbUser = firebaseUserRef.current;
    const next = fbUser ? toFirebaseSession(fbUser) : getCurrentSession();
    setSession((prev) => {
      if (!prev && !next) return prev;
      if (
        prev &&
        next &&
        prev.id === next.id &&
        prev.username === next.username &&
        prev.displayName === next.displayName &&
        prev.email === next.email
      ) {
        return prev;
      }
      return next;
    });
  }, [toFirebaseSession]);

  useEffect(() => {
    const initial = getStoredTheme();
    setThemeState((prev) => (prev === initial ? prev : initial));
    document.documentElement.classList.toggle("dark", initial === "dark");
    refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      firebaseUserRef.current = user;
      setFirebaseUser(user);
      setFirebaseAuthReady(true);
      refreshAuth();
    });
    return () => unsubscribe();
  }, [refreshAuth]);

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
    // Clear pending item when the user manually closes the modal without signing in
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
      const current = firebaseUserRef.current ?? getCurrentSession();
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

  const signInGoogle = useCallback(async (): Promise<FirebaseUser> => {
    const credential = await signInWithGoogle();
    firebaseUserRef.current = credential.user;
    setFirebaseUser(credential.user);
    setFirebaseAuthReady(true);
    refreshAuth();
    return credential.user;
  }, [refreshAuth]);

  const logOut = useCallback(() => {
    logOutDemoUser();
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
