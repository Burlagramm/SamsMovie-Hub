'use client';

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

// Kept strictly in JS memory (never written to localStorage/sessionStorage).
let memorySessionToken: string | null = null;

export function setMemorySessionToken(token: string | null): void {
  memorySessionToken = token && token.trim() ? token.trim() : null;
}

export function getMemorySessionToken(): string | null {
  return memorySessionToken;
}

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);
export const firebaseLogOut = () => signOut(auth);

export async function updateFirebaseDisplayName(rawDisplayName: string): Promise<string> {
  const displayName = rawDisplayName.trim();
  if (displayName.length < 2) {
    throw new Error('Display name must be at least 2 characters.');
  }
  const user = auth.currentUser;
  if (user) {
    await updateProfile(user, { displayName });
  }
  return displayName;
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'samsmovie');

  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (memorySessionToken) {
    headers.set('Authorization', `Bearer ${memorySessionToken}`);
  } else {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  return fetch(input, {
    ...init,
    headers,
    credentials: 'include',
  });
}
