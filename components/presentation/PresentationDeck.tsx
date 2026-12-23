"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  LayoutList,
  Presentation,
  Printer,
} from "lucide-react";
import {
  AuthSequenceUml,
  BackendComponentUml,
  ChatSequenceUml,
  DatabaseClassUml,
  FrontendTreeDiagram,
} from "./UmlDiagrams";

interface SlideMeta {
  index: number;
  num: string;
  chapter: string;
  shortTitle: string;
  title: string;
  deck: string;
}

const SLIDES: SlideMeta[] = [
  {
    index: 0,
    num: "01",
    chapter: "Overview",
    shortTitle: "Overview",
    title: "SamsMovie Hub",
    deck: "A curated cinema archive, credit-aware discovery engine, and multi-persona AI conversation platform built on Next.js 15, Cloud SQL PostgreSQL, and Gemini.",
  },
  {
    index: 1,
    num: "02",
    chapter: "UI System",
    shortTitle: "UI System",
    title: "Editorial Cinema Design Language",
    deck: "High-contrast dual-theme tokens, restrained 60-30-10 color allocation, and typographic hierarchy tuned for long browsing and reading sessions.",
  },
  {
    index: 2,
    num: "03",
    chapter: "UX Flows",
    shortTitle: "UX Flows",
    title: "Navigation, Search & Account Cooperation",
    deck: "Core user journeys designed to eliminate dead ends across Back navigation, actor/director credit search, and dual sign-in methods.",
  },
  {
    index: 3,
    num: "04",
    chapter: "Frontend",
    shortTitle: "Frontend",
    title: "App Router Component Architecture",
    deck: "Modular React 19 client surfaces orchestrated by a single context provider, compositor-only motion, and resilient JSON response handling.",
  },
  {
    index: 4,
    num: "05",
    chapter: "Backend UML",
    shortTitle: "Backend UML",
    title: "UML Component Diagram — Service Architecture",
    deck: "Strict boundary separation between the browser SPA, Next.js API route handlers, security/data layers, and external cloud providers.",
  },
  {
    index: 5,
    num: "06",
    chapter: "Auth UML",
    shortTitle: "Auth UML",
    title: "UML Sequence Diagram — Unified Auth Flow",
    deck: "Case-insensitive email reconciliation ensures Google OAuth and email/password credentials always resolve to one canonical user record.",
  },
  {
    index: 6,
    num: "07",
    chapter: "Chat UML",
    shortTitle: "Chat UML",
    title: "UML Sequence Diagram — Cinema Chat Turn",
    deck: "End-to-end request lifecycle verifying identity, enforcing thread ownership, replaying history to Gemini, and committing atomically.",
  },
  {
    index: 7,
    num: "08",
    chapter: "Database UML",
    shortTitle: "Database UML",
    title: "UML Class & ER Diagram — Cloud SQL Schema",
    deck: "Four normalized PostgreSQL tables managed with Drizzle ORM, unique email and Google UID indexes, and cascading foreign keys.",
  },
  {
    index: 8,
    num: "09",
    chapter: "API & Security",
    shortTitle: "API & Security",
    title: "Endpoint Surface & Verified Safeguards",
    deck: "Complete inventory of 15 route files (19 HTTP handlers) paired with server-side credential hashing, CSRF protection, and rate limits.",
  },
  {
    index: 9,
    num: "10",
    chapter: "Delivery",
    shortTitle: "Delivery",
    title: "Build Pipeline, Testing & Verification",
    deck: "Standalone Cloud Run packaging, automated node:test suites across core logic, TypeScript static checks, and browser verification.",
  },
];

