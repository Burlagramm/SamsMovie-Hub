import { NextResponse } from 'next/server';
import {
  deleteOtherAuthSessionsForUser,
  toPublicAuthUser,
  updateUserPasswordHash,
} from '../../../../src/db/chat.ts';
import { verifyAuthRequest } from '../../../../src/lib/auth-server.ts';
import {
  hashPassword,
  validatePassword,
  verifyPassword,
} from '../../../../src/lib/password.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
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

  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';

  const validationError = validatePassword(newPassword);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  try {
    if (authCtx.user.passwordHash) {
      if (!currentPassword) {
        return NextResponse.json(
          { error: 'Please enter your current password to change it.' },
          { status: 400 },
        );
      }
      const matches = await verifyPassword(currentPassword, authCtx.user.passwordHash);
      if (!matches) {
        return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 401 });
      }
    }

    const passwordHash = await hashPassword(newPassword);
    const updated = await updateUserPasswordHash(authCtx.user.id, passwordHash);
    await deleteOtherAuthSessionsForUser(authCtx.user.id, authCtx.sessionToken);

    return NextResponse.json({
      ok: true,
      user: toPublicAuthUser(updated),
    });
  } catch (error) {
    console.error('POST /api/auth/set-password failed:', error);
    return NextResponse.json(
      { error: 'Could not update your password. Please try again.' },
      { status: 500 },
    );
  }
}
