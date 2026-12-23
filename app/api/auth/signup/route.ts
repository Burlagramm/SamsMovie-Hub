import { NextResponse } from 'next/server';
import {
  createAuthSession,
  createEmailPasswordUser,
  findUserByEmail,
  toPublicAuthUser,
} from '../../../../src/db/chat.ts';
import {
  hashPassword,
  isValidEmail,
  normalizeEmail,
  validateDisplayName,
  validatePassword,
} from '../../../../src/lib/password.ts';
import { checkRateLimit, getClientKey } from '../../../../src/lib/rate-limit.ts';
import { setSessionCookie } from '../../../../src/lib/session-cookie.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const limit = checkRateLimit(getClientKey(req, 'signup'));
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many sign-up attempts. Please wait a moment and try again.' },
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

  const rawDisplayName = typeof body.displayName === 'string' ? body.displayName : '';
  const rawEmail = typeof body.email === 'string' ? body.email : '';
  const rawPassword = typeof body.password === 'string' ? body.password : '';

  const nameError = validateDisplayName(rawDisplayName);
  if (nameError) {
    return NextResponse.json({ error: nameError }, { status: 400 });
  }

  const email = normalizeEmail(rawEmail);
  if (!isValidEmail(email)) {
    return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
  }

  const passwordError = validatePassword(rawPassword);
  if (passwordError) {
    return NextResponse.json({ error: passwordError }, { status: 400 });
  }

  try {
    const existing = await findUserByEmail(email);
    if (existing) {
      const publicExisting = toPublicAuthUser(existing);
      if (publicExisting.hasGoogle && !publicExisting.hasPassword) {
        return NextResponse.json(
          {
            code: 'GOOGLE_ACCOUNT_EXISTS',
            error:
              'This email is already registered with Google. Click "Continue with Google" to sign in — you can add a password in Profile → Account afterwards.',
          },
          { status: 409 },
        );
      }
      return NextResponse.json(
        {
          code: 'EMAIL_EXISTS',
          error: 'An account with this email already exists. Please log in instead.',
        },
        { status: 409 },
      );
    }

    const passwordHash = await hashPassword(rawPassword);
    const created = await createEmailPasswordUser({
      email,
      displayName: rawDisplayName.trim(),
      passwordHash,
    });
    const sessionToken = await createAuthSession(created.id);
    const res = NextResponse.json(
      { user: toPublicAuthUser(created), sessionToken },
      { status: 201 },
    );
    setSessionCookie(res, sessionToken);
    return res;
  } catch (error) {
    const pgCode =
      typeof error === 'object' && error !== null
        ? String((error as { code?: unknown; cause?: { code?: unknown } }).code ?? (error as { cause?: { code?: unknown } }).cause?.code ?? '')
        : '';
    if (pgCode === '23505') {
      return NextResponse.json(
        {
          code: 'EMAIL_EXISTS',
          error: 'An account with this email already exists. Please log in instead.',
        },
        { status: 409 },
      );
    }
    console.error('POST /api/auth/signup failed:', error);
    return NextResponse.json(
      { error: 'Could not create your account. Please try again.' },
      { status: 500 },
    );
  }
}
