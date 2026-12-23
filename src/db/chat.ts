import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, gt, or } from 'drizzle-orm';
import { db } from './index.ts';
import {
  authSessions,
  chatMessages,
  chatThreads,
  users,
  type DbChatMessage,
  type DbChatThread,
  type DbUser,
} from './schema.ts';
import {
  generateSessionToken,
  hashSessionToken,
  normalizeEmail,
} from '../lib/password.ts';
import { SESSION_TTL_SECONDS } from '../lib/session-cookie.ts';

const DB_ERROR_MESSAGE = 'Database query failed. Please try again later.';

export interface PublicAuthUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  username: string;
  hasPassword: boolean;
  hasGoogle: boolean;
}

export function toPublicAuthUser(user: DbUser): PublicAuthUser {
  const email = normalizeEmail(user.email);
  const username = email.split('@')[0] || 'member';
  return {
    id: user.id,
    uid: user.uid,
    email,
    displayName: user.displayName?.trim() || username,
    username,
    hasPassword: Boolean(user.passwordHash),
    hasGoogle: Boolean(user.googleUid || (!user.passwordHash && !user.uid.startsWith('acct_'))),
  };
}

export async function findUserByEmail(email: string): Promise<DbUser | null> {
  try {
    const cleanEmail = normalizeEmail(email);
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, cleanEmail))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database find user by email failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function findUserById(id: number): Promise<DbUser | null> {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database find user by id failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function findUserByUidOrGoogleUid(uid: string): Promise<DbUser | null> {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(or(eq(users.uid, uid), eq(users.googleUid, uid)))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database find user by uid failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

/**
 * Reconciles a verified Google Firebase user onto the single unified Cloud SQL user row
 * keyed by normalized lowercase email. Preserves existing canonical `uid` so watchlists,
 * reviews, and chat threads never split across Google and email/password logins.
 */
export async function getOrCreateUserFromGoogle(
  googleUid: string,
  email: string,
  displayName?: string | null,
  emailVerified: boolean = false,
): Promise<DbUser> {
  try {
    const cleanEmail = normalizeEmail(email) || `${googleUid}@users.local`;
    const cleanName = displayName?.trim() || null;

    // 1. Existing account already bound to this Google UID (either google_uid or canonical uid).
    const existingByGoogle = await findUserByUidOrGoogleUid(googleUid);
    if (existingByGoogle) {
      const needsEmailUpdate = existingByGoogle.email !== cleanEmail;
      const needsGoogleUid = existingByGoogle.googleUid !== googleUid;
      const needsName = !existingByGoogle.displayName && Boolean(cleanName);

      if (needsEmailUpdate || needsGoogleUid || needsName) {
        const [updated] = await db
          .update(users)
          .set({
            email: needsEmailUpdate ? cleanEmail : existingByGoogle.email,
            googleUid,
            ...(needsName && cleanName ? { displayName: cleanName } : {}),
          })
          .where(eq(users.id, existingByGoogle.id))
          .returning();
        return updated;
      }
      return existingByGoogle;
    }

    // 2. If email is verified by Google and matches an existing email/password account,
    //    link Google onto that single row while preserving the canonical uid and chat threads.
    if (emailVerified && !cleanEmail.endsWith('@users.local')) {
      const existingByEmail = await findUserByEmail(cleanEmail);
      if (existingByEmail) {
        const [updated] = await db
          .update(users)
          .set({
            googleUid,
            ...(!existingByEmail.displayName && cleanName ? { displayName: cleanName } : {}),
          })
          .where(eq(users.id, existingByEmail.id))
          .returning();
        return updated;
      }
    }

    // 3. Otherwise create a brand new unified account using the Firebase UID.
    const [created] = await db
      .insert(users)
      .values({
        uid: googleUid,
        email: cleanEmail,
        displayName: cleanName,
        googleUid,
      })
      .onConflictDoUpdate({
        target: users.email,
        set: {
          googleUid,
          ...(cleanName ? { displayName: cleanName } : {}),
        },
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Database Google user upsert failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function createEmailPasswordUser(input: {
  email: string;
  displayName: string;
  passwordHash: string;
}): Promise<DbUser> {
  try {
    const cleanEmail = normalizeEmail(input.email);
    const cleanName = input.displayName.trim();
    const uid = `acct_${randomUUID().replace(/-/g, '')}`;
    const [created] = await db
      .insert(users)
      .values({
        uid,
        email: cleanEmail,
        displayName: cleanName,
        passwordHash: input.passwordHash,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Database create email user failed:', error);
    throw error;
  }
}

export async function updateUserPasswordHash(userId: number, passwordHash: string): Promise<DbUser> {
  try {
    const [updated] = await db
      .update(users)
      .set({ passwordHash })
      .where(eq(users.id, userId))
      .returning();
    return updated;
  } catch (error) {
    console.error('Database update password hash failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function updateUserDisplayName(userId: number, displayName: string): Promise<DbUser> {
  try {
    const [updated] = await db
      .update(users)
      .set({ displayName: displayName.trim() })
      .where(eq(users.id, userId))
      .returning();
    return updated;
  } catch (error) {
    console.error('Database update display name failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function createAuthSession(userId: number): Promise<string> {
  try {
    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
    await db.insert(authSessions).values({
      userId,
      tokenHash,
      expiresAt,
    });
    return token;
  } catch (error) {
    console.error('Database create auth session failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function findUserBySessionToken(token: string): Promise<DbUser | null> {
  try {
    const tokenHash = hashSessionToken(token);
    const now = new Date();
    const rows = await db
      .select({ user: users })
      .from(authSessions)
      .innerJoin(users, eq(authSessions.userId, users.id))
      .where(and(eq(authSessions.tokenHash, tokenHash), gt(authSessions.expiresAt, now)))
      .limit(1);
    return rows[0]?.user ?? null;
  } catch (error) {
    console.error('Database session lookup failed:', error);
    return null;
  }
}

export async function deleteAuthSessionByToken(token: string): Promise<void> {
  try {
    const tokenHash = hashSessionToken(token);
    await db.delete(authSessions).where(eq(authSessions.tokenHash, tokenHash));
  } catch (error) {
    console.error('Database delete auth session failed:', error);
  }
}

export async function deleteOtherAuthSessionsForUser(
  userId: number,
  keepToken?: string | null,
): Promise<void> {
  try {
    const sessions = await db
      .select({ id: authSessions.id, tokenHash: authSessions.tokenHash })
      .from(authSessions)
      .where(eq(authSessions.userId, userId));
    const keepHash = keepToken ? hashSessionToken(keepToken) : null;
    for (const s of sessions) {
      if (keepHash && s.tokenHash === keepHash) continue;
      await db.delete(authSessions).where(eq(authSessions.id, s.id));
    }
  } catch (error) {
    console.error('Database revoke other auth sessions failed:', error);
  }
}

export async function listThreadsForUserId(userId: number): Promise<DbChatThread[]> {
  try {
    return await db
      .select()
      .from(chatThreads)
      .where(eq(chatThreads.userId, userId))
      .orderBy(desc(chatThreads.updatedAt), desc(chatThreads.id));
  } catch (error) {
    console.error('Database list threads failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function createThreadForUser(
  userId: number,
  input: {
    title: string;
    rolePreset: string;
    systemInstruction: string;
    model: string;
  },
): Promise<DbChatThread> {
  try {
    const [created] = await db
      .insert(chatThreads)
      .values({
        userId,
        title: input.title,
        rolePreset: input.rolePreset,
        systemInstruction: input.systemInstruction,
        model: input.model,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Database create thread failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function getThreadForUserId(
  userId: number,
  threadId: number,
): Promise<DbChatThread | null> {
  try {
    const rows = await db
      .select()
      .from(chatThreads)
      .where(and(eq(chatThreads.userId, userId), eq(chatThreads.id, threadId)))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database get thread failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function getThreadWithMessagesForUserId(
  userId: number,
  threadId: number,
): Promise<{ thread: DbChatThread; messages: DbChatMessage[] } | null> {
  try {
    const thread = await getThreadForUserId(userId, threadId);
    if (!thread) return null;

    const messages = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.threadId, thread.id))
      .orderBy(asc(chatMessages.id));

    return { thread, messages };
  } catch (error) {
    console.error('Database get thread messages failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function updateThreadForUserId(
  userId: number,
  threadId: number,
  patch: Partial<{
    title: string;
    rolePreset: string;
    systemInstruction: string;
    model: string;
  }>,
): Promise<DbChatThread | null> {
  try {
    const existing = await getThreadForUserId(userId, threadId);
    if (!existing) return null;

    const [updated] = await db
      .update(chatThreads)
      .set({
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.rolePreset !== undefined ? { rolePreset: patch.rolePreset } : {}),
        ...(patch.systemInstruction !== undefined
          ? { systemInstruction: patch.systemInstruction }
          : {}),
        ...(patch.model !== undefined ? { model: patch.model } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(chatThreads.id, existing.id), eq(chatThreads.userId, userId)))
      .returning();

    return updated ?? null;
  } catch (error) {
    console.error('Database update thread failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function deleteThreadForUserId(userId: number, threadId: number): Promise<boolean> {
  try {
    const deleted = await db
      .delete(chatThreads)
      .where(and(eq(chatThreads.id, threadId), eq(chatThreads.userId, userId)))
      .returning({ id: chatThreads.id });

    return deleted.length > 0;
  } catch (error) {
    console.error('Database delete thread failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function appendMessagesAndTouchThread(
  userId: number,
  threadId: number,
  input: {
    userContent: string;
    assistantContent: string;
    modelUsed: string;
    updatedTitle?: string;
  },
): Promise<{ userMessage: DbChatMessage; assistantMessage: DbChatMessage; thread: DbChatThread }> {
  try {
    return await db.transaction(async (tx) => {
      const [userMessage] = await tx
        .insert(chatMessages)
        .values({
          threadId,
          senderRole: 'user',
          content: input.userContent,
          modelUsed: null,
        })
        .returning();

      const [assistantMessage] = await tx
        .insert(chatMessages)
        .values({
          threadId,
          senderRole: 'assistant',
          content: input.assistantContent,
          modelUsed: input.modelUsed,
        })
        .returning();

      const [thread] = await tx
        .update(chatThreads)
        .set({
          updatedAt: new Date(),
          ...(input.updatedTitle ? { title: input.updatedTitle } : {}),
        })
        .where(and(eq(chatThreads.id, threadId), eq(chatThreads.userId, userId)))
        .returning();

      return { userMessage, assistantMessage, thread };
    });
  } catch (error) {
    console.error('Database append chat messages failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}
