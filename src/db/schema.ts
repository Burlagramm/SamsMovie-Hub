import { relations } from 'drizzle-orm';
import { index, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const chatThreads = pgTable(
  'chat_threads',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    rolePreset: text('role_preset').notNull().default('curator'),
    systemInstruction: text('system_instruction').notNull(),
    model: text('model').notNull().default('gemini-helium'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('chat_threads_user_updated_idx').on(table.userId, table.updatedAt)],
);

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: serial('id').primaryKey(),
    threadId: integer('thread_id')
      .references(() => chatThreads.id, { onDelete: 'cascade' })
      .notNull(),
    senderRole: text('sender_role').notNull(), // 'user' | 'assistant'
    content: text('content').notNull(),
    modelUsed: text('model_used'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('chat_messages_thread_id_idx').on(table.threadId, table.id)],
);

export const usersRelations = relations(users, ({ many }) => ({
  threads: many(chatThreads),
}));

export const chatThreadsRelations = relations(chatThreads, ({ one, many }) => ({
  user: one(users, {
    fields: [chatThreads.userId],
    references: [users.id],
  }),
  messages: many(chatMessages),
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  thread: one(chatThreads, {
    fields: [chatMessages.threadId],
    references: [chatThreads.id],
  }),
}));

export type DbUser = typeof users.$inferSelect;
export type DbChatThread = typeof chatThreads.$inferSelect;
export type DbChatMessage = typeof chatMessages.$inferSelect;
