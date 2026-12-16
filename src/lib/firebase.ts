import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  signOut,
  type ConfirmationResult,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.useDeviceLanguage();

export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({
  prompt: 'select_account',
});

export async function signInWithGooglePopup() {
  return signInWithPopup(auth, googleAuthProvider);
}

export function initPhoneRecaptcha(
  containerElement: HTMLElement,
  onExpired?: () => void
): RecaptchaVerifier {
  containerElement.innerHTML = '';
  return new RecaptchaVerifier(auth, containerElement, {
    size: 'invisible',
    'expired-callback': () => {
      onExpired?.();
    },
  });
}

export async function sendMobileOtp(
  phoneE164: string,
  recaptchaVerifier: RecaptchaVerifier
): Promise<ConfirmationResult> {
  return signInWithPhoneNumber(auth, phoneE164, recaptchaVerifier);
}

export async function signOutFirebase() {
  return signOut(auth);
}

/**
 * Performs an authenticated fetch using a short-lived Firebase ID token on demand.
 * Never persists raw bearer tokens in localStorage or sessionStorage.
 */
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('401 Unauthorized: User must be signed in.');
  }

  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(input, { ...init, headers });
}
