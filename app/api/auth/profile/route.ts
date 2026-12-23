import { NextResponse } from 'next/server';
import {
  toPublicAuthUser,
  updateUserDisplayName,
} from '../../../../src/db/chat.ts';
import { verifyAuthRequest } from '../../../../src/lib/auth-server.ts';
import { validateDisplayName } from '../../../../src/lib/password.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(req: Request) {
  const authCtx = await verifyAuthRequest(req);
  if (!authCtx) {
    return NextResponse.json({ error: 'Unauthorized: Sign in to continue.' }, { status: 401 });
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

  const rawDisplayName = typeof body.displayName === 'string' ? body.displayName : '';
  const error = validateDisplayName(rawDisplayName);
  if (error) {
    return NextResponse.json({ error }, { status: 400 });
  }

  try {
    const updated = await updateUserDisplayName(authCtx.user.id, rawDisplayName.trim());
    return NextResponse.json({ user: toPublicAuthUser(updated) });
  } catch (err) {
    console.error('PATCH /api/auth/profile failed:', err);
    return NextResponse.json(
      { error: 'Could not update your profile. Please try again.' },
      { status: 500 },
    );
  }
}
