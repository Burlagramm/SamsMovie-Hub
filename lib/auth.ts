export interface AuthSession {
  id: string;
  username: string;
  displayName: string;
  email: string;
  hasPassword?: boolean;
  hasGoogle?: boolean;
  provider?: "unified" | "firebase" | "legacy";
}

export interface LegacyStoredUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

export class AuthApiError extends Error {
  code: string;
  status: number;

  constructor(message: string, code: string = "AUTH_ERROR", status: number = 400) {
    super(message);
    this.name = "AuthApiError";
    this.code = code;
    this.status = status;
  }
}

export const LEGACY_USERS_KEY = "samsmovie_demo_users_v1";
export const LEGACY_SESSION_KEY = "samsmovie_demo_session_v1";

let activeSession: AuthSession | null = null;

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function emitAuthEvent() {
  if (!isBrowser()) return;
  window.dispatchEvent(new CustomEvent("samsmovie:auth"));
}

export function setActiveSession(session: AuthSession | null) {
  activeSession = session
    ? {
        ...session,
        email: normalizeEmail(session.email),
        provider: session.provider ?? "unified",
      }
    : null;

  // Never keep a stale separate demo session active.
  if (isBrowser()) {
    try {
      localStorage.removeItem(LEGACY_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  emitAuthEvent();
}

export const setActiveFirebaseSession = setActiveSession;

export function getActiveFirebaseSession(): AuthSession | null {
  return activeSession;
}

export function readLegacyUsers(): LegacyStoredUser[] {
  if (!isBrowser()) return [];
  try {
    const raw = localStorage.getItem(LEGACY_USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LegacyStoredUser[]) : [];
  } catch {
    return [];
  }
}

export function findLegacyUserIdsByEmail(email: string): string[] {
  const target = normalizeEmail(email);
  if (!target) return [];
  return readLegacyUsers()
    .filter((u) => normalizeEmail(u.email) === target)
    .map((u) => u.id);
}

export function removeLegacyUsersByEmail(email: string): void {
  if (!isBrowser()) return;
  const target = normalizeEmail(email);
  if (!target) return;
  const remaining = readLegacyUsers().filter((u) => normalizeEmail(u.email) !== target);
  try {
    localStorage.setItem(LEGACY_USERS_KEY, JSON.stringify(remaining));
    const rawSession = localStorage.getItem(LEGACY_SESSION_KEY);
    if (rawSession) {
      const parsed = JSON.parse(rawSession) as Partial<AuthSession>;
      if (parsed.email && normalizeEmail(parsed.email) === target) {
        localStorage.removeItem(LEGACY_SESSION_KEY);
      }
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearLegacySession(): void {
  if (!isBrowser()) return;
  try {
    localStorage.removeItem(LEGACY_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Returns the single active authenticated session backed by the unified Cloud SQL users table.
 */
export function getCurrentSession(): AuthSession | null {
  return activeSession;
}

export function logOutDemoUser(): void {
  activeSession = null;
  clearLegacySession();
  emitAuthEvent();
}

export function updateLocalSessionDisplayName(
  rawDisplayName: string,
): { ok: true; session: AuthSession } | { ok: false; error: string } {
  const current = getCurrentSession();
  if (!current) {
    return { ok: false, error: "You must be signed in to update your profile." };
  }
  const displayName = rawDisplayName.trim();
  if (displayName.length < 2) {
    return { ok: false, error: "Display name must be at least 2 characters." };
  }
  const nextSession: AuthSession = { ...current, displayName };
  activeSession = nextSession;
  emitAuthEvent();
  return { ok: true, session: nextSession };
}

export function mapFirebaseAuthError(error: unknown, mode: "login" | "signup" | "google"): string {
  if (error instanceof AuthApiError) {
    return error.message;
  }

  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code)
      : "";

  switch (code) {
    case "GOOGLE_ACCOUNT_EXISTS":
      return 'This email is already registered with Google. Click "Continue with Google" to sign in — you can add a password in Profile → Account afterwards.';
    case "EMAIL_EXISTS":
      return "An account with this email already exists. Please log in instead.";
    case "USE_GOOGLE_SIGN_IN":
      return 'This email uses Google sign-in and has no password yet. Click "Continue with Google" above — you can add a password in Profile → Account afterwards.';
    case "auth/email-already-in-use":
      return "An account with this email already exists. Log in with your password or click Continue with Google.";
    case "auth/account-exists-with-different-credential":
      return "This email is already linked to another sign-in method. Sign in with your existing method first to link Google.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password. If you created this account with Google, click Continue with Google above.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/weak-password":
      return "Password must be at least 6 characters.";
    case "auth/operation-not-allowed":
      return mode === "google"
        ? "Google sign-in is not enabled right now."
        : "Could not complete email sign-in right now. Please try again.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    case "auth/network-request-failed":
      return "Network error while signing in. Please check your connection and try again.";
    default:
      return mode === "google"
        ? "Could not complete Google sign-in. Please try again."
        : mode === "signup"
          ? "Could not create your account. Please try again."
          : "Could not log in. Please try again.";
  }
}
