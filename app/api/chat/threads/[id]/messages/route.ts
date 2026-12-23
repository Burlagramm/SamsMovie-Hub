import { NextResponse } from 'next/server';
import {
  appendMessagesAndTouchThread,
  getOrCreateUser,
  getThreadWithMessagesForUid,
  updateThreadForUid,
} from '../../../../../../src/db/chat.ts';
import { verifyBearerRequest } from '../../../../../../src/lib/auth-server.ts';
import {
  DEFAULT_CHAT_MODEL,
  MAX_MESSAGE_LENGTH,
  deriveThreadTitle,
  isValidChatModel,
  isValidRolePresetId,
  parseThreadIdParam,
  resolveSystemInstruction,
} from '../../../../../../src/lib/chat-config.ts';
import {
  GeminiConfigError,
  classifyGeminiError,
  generateCinemaChatReply,
} from '../../../../../../src/lib/gemini.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(req: Request, context: RouteContext) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) {
    return NextResponse.json({ error: 'Unauthorized: Sign in to continue.' }, { status: 401 });
  }

  const { id } = await context.params;
  const threadId = parseThreadIdParam(id);
  if (!threadId) {
    return NextResponse.json({ error: 'Invalid conversation ID.' }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== 'object') {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
  if (!rawMessage) {
    return NextResponse.json({ error: 'Please enter a message.' }, { status: 400 });
  }
  if (rawMessage.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json(
      { error: `Messages must be ${MAX_MESSAGE_LENGTH} characters or fewer.` },
      { status: 400 },
    );
  }

  try {
    const dbUser = await getOrCreateUser(decoded.uid, decoded.email ?? '', decoded.name ?? null);
    const loaded = await getThreadWithMessagesForUid(decoded.uid, threadId);
    if (!loaded) {
      return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
    }

    let { thread, messages } = loaded;

    // Apply optional model / role overrides sent with the turn and persist them on the thread.
    const nextModel = isValidChatModel(body.model)
      ? body.model
      : isValidChatModel(thread.model)
        ? thread.model
        : DEFAULT_CHAT_MODEL;

    const patch: Partial<{
      model: string;
      rolePreset: string;
      systemInstruction: string;
    }> = {};

    if (nextModel !== thread.model) {
      patch.model = nextModel;
    }

    let effectiveSystemInstruction = thread.systemInstruction;
    if (body.rolePreset !== undefined && isValidRolePresetId(body.rolePreset)) {
      const resolved = resolveSystemInstruction(
        body.rolePreset,
        typeof body.systemInstruction === 'string' ? body.systemInstruction : null,
      );
      if (body.rolePreset !== thread.rolePreset || resolved !== thread.systemInstruction) {
        patch.rolePreset = body.rolePreset;
        patch.systemInstruction = resolved;
        effectiveSystemInstruction = resolved;
      }
    }

    if (Object.keys(patch).length > 0) {
      const updated = await updateThreadForUid(decoded.uid, thread.id, patch);
      if (updated) {
        thread = updated;
      }
    }

    let assistantReply: string;
    try {
      assistantReply = await generateCinemaChatReply({
        model: nextModel,
        systemInstruction: effectiveSystemInstruction,
        history: messages.map((m) => ({
          senderRole: m.senderRole,
          content: m.content,
        })),
        userMessage: rawMessage,
      });
    } catch (geminiError) {
      if (geminiError instanceof GeminiConfigError) {
        console.warn('Gemini chat skipped: GEMINI_API_KEY is not set.');
        return NextResponse.json({ error: geminiError.message }, { status: geminiError.status });
      }
      console.error('Gemini chat generation failed:', geminiError);
      const classified = classifyGeminiError(geminiError);
      return NextResponse.json({ error: classified.message }, { status: classified.status });
    }

    const updatedTitle =
      messages.length === 0 && thread.title === 'New conversation'
        ? deriveThreadTitle(rawMessage)
        : undefined;

    const saved = await appendMessagesAndTouchThread(dbUser.id, thread.id, {
      userContent: rawMessage,
      assistantContent: assistantReply,
      modelUsed: nextModel,
      updatedTitle,
    });

    return NextResponse.json(saved, { status: 201 });
  } catch (error) {
    console.error('POST /api/chat/threads/[id]/messages failed:', error);
    const message = error instanceof Error ? error.message : 'Database query failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