const API_INVENTORY = [
  { group: "Auth", method: "POST", path: "/api/auth/signup", auth: "Public", purpose: "Email/password creation with Google collision check (409)" },
  { group: "Auth", method: "POST", path: "/api/auth/login", auth: "Public", purpose: "scrypt verification + Google-only guidance (401)" },
  { group: "Auth", method: "POST", path: "/api/auth/google-sync", auth: "Firebase JWT", purpose: "Reconcile verified Google email onto single user row" },
  { group: "Auth", method: "GET", path: "/api/auth/me", auth: "Cookie / Bearer", purpose: "Restore active unified session profile" },
  { group: "Auth", method: "POST", path: "/api/auth/logout", auth: "Cookie / Bearer", purpose: "Delete server session hash and clear cookie" },
  { group: "Auth", method: "POST", path: "/api/auth/set-password", auth: "Required", purpose: "Add or rotate password on unified account" },
  { group: "Auth", method: "PATCH", path: "/api/auth/profile", auth: "Required", purpose: "Persist display name in Cloud SQL users table" },
  { group: "Chat", method: "GET / POST", path: "/api/chat/threads", auth: "Required", purpose: "List owned threads or start new persona conversation" },
  { group: "Chat", method: "GET / PATCH / DELETE", path: "/api/chat/threads/[id]", auth: "Owner only", purpose: "Load history, update role/model, or delete thread" },
  { group: "Chat", method: "POST", path: "/api/chat/threads/[id]/messages", auth: "Owner only", purpose: "Gemini reply + atomic DB message insert & auto-title" },
  { group: "Catalog", method: "GET", path: "/api/tmdb/discover", auth: "Public", purpose: "Trending, top-rated, movie & TV catalog feeds" },
  { group: "Catalog", method: "GET", path: "/api/tmdb/search", auth: "Public", purpose: "Tier 1 title/meta + Tier 2 actor/director credits" },
  { group: "Catalog", method: "GET", path: "/api/tmdb/movie/[id]", auth: "Public", purpose: "Full film/series metadata, cast & crew credits" },
  { group: "Catalog", method: "GET / POST", path: "/api/recommendations", auth: "Public", purpose: "Genre-weighted candidate ranking excluding watched" },
  { group: "Catalog", method: "GET", path: "/api/news", auth: "Public", purpose: "Curated cinema news RSS aggregation" },
];

