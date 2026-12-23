import { NextResponse } from 'next/server';
import { adminAuth } from '../../../../src/lib/firebase-admin.ts';
import {
  createAuthSession,
  deleteOtherAuthSessionsForUser,
  findUserByEmail,
  getOrCreateUserFromGoogle,
  toPublicAuthUser,
} from '../../../../src/db/chat.ts';
import { normalizeEmail } from '../../../../src/lib/password.ts';
import { setSessionCookie } from '../../../../src/lib/session-cookie.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const authHeader = req.headers.get('authorization');
  const token =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : '';

  if (!token) {
    return NextResponse.json({ error: 'Missing Google sign-in token.' }, { status: 401 });
  }

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('POST /api/auth/google-sync token verification failed:', error);
    return NextResponse.json({ error: 'Invalid Google sign-in token.' }, { status: 401 });
  }

  try {
    const email = normalizeEmail(decoded.email ?? '');
    const before = email ? await findUserByEmail(email) : null;
    const wasEmailOnlyAccount = Boolean(before && !before.googleUid && before.passwordHash);

    const user = await getOrCreateUserFromGoogle(
      decoded.uid,
      email,
      decoded.name ?? null,
      decoded.email_verified === true,
    );

    const sessionToken = await createAuthSession(user.id);
    if (wasEmailOnlyAccount) {
      // Revoke older unlinked password sessions when a verified Google owner links this email.
      await deleteOtherAuthSessionsForUser(user.id, sessionToken);
    }

    const res = NextResponse.json({
      user: toPublicAuthUser(user),
      sessionToken,
      linkedExisting: wasEmailOnlyAccount,
    });
    setSessionCookie(res, sessionToken);
    return res;
  } catch (error) {
    console.error('POST /api/auth/google-sync failed:', error);
    return NextResponse.json(
      { error: 'Could not complete Google sign-in sync.' },
      { status: 500 },
    );
  }
}
