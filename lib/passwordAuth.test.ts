import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  isValidEmail,
  normalizeEmail,
  validateDisplayName,
  validatePassword,
  verifyPassword,
} from "../src/lib/password.ts";
import { verifyCsrfForCookieRequest } from "../src/lib/session-cookie.ts";

describe("unified server password auth helpers", () => {
  it("normalizes and validates emails cleanly", () => {
    assert.equal(normalizeEmail("  Samet.Lacin@STD.Yeditepe.edu.tr "), "samet.lacin@std.yeditepe.edu.tr");
    assert.equal(isValidEmail("samet.lacin@std.yeditepe.edu.tr"), true);
    assert.equal(isValidEmail("not-an-email"), false);
    assert.equal(isValidEmail("a@b"), false);
    assert.equal(isValidEmail("a@b.c"), false);
  });

  it("validates password and display name boundaries", () => {
    assert.equal(validatePassword("12345"), "Password must be at least 6 characters.");
    assert.equal(validatePassword("secret1"), null);
    assert.equal(validatePassword("x".repeat(129)), "Password must be 128 characters or fewer.");
    assert.equal(validateDisplayName("A"), "Display name must be at least 2 characters.");
    assert.equal(validateDisplayName("Samet"), null);
  });

  it("hashes and verifies passwords with scrypt and timing-safe compare", async () => {
    const hash = await hashPassword("MyStrongPass123!");
    assert.match(hash, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    assert.equal(await verifyPassword("MyStrongPass123!", hash), true);
    assert.equal(await verifyPassword("WrongPassword!", hash), false);
    assert.equal(await verifyPassword("MyStrongPass123!", "invalid-hash"), false);
  });

  it("generates high-entropy session tokens and hashes them with SHA-256", () => {
    const tokenA = generateSessionToken();
    const tokenB = generateSessionToken();
    assert.notEqual(tokenA, tokenB);
    assert.ok(tokenA.length >= 40);
    const hashA = hashSessionToken(tokenA);
    assert.equal(hashA.length, 64);
    assert.equal(hashA, hashSessionToken(tokenA));
    assert.notEqual(hashA, hashSessionToken(tokenB));
  });

  it("enforces CSRF origin or custom header checks on mutating cookie requests", () => {
    const getReq = new Request("https://example.com/api/chat/threads", { method: "GET" });
    assert.equal(verifyCsrfForCookieRequest(getReq), true);

    const badPost = new Request("https://example.com/api/chat/threads", {
      method: "POST",
      headers: { Origin: "https://evil.example", Host: "example.com" },
    });
    assert.equal(verifyCsrfForCookieRequest(badPost), false);

    const sameOriginPost = new Request("https://example.com/api/chat/threads", {
      method: "POST",
      headers: { Origin: "https://example.com", "X-Forwarded-Host": "example.com" },
    });
    assert.equal(verifyCsrfForCookieRequest(sameOriginPost), true);

    const headerPost = new Request("https://example.com/api/chat/threads", {
      method: "POST",
      headers: { "X-Requested-With": "samsmovie" },
    });
    assert.equal(verifyCsrfForCookieRequest(headerPost), true);
  });
});
