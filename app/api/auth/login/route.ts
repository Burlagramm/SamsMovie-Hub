import { NextResponse } from 'next/server';
import {
  createAuthSession,
  findUserByEmail,
  toPublicAuthUser,
} from '../../../../src/db/chat.ts';
import {
  isValidEmail,
  normalizeEmail,
  verifyPassword,
} from '../../../../src/lib/password.ts';
import { checkRateLimit, getClientKey } from '../../../../src/lib/rate-limit.ts';
import { setSessionCookie } from '../../../../src/lib/session-cookie.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const limit = checkRateLimit(getClientKey(req, 'login'));
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many login attempts. Please wait a moment and try again.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } },
    );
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

  const email = normalizeEmail(typeof body.email === 'string' ? body.email : '');
  const password = typeof body.password === 'string' ? body.password : '';

  if (!isValidEmail(email) || !password) {
    return NextResponse.json({ error: 'Please enter a valid email and password.' }, { status: 400 });
  }

  try {
    const existing = await findUserByEmail(email);
    if (!existing) {
      return NextResponse.json(
        { code: 'INVALID_CREDENTIALS', error: 'Incorrect email or password.' },
        { status: 401 },
      );
    }

    if (!existing.passwordHash) {
      return NextResponse.json(
        {
          code: 'USE_GOOGLE_SIGN_IN',
          error:
            'This email uses Google sign-in and has no password yet. Click "Continue with Google" above — you can add a password in Profile → Account afterwards.',
        },
        { status: 401 },
      );
    }

    const ok = await verifyPassword(password, existing.passwordHash);
    if (!ok) {
      return NextResponse.json(
        { code: 'INVALID_CREDENTIALS', error: 'Incorrect email or password.' },
        { status: 401 },
      );
    }

    const sessionToken = await createAuthSession(existing.id);
    const res = NextResponse.json({
      user: toPublicAuthUser(existing),
      sessionToken,
    });
    setSessionCookie(res, sessionToken);
    return res;
  } catch (error) {
    console.error('POST /api/auth/login failed:', error);
    return NextResponse.json(
      { error: 'Could not sign in right now. Please try again.' },
      { status: 500 },
    );
  }
}
