"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getCurrentSession, logOutDemoUser, type AuthSession } from "@/lib/auth";
import { getStoredTheme, setStoredTheme } from "@/lib/storage";

type Theme = "light" | "dark";

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (next: Theme) => void;
  openSearch: () => void;
  closeSearch: () => void;
  isSearchOpen: boolean;
  session: AuthSession | null;
  openAuth: (mode?: "login" | "signup") => void;
  closeAuth: () => void;
  isAuthOpen: boolean;
  authMode: "login" | "signup";
  setAuthMode: (mode: "login" | "signup") => void;
  logOut: () => void;
  refreshAuth: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");

  const refreshAuth = useCallback(() => {
    const next = getCurrentSession();
    setSession((prev) => {
      if (!prev && !next) return prev;
      if (prev && next && prev.id === next.id && prev.username === next.username && prev.email === next.email) {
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
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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

  const closeAuth = useCallback(() => setIsAuthOpen(false), []);

  const logOut = useCallback(() => {
    logOutDemoUser();
    setSession(null);
  }, []);

  const value = useMemo(
    () => ({
      theme,
      toggleTheme,
      setTheme,
      openSearch,
      closeSearch,
      isSearchOpen,
      session,
      openAuth,
      closeAuth,
      isAuthOpen,
      authMode,
      setAuthMode,
      logOut,
      refreshAuth,
    }),
    [
      theme,
      toggleTheme,
      setTheme,
      openSearch,
      closeSearch,
      isSearchOpen,
      session,
      openAuth,
      closeAuth,
      isAuthOpen,
      authMode,
      logOut,
      refreshAuth,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppContext() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useAppContext must be used inside AppProvider");
  return ctx;
}