function SlideBody({ index }: { index: number }) {
  switch (index) {
    case 0:
      return (
        <div className="space-y-10">
          <div className="grid grid-cols-1 gap-8 border-y border-[var(--hairline)] py-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <p className="text-xs font-medium uppercase tracking-widest text-[var(--accent)]">
                Project Thesis
              </p>
              <p className="max-w-2xl font-serif text-2xl leading-relaxed text-[var(--ink)] md:text-3xl italic">
                “Combine editorial film curation with reliable full-stack engineering: fast credit-aware discovery, unified accounts, and persistent AI cinema conversations.”
              </p>
            </div>
            <div className="space-y-3 lg:col-span-5 lg:border-l lg:border-[var(--hairline)] lg:pl-8">
              <p className="text-xs font-medium uppercase tracking-widest text-[var(--ink-muted)]">
                Core Stack
              </p>
              <dl className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-4 border-b border-[var(--hairline)] pb-2">
                  <dt className="text-[var(--ink-muted)]">Frontend</dt>
                  <dd className="font-mono text-xs text-[var(--ink)]">Next.js 15 · React 19 · Tailwind 4</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-[var(--hairline)] pb-2">
                  <dt className="text-[var(--ink-muted)]">Motion &amp; 3D</dt>
                  <dd className="font-mono text-xs text-[var(--ink)]">Framer Motion 12 · Three.js</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-[var(--hairline)] pb-2">
                  <dt className="text-[var(--ink-muted)]">Backend &amp; AI</dt>
                  <dd className="font-mono text-xs text-[var(--ink)]">Route Handlers · @google/genai</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-[var(--hairline)] pb-2">
                  <dt className="text-[var(--ink-muted)]">Auth</dt>
                  <dd className="font-mono text-xs text-[var(--ink)]">Firebase Google + scrypt DB</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[var(--ink-muted)]">Database</dt>
                  <dd className="font-mono text-xs text-[var(--ink)]">Cloud SQL PostgreSQL · Drizzle</dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
            {[
              { value: "12", label: "App Routes", sub: "Home, Explore, Chat & Deck" },
              { value: "19", label: "API Handlers", sub: "Across 15 route files" },
              { value: "4", label: "SQL Tables", sub: "Normalized w/ FK cascade" },
              { value: "27", label: "Unit Tests", sub: "node:test across 5 suites" },
            ].map((stat) => (
              <div key={stat.label} className="space-y-1">
                <p className="font-mono text-4xl font-medium tabular-nums text-[var(--ink)]">
                  {stat.value}
                </p>
                <p className="text-sm font-medium text-[var(--ink)]">{stat.label}</p>
                <p className="text-xs text-[var(--ink-muted)]">{stat.sub}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[var(--ink-muted)]">
            <span>Architecture Presentation</span>
            <span aria-hidden="true">·</span>
            <span>UI / UX / Frontend / Backend / Database</span>
            <span aria-hidden="true">·</span>
            <span>Use arrow keys or chapter bar to navigate</span>
          </div>
        </div>
      );

    case 1:
      return (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <div className="space-y-3">
              <h3 className="font-display text-lg font-semibold text-[var(--ink)]">
                01. Dual-Theme 60-30-10 Palette
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
                Semantic CSS variables power synchronized dark and light modes with zero contrast inversions.
                An accent budget under 10% concentrates crimson strictly on active rules, ratings, and focus states.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { name: "Canvas (Dark)", hex: "#070709", role: "60% field", bg: "#070709", fg: "#f4f3ee" },
                { name: "Surface (Dark)", hex: "#111116", role: "30% panels", bg: "#111116", fg: "#f4f3ee" },
                { name: "Canvas (Light)", hex: "#F6F5F0", role: "60% paper", bg: "#f6f5f0", fg: "#0c0c0f" },
                { name: "Ink (Light)", hex: "#0C0C0F", role: "Primary type", bg: "#0c0c0f", fg: "#f4f3ee" },
                { name: "Hairline", hex: "#23232B", role: "1px rules", bg: "#23232b", fg: "#f4f3ee" },
                { name: "Cinema Accent", hex: "#EF4B41", role: "10% signal", bg: "#ef4b41", fg: "#ffffff" },
              ].map((sw) => (
                <div
                  key={sw.name}
                  className="overflow-hidden rounded-md border border-[var(--hairline)] bg-[var(--surface)]"
                >
                  <div
                    className="flex h-16 items-end p-2.5 font-mono text-[11px] tabular-nums"
                    style={{ backgroundColor: sw.bg, color: sw.fg }}
                  >
                    {sw.hex}
                  </div>
                  <div className="p-2.5">
                    <p className="text-xs font-medium text-[var(--ink)]">{sw.name}</p>
                    <p className="text-[11px] text-[var(--ink-muted)]">{sw.role}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-6 lg:col-span-6 lg:border-l lg:border-[var(--hairline)] lg:pl-8">
            <div className="space-y-3">
              <h3 className="font-display text-lg font-semibold text-[var(--ink)]">
                02. Typography Pairing
              </h3>
              <div className="divide-y divide-[var(--hairline)] border-y border-[var(--hairline)]">
                <div className="py-3.5">
                  <p className="font-display text-2xl font-semibold tracking-tight text-[var(--ink)]">
                    Bricolage Grotesque
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    Display headlines, brand wordmark, and section titles
                  </p>
                </div>
                <div className="py-3.5">
                  <p className="font-serif text-2xl italic text-[var(--ink)]">
                    Cormorant Garamond
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    Pull quotes, editorial notes, and film review headlines
                  </p>
                </div>
                <div className="py-3.5">
                  <p className="font-sans text-base text-[var(--ink)]">
                    Manrope — clean, high-legibility body prose (65–75ch measure)
                  </p>
                </div>
                <div className="py-3.5">
                  <p className="font-mono text-sm tabular-nums text-[var(--ink)]">
                    IBM Plex Mono · 1958 · 8.3/10 · POST /api/auth/login
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    Tabular numerals, release years, UML stereotypes, and API paths
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-display text-lg font-semibold text-[var(--ink)]">
                03. Restraint &amp; Discipline
              </h3>
              <ul className="space-y-1.5 text-sm text-[var(--ink-muted)]">
                <li>• Zero static pill badges — metadata separates cleanly with middle dots.</li>
                <li>• Three-zone top navigation bar with single-line controls.</li>
                <li>• Single-level card elevation separated by hairline dividers and whitespace.</li>
                <li>• Pre-hydration theme script eliminates dark/light flash on load.</li>
              </ul>
            </div>
          </div>
        </div>
      );

    case 2:
      return (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          {[
            {
              num: "01",
              title: "Credit-Aware Search & Ranking",
              summary:
                "Searching a director or actor name (e.g., “Alfred” or “Brad Pitt”) queries titles, overviews, and cast/crew credits together—never showing a false “No results” state when credits exist.",
              steps: [
                "Tier 1: Direct title and metadata matches ranked first.",
                "Tier 2: Directed-by, created-by, or starring credits ordered by prominence.",
                "Card labels clarify match reason (e.g., “Directed by Alfred Hitchcock”).",
              ],
            },
            {
              num: "02",
              title: "URL-Synced Back & Explore Recovery",
              summary:
                "Search queries, category scope, genre filters, and pagination live directly in the URL query string so clicking a movie and pressing Back restores the exact view immediately.",
              steps: [
                "AbortController and request-ID guards block stale out-of-order responses.",
                "Empty states wait until a settled response completes—zero premature flashes.",
                "Clicking Explore explicitly resets filters without corrupting prior history.",
              ],
            },
            {
              num: "03",
              title: "Unified Google & Email Sign-In",
              summary:
                "Users can sign up with either Google or email/password without creating duplicate accounts or getting trapped by provider configuration errors.",
              steps: [
                "Emails normalize to lowercase before lookup and creation.",
                "Google-first emails highlight Continue with Google with one-click guidance.",
                "Signed-in users can add or rotate a password inside Profile → Account.",
              ],
            },
            {
              num: "04",
              title: "Persistent Watchlist & Cinema Chat",
              summary:
                "Guest users clicking Watchlist are prompted to sign in and their pending movie saves automatically once authenticated. Cinema Chat opens four curated personas immediately.",
              steps: [
                "Optimistic user message rendering with rollback on error.",
                "Editable system instructions and per-thread model switching.",
                "Responsive mobile conversation drawer and keyboard Enter submission.",
              ],
            },
          ].map((flow) => (
            <div
              key={flow.num}
              className="flex flex-col gap-3 rounded-lg border border-[var(--hairline)] bg-[var(--surface)] p-6"
            >
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-xs text-[var(--accent)] tabular-nums">
                  {flow.num}
                </span>
                <h3 className="font-display text-lg font-semibold text-[var(--ink)]">
                  {flow.title}
                </h3>
              </div>
              <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
                {flow.summary}
              </p>
              <ul className="mt-auto space-y-1.5 border-t border-[var(--hairline)] pt-3.5 text-xs leading-relaxed text-[var(--ink)]">
                {flow.steps.map((s) => (
                  <li key={s}>— {s}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      );

    case 3:
      return (
        <div className="space-y-6">
          <FrontendTreeDiagram />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <div className="space-y-1.5">
              <h3 className="font-display text-sm font-semibold text-[var(--ink)]">
                Client State &amp; Migration
              </h3>
              <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                AppProvider synchronizes server sessions via GET /api/auth/me and Firebase auth state. Legacy local watchlists matching a user’s email auto-merge into their canonical UID.
              </p>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-sm font-semibold text-[var(--ink)]">
                Compositor Motion &amp; 3D
              </h3>
              <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                Framer Motion animates strictly opacity and transform with reduced-motion support. CinemaField3D renders subtle ambient depth behind content without blocking interaction.
              </p>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-sm font-semibold text-[var(--ink)]">
                Defensive API Parsing
              </h3>
              <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                authFetch injects X-Requested-With headers, credentials, and in-memory Bearer tokens. parseApiJson prevents unhandled HTML error crashes on unexpected server responses.
              </p>
            </div>
          </div>
        </div>
      );

    case 4:
      return (
        <div className="space-y-5">
          <BackendComponentUml />
          <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
            <span className="font-serif italic text-[var(--ink)]">Fig. 1 — </span>
            UML Component Diagram mapping every client, API route group, internal security/data module, and external cloud integration inside the standalone Next.js 15 Cloud Run deployment boundary.
          </p>
        </div>
      );

    case 5:
      return (
        <div className="space-y-5">
          <AuthSequenceUml />
          <div className="grid grid-cols-1 gap-4 text-xs text-[var(--ink-muted)] md:grid-cols-3">
            <p>
              <strong className="text-[var(--ink)]">Email-first → Google later:</strong> Verified Google sign-in attaches google_uid to the existing row, preserves canonical uid, and revokes older password sessions.
            </p>
            <p>
              <strong className="text-[var(--ink)]">Google-first → Email sign-up:</strong> Returns 409 GOOGLE_ACCOUNT_EXISTS rather than splitting accounts; user can add a password in Profile → Account.
            </p>
            <p>
              <strong className="text-[var(--ink)]">No duplicate local storage:</strong> Firebase Email/Password provider toggle is not required because credentials verify directly in Cloud SQL with scrypt.
            </p>
          </div>
        </div>
      );

    case 6:
      return (
        <div className="space-y-5">
          <ChatSequenceUml />
          <div className="grid grid-cols-1 gap-4 text-xs text-[var(--ink-muted)] md:grid-cols-3">
            <p>
              <strong className="text-[var(--ink)]">Dual Auth Verification:</strong> verifyAuthRequest() accepts either a Firebase Google ID token (3-part JWT) or an opaque DB session token / HttpOnly cookie.
            </p>
            <p>
              <strong className="text-[var(--ink)]">History Replay &amp; Personas:</strong> Messages load ordered by id ASC and replay to @google/genai Interactions API using the thread’s active system instruction and model.
            </p>
            <p>
              <strong className="text-[var(--ink)]">Atomic Persistence:</strong> User and assistant messages insert inside one PostgreSQL transaction alongside thread updated_at and first-turn auto-titling.
            </p>
          </div>
        </div>
      );

    case 7:
      return (
        <div className="space-y-5">
          <DatabaseClassUml />
          <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
            <span className="font-serif italic text-[var(--ink)]">Fig. 4 — </span>
            UML Class / ER Diagram derived directly from src/db/schema.ts. Composition diamonds indicate strict ownership with ON DELETE CASCADE referential integrity across all child tables.
          </p>
        </div>
      );

    case 8:
      return (
        <div className="space-y-6">
          <div className="overflow-x-auto rounded-lg border border-[var(--hairline)] bg-[var(--surface)]">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-[var(--hairline)] bg-[var(--surface-subtle)] text-[var(--ink-muted)]">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Domain</th>
                  <th className="px-4 py-2.5 font-medium">Method</th>
                  <th className="px-4 py-2.5 font-medium">Endpoint</th>
                  <th className="px-4 py-2.5 font-medium">Access</th>
                  <th className="px-4 py-2.5 font-medium">Responsibility</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hairline)]">
                {API_INVENTORY.map((row) => (
                  <tr key={row.path} className="hover:bg-[var(--surface-subtle)]/50">
                    <td className="px-4 py-2 text-[var(--ink-muted)]">{row.group}</td>
                    <td className="px-4 py-2 font-mono text-[var(--accent)] whitespace-nowrap">
                      {row.method}
                    </td>
                    <td className="px-4 py-2 font-mono text-[var(--ink)] whitespace-nowrap">
                      {row.path}
                    </td>
                    <td className="px-4 py-2 text-[var(--ink-muted)] whitespace-nowrap">
                      {row.auth}
                    </td>
                    <td className="px-4 py-2 text-[var(--ink)]">{row.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 gap-4 text-xs text-[var(--ink-muted)] md:grid-cols-3">
            <div className="border-t border-[var(--hairline)] pt-3">
              <p className="font-medium text-[var(--ink)]">Credential &amp; Secret Safety</p>
              <p className="mt-1">scrypt with 16-byte salt and timingSafeEqual comparison. API keys stay strictly server-side in environment secrets.</p>
            </div>
            <div className="border-t border-[var(--hairline)] pt-3">
              <p className="font-medium text-[var(--ink)]">Session &amp; CSRF Controls</p>
              <p className="mt-1">HttpOnly, Secure, SameSite=None, Partitioned cookies plus Origin / X-Requested-With checks on mutating routes.</p>
            </div>
            <div className="border-t border-[var(--hairline)] pt-3">
              <p className="font-medium text-[var(--ink)]">Query &amp; Input Validation</p>
              <p className="mt-1">Parameterized Drizzle ORM queries, email/password bounds, role &amp; model allowlists, and per-IP auth rate limiting.</p>
            </div>
          </div>
        </div>
      );

    case 9:
      return (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-3 rounded-lg border border-[var(--hairline)] bg-[var(--surface)] p-6">
              <h3 className="font-display text-lg font-semibold text-[var(--ink)]">
                Standalone Cloud Run Build
              </h3>
              <ul className="space-y-2 text-sm text-[var(--ink-muted)]">
                <li>• Standard <span className="font-mono text-xs text-[var(--ink)]">next build</span> with <span className="font-mono text-xs text-[var(--ink)]">output: &quot;standalone&quot;</span>.</li>
                <li>• Externalized server packages: <span className="font-mono text-xs text-[var(--ink)]">firebase-admin</span>, <span className="font-mono text-xs text-[var(--ink)]">pg</span>, <span className="font-mono text-xs text-[var(--ink)]">@google/genai</span>.</li>
                <li>• Explicit <span className="font-mono text-xs text-[var(--ink)]">outputFileTracingIncludes</span> for <span className="font-mono text-xs text-[var(--ink)]">lru-cache</span> on Node 22.</li>
                <li>• Cloud SQL PostgreSQL schema managed cleanly via Drizzle Kit push.</li>
              </ul>
            </div>

            <div className="space-y-3 rounded-lg border border-[var(--hairline)] bg-[var(--surface)] p-6">
              <h3 className="font-display text-lg font-semibold text-[var(--ink)]">
                Automated Verification Suites
              </h3>
              <dl className="divide-y divide-[var(--hairline)] text-xs">
                {[
                  { suite: "lib/authMerge.test.ts", desc: "Email normalization, collisions & legacy migration" },
                  { suite: "lib/passwordAuth.test.ts", desc: "scrypt hashing, SHA-256 tokens & CSRF guard" },
                  { suite: "lib/chatHelpers.test.ts", desc: "Model allowlists, role presets & history replay" },
                  { suite: "lib/searchRanking.test.ts", desc: "Tier 1/2 credit search & deduplication" },
                  { suite: "lib/searchState.test.ts", desc: "URL sync, stale guards & cache safety" },
                ].map((s) => (
                  <div key={s.suite} className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-center sm:justify-between">
                    <dt className="font-mono text-[var(--ink)]">{s.suite}</dt>
                    <dd className="text-[var(--ink-muted)]">{s.desc}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-4 border-t border-[var(--hairline)] pt-6 sm:flex-row sm:items-center">
            <p className="text-sm text-[var(--ink-muted)]">
              27 of 27 unit tests passing · TypeScript check clean · Live Chromium UI verified
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/explore"
                className="inline-flex h-10 items-center gap-2 rounded-md bg-[var(--ink)] px-4 text-xs font-medium text-[var(--canvas)] transition-opacity hover:opacity-88 whitespace-nowrap"
              >
                <span>Open Explore</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/chat"
                className="inline-flex h-10 items-center gap-2 rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink-muted)] whitespace-nowrap"
              >
                <span>Open Cinema Chat</span>
              </Link>
            </div>
          </div>
        </div>
      );

    default:
      return null;
  }
}

export function PresentationDeck() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewMode, setViewMode] = useState<"slide" | "all">("slide");

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => Math.min(SLIDES.length - 1, prev + 1));
  }, []);

  useEffect(() => {
    if (viewMode !== "slide") return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "Home") {
        e.preventDefault();
        setActiveIndex(0);
      } else if (e.key === "End") {
        e.preventDefault();
        setActiveIndex(SLIDES.length - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goNext, goPrev, viewMode]);

  const current = SLIDES[activeIndex];
  const progressPct = ((activeIndex + 1) / SLIDES.length) * 100;

  return (
    <div className="mx-auto max-w-[1320px] px-5 py-8 md:px-10 md:py-10">
      {/* Deck Toolbar */}
      <div className="flex flex-col gap-4 border-b border-[var(--hairline)] pb-5 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--ink)] whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Hub</span>
          </Link>
          <span className="h-3.5 w-px bg-[var(--hairline)]" aria-hidden="true" />
          <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)] whitespace-nowrap">
            {viewMode === "slide" ? `Slide ${current.num} / 10` : "All 10 slides"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-[var(--hairline)] bg-[var(--surface)] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("slide")}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === "slide"
                  ? "bg-[var(--ink)] text-[var(--canvas)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              <Presentation className="h-3.5 w-3.5" />
              <span>Deck</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("all")}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === "all"
                  ? "bg-[var(--ink)] text-[var(--canvas)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              <span>All slides</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setViewMode("all");
              window.setTimeout(() => window.print(), 150);
            }}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink-muted)] whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {/* Chapter Navigation Strip (slide mode) */}
      {viewMode === "slide" && (
        <div className="mt-4 print:hidden">
          <div className="h-[2px] w-full overflow-hidden rounded-full bg-[var(--hairline)]">
            <motion.div
              className="h-full bg-[var(--accent)]"
              initial={false}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          <nav
            aria-label="Presentation chapters"
            className="shelf-scroller mt-3 flex items-center gap-1 overflow-x-auto pb-1"
          >
            {SLIDES.map((s) => {
              const active = s.index === activeIndex;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setActiveIndex(s.index)}
                  className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded px-2.5 text-xs transition-colors whitespace-nowrap ${
                    active
                      ? "bg-[var(--surface-subtle)] font-medium text-[var(--ink)]"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  <span className="font-mono text-[10px] tabular-nums text-[var(--accent)]">
                    {s.num}
                  </span>
                  <span>{s.shortTitle}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* Slide Content */}
      {viewMode === "slide" ? (
        <div className="mt-6">
          <AnimatePresence mode="wait">
            <motion.article
              key={current.num}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-xl border border-[var(--hairline)] bg-[var(--surface)]/70 p-6 md:p-10"
            >
              <header className="mb-8 space-y-2.5">
                <p className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                  {current.num} <span aria-hidden="true">·</span> {current.chapter}
                </p>
                <h1 className="max-w-3xl font-display text-3xl font-semibold tracking-tight text-[var(--ink)] md:text-4xl [text-wrap:balance]">
                  {current.title}
                </h1>
                <p className="max-w-3xl text-sm leading-relaxed text-[var(--ink-muted)] md:text-base">
                  {current.deck}
                </p>
              </header>

              <SlideBody index={current.index} />
            </motion.article>
          </AnimatePresence>

          {/* Bottom Prev / Next Controls */}
          <div className="mt-6 flex items-center justify-between gap-4 print:hidden">
            <button
              type="button"
              onClick={goPrev}
              disabled={activeIndex === 0}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink-muted)] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Previous</span>
            </button>

            <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
              {current.num} / 10
            </span>

            <button
              type="button"
              onClick={goNext}
              disabled={activeIndex === SLIDES.length - 1}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-md bg-[var(--ink)] px-4 text-xs font-medium text-[var(--canvas)] transition-opacity hover:opacity-88 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-10">
          {SLIDES.map((s) => (
            <article
              key={s.num}
              className="break-inside-avoid rounded-xl border border-[var(--hairline)] bg-[var(--surface)]/70 p-6 md:p-10 print:border-[var(--hairline)] print:break-after-page"
            >
              <header className="mb-8 space-y-2.5">
                <p className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                  {s.num} <span aria-hidden="true">·</span> {s.chapter}
                </p>
                <h2 className="max-w-3xl font-display text-3xl font-semibold tracking-tight text-[var(--ink)] md:text-4xl [text-wrap:balance]">
                  {s.title}
                </h2>
                <p className="max-w-3xl text-sm leading-relaxed text-[var(--ink-muted)] md:text-base">
                  {s.deck}
                </p>
              </header>
              <SlideBody index={s.index} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
