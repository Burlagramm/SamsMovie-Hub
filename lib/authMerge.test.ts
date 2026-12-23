import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  LEGACY_SESSION_KEY,
  LEGACY_USERS_KEY,
  mapFirebaseAuthError,
  normalizeEmail,
} from "./auth.ts";
import { mergeWatchlistEntries, migrateLegacyEmailAccount } from "./storage.ts";
import type { WatchlistEntry } from "./types.ts";

function makeEntry(overrides: Partial<WatchlistEntry>): WatchlistEntry {
  return {
    movieId: "m1",
    mediaType: "movie",
    title: "Vertigo",
    year: "1958",
    director: "Alfred Hitchcock",
    runtime: 128,
    rating: 8.3,
    genres: ["Thriller"],
    posterUrl: null,
    backdropUrl: null,
    accentTone: "#111111",
    status: "to_watch",
    addedAt: "2026-12-20T10:00:00.000Z",
    ...overrides,
  };
}

describe("unified account matching", () => {
  it("normalizes email casing and whitespace consistently", () => {
    assert.equal(
      normalizeEmail("  Samet.Lacin@std.yeditepe.edu.tr "),
      "samet.lacin@std.yeditepe.edu.tr",
    );
  });

  it("maps unified account collision errors to clear guidance", () => {
    assert.match(
      mapFirebaseAuthError({ code: "GOOGLE_ACCOUNT_EXISTS" }, "signup"),
      /already registered with Google/i,
    );
    assert.match(
      mapFirebaseAuthError({ code: "USE_GOOGLE_SIGN_IN" }, "login"),
      /Continue with Google/i,
    );
    assert.match(
      mapFirebaseAuthError({ code: "EMAIL_EXISTS" }, "signup"),
      /already exists/i,
    );
    assert.match(
      mapFirebaseAuthError({ code: "auth/account-exists-with-different-credential" }, "google"),
      /link Google/i,
    );
  });

  it("merges duplicate watchlist entries and preserves watched status", () => {
    const merged = mergeWatchlistEntries(
      [makeEntry({ movieId: "m1", status: "to_watch", addedAt: "2026-12-22T10:00:00.000Z" })],
      [
        makeEntry({ movieId: "m1", status: "watched", addedAt: "2026-12-19T10:00:00.000Z" }),
        makeEntry({ movieId: "m2", title: "Heat", addedAt: "2026-12-23T10:00:00.000Z" }),
      ],
    );
    assert.equal(merged.length, 2);
    const vertigo = merged.find((m) => m.movieId === "m1");
    assert.equal(vertigo?.status, "watched");
    assert.equal(vertigo?.addedAt, "2026-12-19T10:00:00.000Z");
  });

  it("migrates legacy local demo watchlist and reviews into matching Firebase UID and deletes duplicate", () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    const prevStorage = (globalThis as { localStorage?: unknown }).localStorage;

    (globalThis as { window?: unknown }).window = {
      dispatchEvent: () => true,
    };
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };

    try {
      const legacyId = "legacy-uuid-123";
      const targetUid = "mstGT0vdlANy5sKgk4WLlKaCxJk2";
      store.set(
        LEGACY_USERS_KEY,
        JSON.stringify([
          {
            id: legacyId,
            username: "samet",
            displayName: "Samet",
            email: "Samet.Lacin@std.yeditepe.edu.tr",
            salt: "s",
            passwordHash: "h",
            createdAt: "2026-12-01T00:00:00.000Z",
          },
          {
            id: "other-id",
            username: "other",
            displayName: "Other",
            email: "other@example.com",
            salt: "s",
            passwordHash: "h",
            createdAt: "2026-12-01T00:00:00.000Z",
          },
        ]),
      );
      store.set(
        LEGACY_SESSION_KEY,
        JSON.stringify({ id: legacyId, email: "samet.lacin@std.yeditepe.edu.tr" }),
      );
      store.set(
        `samsmovie_watchlist_v1_${legacyId}`,
        JSON.stringify([makeEntry({ movieId: "m-legacy", title: "Psycho" })]),
      );
      store.set(
        `samsmovie_watchlist_v1_${targetUid}`,
        JSON.stringify([makeEntry({ movieId: "m-google", title: "Heat" })]),
      );
      store.set(
        "samsmovie_reviews_v1",
        JSON.stringify([
          {
            id: "rev-1",
            userId: legacyId,
            movieId: "m-legacy",
            author: "Samet",
            rating: 9,
            title: "Classic",
            content: "Unforgettable.",
            createdAt: "2026-12-02T00:00:00.000Z",
            source: "user",
          },
        ]),
      );

      const migrated = migrateLegacyEmailAccount(targetUid, "samet.lacin@std.yeditepe.edu.tr");
      assert.equal(migrated, true);

      const mergedList = JSON.parse(store.get(`samsmovie_watchlist_v1_${targetUid}`) ?? "[]");
      assert.equal(mergedList.length, 2);
      assert.equal(store.has(`samsmovie_watchlist_v1_${legacyId}`), false);

      const reviews = JSON.parse(store.get("samsmovie_reviews_v1") ?? "[]");
      assert.equal(reviews[0].userId, targetUid);

      const remainingUsers = JSON.parse(store.get(LEGACY_USERS_KEY) ?? "[]");
      assert.equal(remainingUsers.length, 1);
      assert.equal(remainingUsers[0].email, "other@example.com");
      assert.equal(store.has(LEGACY_SESSION_KEY), false);
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
      (globalThis as { localStorage?: unknown }).localStorage = prevStorage;
    }
  });
});
