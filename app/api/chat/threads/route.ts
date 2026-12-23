import { NextResponse } from 'next/server';
import {
  createThreadForUser,
  getOrCreateUser,
  listThreadsForUid,
} from '../../../../src/db/chat.ts';
import { verifyBearerRequest } from '../../../../src/lib/auth-server.ts';
import {
  DEFAULT_CHAT_MODEL,
  DEFAULT_ROLE_PRESET_ID,
  MAX_TITLE_LENGTH,
  isValidChatModel,
  isValidRolePresetId,
  resolveSystemInstruction,
} from '../../../../src/lib/chat-config.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) {
    return NextResponse.json({ error: 'Unauthorized: Sign in to continue.' }, { status: 401 });
  }

  try {
    await getOrCreateUser(decoded.uid, decoded.email ?? '', decoded.name ?? null);
    const threads = await listThreadsForUid(decoded.uid);
    return NextResponse.json({ threads });
  } catch (error) {
    console.error('GET /api/chat/threads failed:', error);
    const message = error instanceof Error ? error.message : 'Database query failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const decoded = await verifyBearerRequest(req);
  if (!decoded) {
    return NextResponse.json({ error: 'Unauthorized: Sign in to continue.' }, { status: 401 });
  }

  let body: Record<string, unknown> = {};
  try {
    const parsed = await req.json();
    if (parsed && typeof parsed === 'object') {
      body = parsed as Record<string, unknown>;
    }
  } catch {
    body = {};
  }

  const rawRole = body.rolePreset ?? DEFAULT_ROLE_PRESET_ID;
  if (!isValidRolePresetId(rawRole)) {
    return NextResponse.json({ error: 'Invalid role preset.' }, { status: 400 });
  }

  const rawModel = body.model ?? DEFAULT_CHAT_MODEL;
  if (!isValidChatModel(rawModel)) {
    return NextResponse.json({ error: 'Invalid model selection.' }, { status: 400 });
  }

  const rawTitle = typeof body.title === 'string' ? body.title.trim() : '';
  const title = rawTitle ? rawTitle.slice(0, MAX_TITLE_LENGTH) : 'New conversation';

  const systemInstruction = resolveSystemInstruction(
    rawRole,
    typeof body.systemInstruction === 'string' ? body.systemInstruction : null,
  );

  try {
    const user = await getOrCreateUser(decoded.uid, decoded.email ?? '', decoded.name ?? null);
    const thread = await createThreadForUser(user.id, {
      title,
      rolePreset: rawRole,
      systemInstruction,
      model: rawModel,
    });
    return NextResponse.json({ thread }, { status: 201 });
  } catch (error) {
    console.error('POST /api/chat/threads failed:', error);
    const message = error instanceof Error ? error.message : 'Database query failed.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
