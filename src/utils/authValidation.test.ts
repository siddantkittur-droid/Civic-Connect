import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractIndianMobileDigits,
  normalizeIndianPhone,
  maskIndianPhone,
  isValidOtpCode,
  validateProfileInput,
  canAccessRoute,
  mapAuthErrorMessage,
} from './authValidation';
import type { UserProfile } from '../types';

test('extractIndianMobileDigits strips +91/0 prefixes on paste without truncating local digits', () => {
  assert.equal(extractIndianMobileDigits('+91 98765 43210'), '9876543210');
  assert.equal(extractIndianMobileDigits('919876543210'), '9876543210');
  assert.equal(extractIndianMobileDigits('09876543210'), '9876543210');
  assert.equal(extractIndianMobileDigits('98765-43210'), '9876543210');
});

test('normalizeIndianPhone validates and formats Indian mobile numbers', () => {
  assert.equal(normalizeIndianPhone('9845012345'), '+919845012345');
  assert.equal(normalizeIndianPhone('98450 12345'), '+919845012345');
  assert.equal(normalizeIndianPhone('+91 98450-12345'), '+919845012345');
  assert.equal(normalizeIndianPhone('09845012345'), '+919845012345');
  assert.equal(normalizeIndianPhone('5845012345'), null); // invalid starting digit
  assert.equal(normalizeIndianPhone('984501234'), null);  // too short
  assert.equal(normalizeIndianPhone('abcdefghij'), null); // non-numeric
});

test('maskIndianPhone masks digits safely while keeping country code and last 3 digits', () => {
  assert.equal(maskIndianPhone('+919845012345'), '+91 ••••• ••345');
  assert.equal(maskIndianPhone('invalid'), '+91 ••••• •••••');
});

test('isValidOtpCode enforces strict 6-digit numeric format', () => {
  assert.equal(isValidOtpCode('482910'), true);
  assert.equal(isValidOtpCode(' 482910 '), true);
  assert.equal(isValidOtpCode('12345'), false);
  assert.equal(isValidOtpCode('1234567'), false);
  assert.equal(isValidOtpCode('12ab56'), false);
});

test('validateProfileInput rejects missing names and invalid emails', () => {
  assert.equal(validateProfileInput({ fullName: 'A' }).valid, false);
  assert.equal(validateProfileInput({ fullName: 'Ramesh Kumar', email: 'not-an-email' }).valid, false);
  const ok = validateProfileInput({
    fullName: '  Priya Sharma ',
    email: 'priya@example.com',
    city: 'Bengaluru',
    ward: 'Ward 82',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.sanitized.fullName, 'Priya Sharma');
});

test('canAccessRoute enforces authentication and admin role boundaries', () => {
  const citizen: UserProfile = {
    id: '1',
    uid: 'uid-cit',
    name: 'Citizen User',
    email: 'citizen@example.com',
    phone: '',
    role: 'citizen',
    authProvider: 'google',
    profileCompleted: true,
    city: 'Bengaluru',
  };
  const admin: UserProfile = {
    ...citizen,
    uid: 'uid-adm',
    role: 'admin',
  };

  assert.deepEqual(canAccessRoute('landing', null), { allowed: true });
  assert.deepEqual(canAccessRoute('citizen-portal', null), { allowed: false, reason: 'unauthenticated' });
  assert.deepEqual(canAccessRoute('admin-dashboard', null), { allowed: false, reason: 'unauthenticated' });
  assert.deepEqual(canAccessRoute('citizen-portal', citizen), { allowed: true });
  assert.deepEqual(canAccessRoute('admin-dashboard', citizen), { allowed: false, reason: 'forbidden' });
  assert.deepEqual(canAccessRoute('admin-dashboard', admin), { allowed: true });
});

test('mapAuthErrorMessage hides raw provider errors and returns safe messages', () => {
  assert.equal(mapAuthErrorMessage({ code: 'auth/invalid-verification-code' }), 'Incorrect OTP. Please try again.');
  assert.equal(mapAuthErrorMessage({ code: 'auth/code-expired' }), 'OTP expired. Request a new OTP.');
  assert.equal(mapAuthErrorMessage({ code: 'auth/too-many-requests' }), 'Too many attempts. Please wait before trying again.');
  assert.equal(mapAuthErrorMessage({ code: 'auth/operation-not-allowed' }), 'Unable to send OTP. Please try again later.');
  assert.equal(mapAuthErrorMessage({ code: 'auth/network-request-failed' }), 'Network problem. Check your internet connection.');
  assert.match(mapAuthErrorMessage({ code: 'auth/popup-closed-by-user' }), /cancelled/i);
  assert.doesNotMatch(mapAuthErrorMessage(new Error('SQL syntax error near SELECT *')), /SQL/i);
});
