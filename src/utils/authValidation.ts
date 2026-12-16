import type { UserProfile } from '../types';

export type ProtectedView =
  | 'landing'
  | 'citizen-portal'
  | 'report-issue'
  | 'track-complaint'
  | 'interactive-map'
  | 'admin-dashboard'
  | 'departments';

/**
 * Extracts up to 10 local Indian mobile digits from raw input or pasted strings
 * like "+91 98765 43210", "919876543210", or "09876543210" without truncating.
 */
export function extractIndianMobileDigits(input: string): string {
  if (!input || typeof input !== 'string') return '';
  let digits = input.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length > 10) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length > 10) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}

/**
 * Validates and normalizes an Indian mobile number to E.164 format (+91XXXXXXXXXX).
 * Accepts 10 digits starting with 6-9, optionally prefixed with +91, 91, or 0, and spaces/dashes.
 */
export function normalizeIndianPhone(input: string): string | null {
  if (!input || typeof input !== 'string') return null;
  const digits = input.replace(/[\s\-().]/g, '');

  let local10 = '';
  if (digits.startsWith('+91')) {
    local10 = digits.slice(3);
  } else if (digits.startsWith('91') && digits.length === 12) {
    local10 = digits.slice(2);
  } else if (digits.startsWith('0') && digits.length === 11) {
    local10 = digits.slice(1);
  } else {
    local10 = digits;
  }

  if (!/^[6-9]\d{9}$/.test(local10)) {
    return null;
  }

  return `+91${local10}`;
}

/**
 * Formats an E.164 Indian phone number as a masked string for the OTP verification screen.
 * Example: "+919845012345" -> "+91 ••••• ••345"
 */
export function maskIndianPhone(e164: string): string {
  const normalized = normalizeIndianPhone(e164);
  if (!normalized) return '+91 ••••• •••••';
  const lastThree = normalized.slice(-3);
  return `+91 ••••• ••${lastThree}`;
}

/**
 * Checks whether an entered OTP is a valid 6-digit numeric code.
 */
export function isValidOtpCode(code: string): boolean {
  if (!code || typeof code !== 'string') return false;
  return /^\d{6}$/.test(code.trim());
}

/**
 * Validates user profile fields for profile completion or update.
 */
export function validateProfileInput(input: {
  fullName: string;
  email?: string;
  city?: string;
  ward?: string;
}): { valid: boolean; error?: string; sanitized: { fullName: string; email: string; city: string; ward: string } } {
  const fullName = (input.fullName || '').trim();
  const email = (input.email || '').trim();
  const city = (input.city || 'Bengaluru').trim();
  const ward = (input.ward || 'Ward 82 (Indiranagar)').trim();

  if (fullName.length < 2 || fullName.length > 100) {
    return {
      valid: false,
      error: 'Please enter your full name (2 to 100 characters).',
      sanitized: { fullName, email, city, ward },
    };
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return {
      valid: false,
      error: 'Please enter a valid email address.',
      sanitized: { fullName, email, city, ward },
    };
  }

  if (city.length < 2 || city.length > 80) {
    return {
      valid: false,
      error: 'Please select or enter a valid city name.',
      sanitized: { fullName, email, city, ward },
    };
  }

  return {
    valid: true,
    sanitized: { fullName, email, city, ward },
  };
}

/**
 * Evaluates role-based access control for application views.
 */
export function canAccessRoute(
  view: ProtectedView,
  user: UserProfile | null
): { allowed: boolean; reason?: 'unauthenticated' | 'forbidden' } {
  if (view === 'citizen-portal') {
    if (!user) return { allowed: false, reason: 'unauthenticated' };
    return { allowed: true };
  }

  if (view === 'admin-dashboard') {
    if (!user) return { allowed: false, reason: 'unauthenticated' };
    if (user.role !== 'admin') return { allowed: false, reason: 'forbidden' };
    return { allowed: true };
  }

  return { allowed: true };
}

/**
 * Converts technical Firebase / HTTP / network errors into safe, user-friendly messages.
 */
export function mapAuthErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const msg =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message || '')
      : typeof err === 'string'
      ? err
      : '';

  const lower = `${code} ${msg}`.toLowerCase();

  if (lower.includes('invalid-phone-number')) {
    return 'Enter a valid 10-digit mobile number.';
  }
  if (lower.includes('invalid-verification-code')) {
    return 'Incorrect OTP. Please try again.';
  }
  if (lower.includes('code-expired') || lower.includes('session-expired')) {
    return 'OTP expired. Request a new OTP.';
  }
  if (lower.includes('too-many-requests') || lower.includes('429') || lower.includes('quota-exceeded')) {
    return 'Too many attempts. Please wait before trying again.';
  }
  if (lower.includes('popup-closed-by-user') || lower.includes('cancelled-popup-request')) {
    return 'Google sign-in was cancelled before completion. Click Continue with Google to try again.';
  }
  if (lower.includes('popup-blocked')) {
    return 'Your browser blocked the sign-in popup window. Please allow popups for this portal and try again.';
  }
  if (
    lower.includes('operation-not-allowed') ||
    lower.includes('billing-not-enabled') ||
    lower.includes('captcha-check-failed') ||
    lower.includes('invalid-app-credential') ||
    lower.includes('missing-phone-number') ||
    lower.includes('app-not-authorized')
  ) {
    return 'Unable to send OTP. Please try again later.';
  }
  if (lower.includes('network-request-failed') || lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return 'Network problem. Check your internet connection.';
  }
  if (lower.includes('user-token-expired') || lower.includes('401') || lower.includes('token expired')) {
    return 'Your session has expired. Please sign in again to continue.';
  }
  if (lower.includes('403') || lower.includes('forbidden') || lower.includes('unauthorized access')) {
    return 'Access denied. Verified Administrator privileges are required for this action.';
  }
  if (lower.includes('missing-verification-code') || lower.includes('invalid-verification-id')) {
    return 'Verification failed. Please try again.';
  }

  return 'Verification failed. Please try again.';
}
