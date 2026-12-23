import { NextResponse } from 'next/server';
import {
  deleteThreadForUserId,
  getThreadWithMessagesForUserId,
  updateThreadForUserId,
} from '../../../../../src/db/chat.ts';
import { verifyAuthRequest } from '../../../../../src/lib/auth-server.ts';
import {
  MAX_SYSTEM_INSTRUCTION_LENGTH,
  MAX_TITLE_LENGTH,
  isValidChatModel,
  isValidRolePresetId,
  parseThreadIdParam,
  resolveSystemInstruction,
} from '../../../../../src/lib/chat-config.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(req: Request, context: RouteContext) {
  const authCtx = await verifyAuthRequest(req);
  if (!authCtx) {
    return NextResponse.json({ error: 'Unauthorized: Sign in to continue.' }, { status: 401 });
  }

  const { id } = await context.params;
  const threadId = parseThreadIdParam(id);
  if (!threadId) {
    return NextResponse.json({ error: 'Invalid conversation ID.' }, { status: 400 });
  }

  try {
    const result = await getThreadWithMessagesForUserId(authCtx.user.id, threadId);
    if (!result) {
      return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error('GET /api/chat/threads/[id] failed:', error);
    const message = error instanceof Error ? error.message : 'Database query failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request, context: RouteContext) {
  const authCtx = await verifyAuthRequest(req);
  if (!authCtx) {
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

  const patch: Partial<{
    title: string;
    rolePreset: string;
    systemInstruction: string;
    model: string;
  }> = {};

  if (body.title !== undefined) {
    if (typeof body.title !== 'string' || !body.title.trim()) {
      return NextResponse.json({ error: 'Title must be a non-empty string.' }, { status: 400 });
    }
    patch.title = body.title.trim().slice(0, MAX_TITLE_LENGTH);
  }

  if (body.model !== undefined) {
    if (!isValidChatModel(body.model)) {
      return NextResponse.json({ error: 'Invalid model selection.' }, { status: 400 });
    }
    patch.model = body.model;
  }

  if (body.rolePreset !== undefined) {
    if (!isValidRolePresetId(body.rolePreset)) {
      return NextResponse.json({ error: 'Invalid role preset.' }, { status: 400 });
    }
    patch.rolePreset = body.rolePreset;
    patch.systemInstruction = resolveSystemInstruction(
      body.rolePreset,
      typeof body.systemInstruction === 'string' ? body.systemInstruction : null,
    );
  } else if (body.systemInstruction !== undefined) {
    if (typeof body.systemInstruction !== 'string' || !body.systemInstruction.trim()) {
      return NextResponse.json(
        { error: 'System instruction must be a non-empty string.' },
        { status: 400 },
      );
    }
    patch.systemInstruction = body.systemInstruction.trim().slice(0, MAX_SYSTEM_INSTRUCTION_LENGTH);
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: 'No valid fields provided to update.' }, { status: 400 });
  }

  try {
    const updated = await updateThreadForUserId(authCtx.user.id, threadId, patch);
    if (!updated) {
      return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
    }
    return NextResponse.json({ thread: updated });
  } catch (error) {
    console.error('PATCH /api/chat/threads/[id] failed:', error);
    const message = error instanceof Error ? error.message : 'Database query failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: Request, context: RouteContext) {
  const authCtx = await verifyAuthRequest(req);
  if (!authCtx) {
    return NextResponse.json({ error: 'Unauthorized: Sign in to continue.' }, { status: 401 });
  }

  const { id } = await context.params;
  const threadId = parseThreadIdParam(id);
  if (!threadId) {
    return NextResponse.json({ error: 'Invalid conversation ID.' }, { status: 400 });
  }

  try {
    const deleted = await deleteThreadForUserId(authCtx.user.id, threadId);
    if (!deleted) {
      return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id: threadId });
  } catch (error) {
    console.error('DELETE /api/chat/threads/[id] failed:', error);
    const message = error instanceof Error ? error.message : 'Database query failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
