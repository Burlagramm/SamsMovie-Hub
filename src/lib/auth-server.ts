import { adminAuth } from './firebase-admin.ts';
import {
  findUserBySessionToken,
  getOrCreateUserFromGoogle,
  toPublicAuthUser,
  type PublicAuthUser,
} from '../db/chat.ts';
import type { DbUser } from '../db/schema.ts';
import {
  SESSION_COOKIE_NAME,
  readCookieValue,
  verifyCsrfForCookieRequest,
} from './session-cookie.ts';

export interface AuthContext {
  user: DbUser;
  publicUser: PublicAuthUser;
  authMethod: 'google' | 'session';
  sessionToken: string | null;
}

function isLikelyJwt(token: string): boolean {
  const parts = token.split('.');
  return parts.length === 3 && parts.every((p) => p.length > 0);
}

export async function verifyAuthRequest(req: Request): Promise<AuthContext | null> {
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      if (isLikelyJwt(token)) {
        try {
          const decoded = await adminAuth.verifyIdToken(token);
          const user = await getOrCreateUserFromGoogle(
            decoded.uid,
            decoded.email ?? '',
            decoded.name ?? null,
            decoded.email_verified === true,
          );
          return {
            user,
            publicUser: toPublicAuthUser(user),
            authMethod: 'google',
            sessionToken: null,
          };
        } catch (error) {
          console.error('Error verifying Firebase ID token:', error);
          return null;
        }
      }

      const user = await findUserBySessionToken(token);
      if (!user) return null;
      return {
        user,
        publicUser: toPublicAuthUser(user),
        authMethod: 'session',
        sessionToken: token,
      };
    }
  }

  const cookieToken = readCookieValue(req, SESSION_COOKIE_NAME);
  if (cookieToken) {
    if (!verifyCsrfForCookieRequest(req)) {
      return null;
    }
    const user = await findUserBySessionToken(cookieToken);
    if (!user) return null;
    return {
      user,
      publicUser: toPublicAuthUser(user),
      authMethod: 'session',
      sessionToken: cookieToken,
    };
  }

  return null;
}
