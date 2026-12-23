"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Loader2,
  Menu,
  MessageSquare,
  Plus,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  CHAT_MODELS,
  CHAT_ROLE_PRESETS,
  DEFAULT_CHAT_MODEL,
  DEFAULT_ROLE_PRESET_ID,
  MAX_MESSAGE_LENGTH,
  MAX_SYSTEM_INSTRUCTION_LENGTH,
  getRolePreset,
  type ChatModelId,
  type ChatRolePresetId,
} from "../src/lib/chat-config.ts";
import { authFetch } from "../src/lib/firebase.ts";
import { useAppContext } from "./AppProvider";

interface ChatThreadSummary {
  id: number;
  title: string;
  rolePreset: string;
  systemInstruction: string;
  model: string;
  createdAt: string;
  updatedAt: string;
}

interface ChatMessageItem {
  id: number;
  threadId: number;
  senderRole: "user" | "assistant";
  content: string;
  modelUsed: string | null;
  createdAt: string;
}

function formatThreadTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function asRolePresetId(value: string | undefined): ChatRolePresetId {
  if (value === "custom") return "custom";
  if (CHAT_ROLE_PRESETS.some((r) => r.id === value)) {
    return value as ChatRolePresetId;
  }
  return DEFAULT_ROLE_PRESET_ID;
}

function asModelId(value: string | undefined): ChatModelId {
  if (CHAT_MODELS.some((m) => m.id === value)) {
    return value as ChatModelId;
  }
  return DEFAULT_CHAT_MODEL;
}

async function parseApiJson<T = Record<string, unknown>>(
  res: Response,
  fallbackError: string,
): Promise<T> {
  const text = await res.text();
  if (!text) {
    if (!res.ok) {
      throw new Error(fallbackError);
    }
    return {} as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(
      res.status >= 500
        ? "The server encountered an error. Please try again in a moment."
        : fallbackError,
    );
  }
}

