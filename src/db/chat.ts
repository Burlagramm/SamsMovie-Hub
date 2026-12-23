import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  chatMessages,
  chatThreads,
  users,
  type DbChatMessage,
  type DbChatThread,
  type DbUser,
} from './schema.ts';

const DB_ERROR_MESSAGE = 'Database query failed. Please try again later.';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
): Promise<DbUser> {
  try {
    const cleanEmail = email.trim() || `${uid}@users.local`;
    const cleanName = displayName?.trim() || null;
    const result = await db
      .insert(users)
      .values({ uid, email: cleanEmail, displayName: cleanName })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: cleanEmail,
          ...(cleanName ? { displayName: cleanName } : {}),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function listThreadsForUid(uid: string): Promise<DbChatThread[]> {
  try {
    const rows = await db
      .select({
        id: chatThreads.id,
        userId: chatThreads.userId,
        title: chatThreads.title,
        rolePreset: chatThreads.rolePreset,
        systemInstruction: chatThreads.systemInstruction,
        model: chatThreads.model,
        createdAt: chatThreads.createdAt,
        updatedAt: chatThreads.updatedAt,
      })
      .from(chatThreads)
      .innerJoin(users, eq(chatThreads.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(chatThreads.updatedAt), desc(chatThreads.id));
    return rows;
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

export async function getThreadForUid(
  uid: string,
  threadId: number,
): Promise<DbChatThread | null> {
  try {
    const rows = await db
      .select({
        id: chatThreads.id,
        userId: chatThreads.userId,
        title: chatThreads.title,
        rolePreset: chatThreads.rolePreset,
        systemInstruction: chatThreads.systemInstruction,
        model: chatThreads.model,
        createdAt: chatThreads.createdAt,
        updatedAt: chatThreads.updatedAt,
      })
      .from(chatThreads)
      .innerJoin(users, eq(chatThreads.userId, users.id))
      .where(and(eq(users.uid, uid), eq(chatThreads.id, threadId)))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database get thread failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function getThreadWithMessagesForUid(
  uid: string,
  threadId: number,
): Promise<{ thread: DbChatThread; messages: DbChatMessage[] } | null> {
  try {
    const thread = await getThreadForUid(uid, threadId);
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

export async function updateThreadForUid(
  uid: string,
  threadId: number,
  patch: Partial<{
    title: string;
    rolePreset: string;
    systemInstruction: string;
    model: string;
  }>,
): Promise<DbChatThread | null> {
  try {
    const existing = await getThreadForUid(uid, threadId);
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
      .where(and(eq(chatThreads.id, existing.id), eq(chatThreads.userId, existing.userId)))
      .returning();

    return updated ?? null;
  } catch (error) {
    console.error('Database update thread failed:', error);
    throw new Error(DB_ERROR_MESSAGE, { cause: error });
  }
}

export async function deleteThreadForUid(uid: string, threadId: number): Promise<boolean> {
  try {
    const existing = await getThreadForUid(uid, threadId);
    if (!existing) return false;

    const deleted = await db
      .delete(chatThreads)
      .where(and(eq(chatThreads.id, existing.id), eq(chatThreads.userId, existing.userId)))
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
