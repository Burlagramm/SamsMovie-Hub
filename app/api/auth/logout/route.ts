import { NextResponse } from 'next/server';
import { deleteAuthSessionByToken } from '../../../../src/db/chat.ts';
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  readCookieValue,
  verifyCsrfForCookieRequest,
} from '../../../../src/lib/session-cookie.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const authHeader = req.headers.get('authorization');
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length).trim()
      : '';
  const cookieToken = readCookieValue(req, SESSION_COOKIE_NAME);

  if (!bearerToken && cookieToken && !verifyCsrfForCookieRequest(req)) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  if (bearerToken && !bearerToken.includes('.')) {
    await deleteAuthSessionByToken(bearerToken);
  }
  if (cookieToken) {
    await deleteAuthSessionByToken(cookieToken);
  }

  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