export function ChatClient() {
  const { session, firebaseAuthReady, signInGoogle, openAuth } = useAppContext();

  const [threads, setThreads] = useState<ChatThreadSummary[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);

  const [rolePreset, setRolePreset] = useState<ChatRolePresetId>(DEFAULT_ROLE_PRESET_ID);
  const [customInstruction, setCustomInstruction] = useState<string>(
    getRolePreset(DEFAULT_ROLE_PRESET_ID).systemInstruction,
  );
  const [model, setModel] = useState<ChatModelId>(DEFAULT_CHAT_MODEL);
  const [draft, setDraft] = useState("");

  const [loadingThreads, setLoadingThreads] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [creatingThread, setCreatingThread] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showRoleEditor, setShowRoleEditor] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const skipNextFetchThreadIdRef = useRef<number | null>(null);

  const activePreset = useMemo(() => getRolePreset(rolePreset), [rolePreset]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    scrollEndRef.current?.scrollIntoView({ behavior, block: "end" });
  }, []);

  useEffect(() => {
    if (messages.length > 0 || sending) {
      scrollToBottom("smooth");
    }
  }, [messages.length, sending, scrollToBottom]);

  const applyThreadSettings = useCallback((thread: ChatThreadSummary) => {
    setRolePreset(asRolePresetId(thread.rolePreset));
    setCustomInstruction(thread.systemInstruction);
    setModel(asModelId(thread.model));
  }, []);

  const fetchMessages = useCallback(
    async (threadId: number) => {
      setLoadingMessages(true);
      setError(null);
      try {
        const res = await authFetch(`/api/chat/threads/${threadId}`);
        const data = await parseApiJson<{
          error?: string;
          messages?: ChatMessageItem[];
          thread?: ChatThreadSummary;
        }>(res, "Could not load conversation.");
        if (!res.ok) {
          throw new Error(data.error || "Could not load conversation.");
        }
        setMessages((data.messages ?? []) as ChatMessageItem[]);
        if (data.thread) {
          applyThreadSettings(data.thread as ChatThreadSummary);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load conversation.");
      } finally {
        setLoadingMessages(false);
      }
    },
    [applyThreadSettings],
  );

  const fetchThreads = useCallback(async () => {
    setLoadingThreads(true);
    setError(null);
    try {
      const res = await authFetch("/api/chat/threads");
      const data = await parseApiJson<{
        error?: string;
        threads?: ChatThreadSummary[];
      }>(res, "Could not load conversations.");
      if (!res.ok) {
        throw new Error(data.error || "Could not load conversations.");
      }
      const list = (data.threads ?? []) as ChatThreadSummary[];
      setThreads(list);
      if (list.length > 0) {
        setActiveThreadId((prev) => {
          const exists = prev !== null && list.some((t) => t.id === prev);
          return exists ? prev : list[0].id;
        });
      } else {
        setActiveThreadId(null);
        setMessages([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load conversations.");
    } finally {
      setLoadingThreads(false);
    }
  }, []);

  useEffect(() => {
    if (!firebaseAuthReady) return;
    if (!session) {
      setThreads([]);
      setActiveThreadId(null);
      setMessages([]);
      setError(null);
      return;
    }
    fetchThreads();
  }, [firebaseAuthReady, session, fetchThreads]);

  useEffect(() => {
    if (!session || activeThreadId === null) return;
    if (skipNextFetchThreadIdRef.current === activeThreadId) {
      skipNextFetchThreadIdRef.current = null;
      return;
    }
    fetchMessages(activeThreadId);
  }, [session, activeThreadId, fetchMessages]);

  const handleGoogleSignIn = async () => {
    setError(null);
    setSigningIn(true);
    try {
      await signInGoogle();
    } catch (err) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        return;
      }
      setError("Could not complete Google sign-in. Please try again.");
    } finally {
      setSigningIn(false);
    }
  };

  const createNewThread = useCallback(
    async (overrides?: {
      rolePreset?: ChatRolePresetId;
      systemInstruction?: string;
      model?: ChatModelId;
    }): Promise<ChatThreadSummary | null> => {
      setCreatingThread(true);
      setError(null);
      const nextRole = overrides?.rolePreset ?? rolePreset;
      const nextInstruction =
        overrides?.systemInstruction ??
        (nextRole === "custom" ? customInstruction : getRolePreset(nextRole).systemInstruction);
      const nextModel = overrides?.model ?? model;

      try {
        const res = await authFetch("/api/chat/threads", {
          method: "POST",
          body: JSON.stringify({
            title: "New conversation",
            rolePreset: nextRole,
            systemInstruction: nextInstruction,
            model: nextModel,
          }),
        });
        const data = await parseApiJson<{ error?: string; thread?: ChatThreadSummary }>(
          res,
          "Could not start a new conversation.",
        );
        if (!res.ok || !data.thread) {
          throw new Error(data.error || "Could not start a new conversation.");
        }
        const created = data.thread;
        skipNextFetchThreadIdRef.current = created.id;
        setThreads((prev) => [created, ...prev]);
        setActiveThreadId(created.id);
        setMessages([]);
        applyThreadSettings(created);
        setMobileSidebarOpen(false);
        return created;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not start a new conversation.");
        return null;
      } finally {
        setCreatingThread(false);
      }
    },
    [applyThreadSettings, customInstruction, model, rolePreset],
  );

  const handleDeleteThread = async (threadId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setError(null);
    try {
      const res = await authFetch(`/api/chat/threads/${threadId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await parseApiJson<{ error?: string }>(
          res,
          "Could not delete conversation.",
        ).catch(() => ({ error: undefined }));
        throw new Error(data.error || "Could not delete conversation.");
      }
      setThreads((prev) => {
        const remaining = prev.filter((t) => t.id !== threadId);
        if (activeThreadId === threadId) {
          if (remaining.length > 0) {
            setActiveThreadId(remaining[0].id);
          } else {
            setActiveThreadId(null);
            setMessages([]);
          }
        }
        return remaining;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete conversation.");
    }
  };

  const persistThreadSettings = useCallback(
    async (patch: {
      rolePreset?: ChatRolePresetId;
      systemInstruction?: string;
      model?: ChatModelId;
    }) => {
      if (!activeThreadId || !session) return;
      try {
        const res = await authFetch(`/api/chat/threads/${activeThreadId}`, {
          method: "PATCH",
          body: JSON.stringify(patch),
        });
        if (!res.ok) return;
        const data = await parseApiJson<{ thread?: ChatThreadSummary }>(
          res,
          "Could not update conversation.",
        );
        if (!data.thread) return;
        const updated = data.thread;
        setThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      } catch {
        // Settings will still be sent on the next message turn.
      }
    },
    [activeThreadId, session],
  );

  const handleSelectRole = (nextRole: Exclude<ChatRolePresetId, "custom">) => {
    const preset = getRolePreset(nextRole);
    setRolePreset(nextRole);
    setCustomInstruction(preset.systemInstruction);
    persistThreadSettings({
      rolePreset: nextRole,
      systemInstruction: preset.systemInstruction,
    });
  };

  const handleSelectModel = (nextModel: ChatModelId) => {
    setModel(nextModel);
    persistThreadSettings({ model: nextModel });
  };

  const handleSaveCustomInstruction = () => {
    const trimmed = customInstruction.trim();
    if (!trimmed) return;
    setRolePreset("custom");
    persistThreadSettings({
      rolePreset: "custom",
      systemInstruction: trimmed,
    });
    setShowRoleEditor(false);
  };

  const sendMessage = useCallback(
    async (textToSend?: string) => {
      const content = (textToSend ?? draft).trim();
      if (!content || sending || !session) return;
      setError(null);
      setSending(true);
      setDraft("");

      let targetThreadId = activeThreadId;
      if (!targetThreadId) {
        const created = await createNewThread();
        if (!created) {
          setSending(false);
          setDraft(content);
          return;
        }
        targetThreadId = created.id;
      }

      const tempId = -Date.now();
      const optimisticUser: ChatMessageItem = {
        id: tempId,
        threadId: targetThreadId,
        senderRole: "user",
        content,
        modelUsed: null,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticUser]);

      try {
        const res = await authFetch(`/api/chat/threads/${targetThreadId}/messages`, {
          method: "POST",
          body: JSON.stringify({
            message: content,
            model,
            rolePreset,
            systemInstruction:
              rolePreset === "custom" ? customInstruction : getRolePreset(rolePreset).systemInstruction,
          }),
        });
        const data = await parseApiJson<{
          error?: string;
          userMessage?: ChatMessageItem;
          assistantMessage?: ChatMessageItem;
          thread?: ChatThreadSummary;
        }>(res, "Could not send message.");
        if (!res.ok || !data.userMessage || !data.assistantMessage) {
          throw new Error(data.error || "Could not send message.");
        }

        const userMsg = data.userMessage;
        const assistantMsg = data.assistantMessage;
        const updatedThread = data.thread;

        setMessages((prev) => [
          ...prev.filter((m) => m.id !== tempId),
          userMsg,
          assistantMsg,
        ]);

        if (updatedThread) {
          setThreads((prev) => {
            const without = prev.filter((t) => t.id !== updatedThread.id);
            return [updatedThread, ...without];
          });
        }
      } catch (err) {
        setMessages((prev) => prev.filter((m) => m.id !== tempId));
        setDraft(content);
        setError(err instanceof Error ? err.message : "Could not send message.");
      } finally {
        setSending(false);
        textareaRef.current?.focus();
      }
    },
    [
      activeThreadId,
      createNewThread,
      customInstruction,
      draft,
      session,
      model,
      rolePreset,
      sending,
    ],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (!firebaseAuthReady) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-[1320px] items-center justify-center px-5 py-16 md:px-10">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--ink-muted)]" aria-label="Loading" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-[1320px] px-5 py-14 md:px-10 md:py-20">
        <div className="mx-auto max-w-xl rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-8 md:p-10">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--hairline)] bg-[var(--canvas)] text-[var(--accent)]">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>

          <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight text-[var(--ink)] md:text-4xl">
            Cinema Chat
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--ink-muted)] md:text-[15px]">
            Ask for double features, unpack ambiguous endings, compare directors, or build a
            tight weekend watchlist. Choose a persona and keep every conversation saved to your
            account.
          </p>

          <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
            {CHAT_ROLE_PRESETS.map((preset) => (
              <div
                key={preset.id}
                className="rounded-lg border border-[var(--hairline)] bg-[var(--canvas)] px-3.5 py-3"
              >
                <p className="text-xs font-semibold text-[var(--ink)]">{preset.label}</p>
                <p className="mt-1 text-xs leading-snug text-[var(--ink-muted)]">
                  {preset.tagline}
                </p>
              </div>
            ))}
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-3.5 py-2.5 text-xs text-[var(--accent)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={signingIn}
            className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-lg bg-[var(--ink)] px-5 text-sm font-medium text-[var(--canvas)] transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {signingIn ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3.01h3.88c2.27-2.09 3.58-5.17 3.58-8.84Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3.01c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.1A12 12 0 0 0 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29v-3.1H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.39l4.01-3.1Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.61l4.01 3.1C6.23 6.87 8.88 4.76 12 4.76Z"
                />
              </svg>
            )}
            <span className="whitespace-nowrap">Continue with Google</span>
          </button>

          <button
            type="button"
            onClick={() => openAuth("login")}
            className="mt-2.5 inline-flex h-11 w-full items-center justify-center rounded-lg border border-[var(--hairline)] bg-[var(--canvas)] px-5 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink-muted)] cursor-pointer"
          >
            Sign in with email &amp; password
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-6 md:px-10 md:py-8">
      <div className="flex min-h-[calc(100vh-170px)] overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[var(--surface)]">
        {/* Desktop Sidebar */}
        <aside className="hidden w-72 shrink-0 flex-col border-r border-[var(--hairline)] bg-[var(--canvas)]/60 md:flex">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--hairline)] px-4 py-3.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Conversations
            </h2>
            <button
              type="button"
              onClick={() => createNewThread()}
              disabled={creatingThread}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink-muted)] disabled:opacity-50 cursor-pointer"
            >
              {creatingThread ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>New</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {loadingThreads ? (
              <div className="flex items-center justify-center py-10 text-xs text-[var(--ink-muted)]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading…
              </div>
            ) : threads.length === 0 ? (
              <div className="px-3 py-8 text-center text-xs leading-relaxed text-[var(--ink-muted)]">
                No conversations yet. Start a message on the right to begin.
              </div>
            ) : (
              <ul className="space-y-1">
                {threads.map((thread) => {
                  const active = thread.id === activeThreadId;
                  return (
                    <li key={thread.id}>
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setActiveThreadId(thread.id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setActiveThreadId(thread.id);
                          }
                        }}
                        className={`group flex cursor-pointer items-start justify-between gap-2 rounded-lg px-3 py-2.5 transition-colors ${
                          active
                            ? "bg-[var(--surface)] text-[var(--ink)] ring-1 ring-[var(--hairline)]"
                            : "text-[var(--ink-muted)] hover:bg-[var(--surface)]/60 hover:text-[var(--ink)]"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-[var(--ink)]">
                            {thread.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                            {thread.rolePreset === "custom"
                              ? "Custom role"
                              : getRolePreset(thread.rolePreset).label}
                            {" · "}
                            {formatThreadTime(thread.updatedAt)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteThread(thread.id, e)}
                          aria-label={`Delete ${thread.title}`}
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--ink-muted)] opacity-0 transition-opacity hover:text-[var(--accent)] group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileSidebarOpen && (
          <div
            className="fixed inset-0 z-50 flex bg-black/60 md:hidden"
            onClick={() => setMobileSidebarOpen(false)}
          >
            <div
              className="flex h-full w-72 max-w-[82vw] flex-col border-r border-[var(--hairline)] bg-[var(--surface)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[var(--hairline)] px-4 py-3.5">
                <h2 className="text-sm font-semibold text-[var(--ink)]">Conversations</h2>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  aria-label="Close conversations drawer"
                  className="inline-flex h-8 w-8 items-center justify-center rounded text-[var(--ink-muted)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="border-b border-[var(--hairline)] p-3">
                <button
                  type="button"
                  onClick={() => createNewThread()}
                  disabled={creatingThread}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-[var(--ink)] px-3 text-xs font-medium text-[var(--canvas)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New conversation</span>
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-2">
                {threads.map((thread) => (
                  <div
                    key={thread.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setActiveThreadId(thread.id);
                      setMobileSidebarOpen(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setActiveThreadId(thread.id);
                        setMobileSidebarOpen(false);
                      }
                    }}
                    className={`mb-1 flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 ${
                      thread.id === activeThreadId
                        ? "bg-[var(--canvas)] text-[var(--ink)]"
                        : "text-[var(--ink-muted)]"
                    }`}
                  >
                    <span className="truncate text-xs font-medium">{thread.title}</span>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteThread(thread.id, e)}
                      aria-label={`Delete ${thread.title}`}
                      className="p-1 text-[var(--ink-muted)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Main Chat Area */}
        <section className="flex min-w-0 flex-1 flex-col">
          {/* Top Controls Bar */}
          <div className="flex flex-col gap-3 border-b border-[var(--hairline)] px-4 py-3.5 md:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  aria-label="Open conversations"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--hairline)] text-[var(--ink)] md:hidden"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <div>
                  <h1 className="font-display text-lg font-semibold tracking-tight text-[var(--ink)]">
                    Cinema Chat
                  </h1>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    {rolePreset === "custom" ? "Custom role instruction" : activePreset.tagline}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="inline-flex rounded-md border border-[var(--hairline)] bg-[var(--canvas)] p-0.5"
                  role="group"
                  aria-label="Model selection"
                >
                  {CHAT_MODELS.map((option) => {
                    const selected = model === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => handleSelectModel(option.id)}
                        title={option.description}
                        className={`rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          selected
                            ? "bg-[var(--ink)] text-[var(--canvas)]"
                            : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setShowRoleEditor((prev) => !prev)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                    showRoleEditor || rolePreset === "custom"
                      ? "border-[var(--accent)] text-[var(--ink)]"
                      : "border-[var(--hairline)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Role prompt</span>
                </button>
              </div>
            </div>

            {/* Role Selector Strip */}
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Assistant role">
              {CHAT_ROLE_PRESETS.map((preset) => {
                const selected = rolePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectRole(preset.id)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? "border-[var(--accent)] bg-[var(--accent)]/12 text-[var(--ink)]"
                        : "border-[var(--hairline)] bg-[var(--canvas)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Editable System Instruction */}
            {showRoleEditor && (
              <div className="rounded-lg border border-[var(--hairline)] bg-[var(--canvas)] p-3">
                <label
                  htmlFor="system-instruction-editor"
                  className="mb-1.5 block text-xs font-medium text-[var(--ink)]"
                >
                  System instruction
                </label>
                <textarea
                  id="system-instruction-editor"
                  rows={3}
                  maxLength={MAX_SYSTEM_INSTRUCTION_LENGTH}
                  value={customInstruction}
                  onChange={(e) => setCustomInstruction(e.target.value)}
                  className="w-full resize-y rounded-md border border-[var(--hairline)] bg-[var(--surface)] px-3 py-2 text-xs leading-relaxed text-[var(--ink)] focus:border-[var(--ink-muted)] focus:outline-none"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[var(--ink-muted)]">
                    Shapes how the assistant responds across this conversation.
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRoleEditor(false)}
                      className="rounded-md px-2.5 py-1 text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveCustomInstruction}
                      className="rounded-md bg-[var(--ink)] px-3 py-1 text-xs font-medium text-[var(--canvas)] cursor-pointer"
                    >
                      Apply role
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Scrollable Message Thread */}
          <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8">
            {loadingMessages ? (
              <div className="flex h-full items-center justify-center py-16 text-xs text-[var(--ink-muted)]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading conversation…
              </div>
            ) : messages.length === 0 ? (
              <div className="mx-auto flex max-w-xl flex-col items-center justify-center py-10 text-center">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] text-[var(--accent)]">
                  <MessageSquare className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="mt-4 font-display text-2xl font-semibold tracking-tight text-[var(--ink)]">
                  {activePreset.label}
                </h2>
                <p className="mt-2 text-sm text-[var(--ink-muted)]">
                  {rolePreset === "custom"
                    ? "Your custom role is ready. Ask anything about movies or TV."
                    : activePreset.tagline}
                </p>

                <div className="mt-6 grid w-full gap-2">
                  {activePreset.starters.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="rounded-lg border border-[var(--hairline)] bg-[var(--canvas)] px-4 py-3 text-left text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink-muted)] cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mx-auto max-w-3xl space-y-5">
                {messages.map((msg) => {
                  const isUser = msg.senderRole === "user";
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isUser ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                          isUser
                            ? "bg-[var(--ink)] text-[var(--canvas)]"
                            : "border border-[var(--hairline)] bg-[var(--canvas)] text-[var(--ink)]"
                        }`}
                      >
                        {!isUser && (
                          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                            {rolePreset === "custom" ? "Assistant" : activePreset.label}
                          </p>
                        )}
                        <p>{msg.content}</p>
                      </div>
                    </div>
                  );
                })}

                {sending && (
                  <div className="flex justify-start" aria-live="polite">
                    <div className="inline-flex items-center gap-2 rounded-2xl border border-[var(--hairline)] bg-[var(--canvas)] px-4 py-3 text-xs text-[var(--ink-muted)]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                      <span>Thinking…</span>
                    </div>
                  </div>
                )}

                <div ref={scrollEndRef} />
              </div>
            )}
          </div>

          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="mx-4 mb-2 flex items-center justify-between gap-3 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-3.5 py-2 text-xs text-[var(--accent)] md:mx-6"
            >
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </span>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss error"
                className="shrink-0 opacity-80 hover:opacity-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="border-t border-[var(--hairline)] p-3 md:px-6 md:py-4"
          >
            <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] p-2 focus-within:border-[var(--ink-muted)]">
              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                maxLength={MAX_MESSAGE_LENGTH}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about a movie, director, ending, or double feature…"
                className="max-h-36 min-h-[38px] flex-1 resize-none bg-transparent px-2 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                disabled={sending}
              />
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                aria-label="Send message"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--ink)] text-[var(--canvas)] transition-opacity hover:opacity-90 disabled:opacity-40 cursor-pointer"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </div>
            {draft.length > MAX_MESSAGE_LENGTH - 300 && (
              <p className="mx-auto mt-1 max-w-3xl text-right text-[11px] text-[var(--ink-muted)]">
                {draft.length}/{MAX_MESSAGE_LENGTH}
              </p>
            )}
          </form>
        </section>
      </div>
    </div>
  );
}
