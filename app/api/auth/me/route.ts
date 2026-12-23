import { NextResponse } from 'next/server';
import { verifyAuthRequest } from '../../../../src/lib/auth-server.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const authCtx = await verifyAuthRequest(req);
  if (!authCtx) {
    return NextResponse.json({ user: null });
  }
  return NextResponse.json({ user: authCtx.publicUser });
}
