import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildResolutionComplaintUrl,
  buildResolutionEmailPayload,
  buildResolutionSmsMessage,
  isStatusTransitionToResolved,
  maskEmailAddress,
  maskNotificationRecipient,
  RESOLUTION_EMAIL_SUBJECT,
  resolveNotificationChannels,
  signWebhookPayload,
  validateNotificationPreferenceForUser,
  verifyWebhookSignature,
} from './notificationLogic.ts';

describe('Notification Channel Routing (Cases A, B, C)', () => {
  it('Case A: routes Google login citizen with verified email to email channel', () => {
    const plan = resolveNotificationChannels({
      authProvider: 'google',
      email: 'ananya@example.com',
      emailVerified: true,
      phone: '',
      phoneVerified: false,
      notificationPreference: 'email',
    });

    assert.equal(plan.channels.length, 1);
    assert.equal(plan.channels[0].type, 'email');
    assert.equal(plan.channels[0].recipient, 'ananya@example.com');
    assert.equal(plan.channels[0].recipientMasked, 'an***@example.com');
    assert.equal(plan.effectivePreference, 'email');
  });

  it('Case B: routes Mobile OTP citizen with verified Indian phone to SMS channel', () => {
    const plan = resolveNotificationChannels({
      authProvider: 'phone',
      email: '',
      emailVerified: false,
      phone: '+919876543210',
      phoneVerified: true,
      notificationPreference: 'sms',
    });

    assert.equal(plan.channels.length, 1);
    assert.equal(plan.channels[0].type, 'sms');
    assert.equal(plan.channels[0].recipient, '+919876543210');
    assert.equal(plan.channels[0].recipientMasked, '+91 ••••• ••210');
    assert.equal(plan.effectivePreference, 'sms');
  });

  it('Case C: respects citizen preference when both verified email and phone exist', () => {
    const base = {
      authProvider: 'google' as const,
      email: 'citizen@example.com',
      emailVerified: true,
      phone: '9845012345',
      phoneVerified: true,
    };

    const bothPlan = resolveNotificationChannels({ ...base, notificationPreference: 'both' });
    assert.deepEqual(
      bothPlan.channels.map((c) => c.type),
      ['email', 'sms']
    );

    const smsOnlyPlan = resolveNotificationChannels({ ...base, notificationPreference: 'sms' });
    assert.deepEqual(
      smsOnlyPlan.channels.map((c) => c.type),
      ['sms']
    );

    const emailOnlyPlan = resolveNotificationChannels({ ...base, notificationPreference: 'email' });
    assert.deepEqual(
      emailOnlyPlan.channels.map((c) => c.type),
      ['email']
    );
  });

  it('never routes to an unverified contact even if raw string exists', () => {
    const plan = resolveNotificationChannels({
      authProvider: 'phone',
      email: 'unverified@example.com',
      emailVerified: false,
      phone: '+919876543210',
      phoneVerified: true,
      notificationPreference: 'both',
    });

    assert.deepEqual(
      plan.channels.map((c) => c.type),
      ['sms']
    );
  });

  it('returns empty channels with skipReason when neither contact is verified', () => {
    const plan = resolveNotificationChannels({
      authProvider: 'google',
      email: 'bad-email',
      emailVerified: false,
      phone: '',
      phoneVerified: false,
    });
    assert.equal(plan.channels.length, 0);
    assert.ok(plan.skipReason);
  });
});

describe('Status Transition & Preference Validation', () => {
  it('triggers only when transitioning from non-Resolved to Resolved', () => {
    assert.equal(isStatusTransitionToResolved('In Progress', 'Resolved'), true);
    assert.equal(isStatusTransitionToResolved('Submitted', 'Resolved'), true);
    assert.equal(isStatusTransitionToResolved('Resolved', 'Resolved'), false);
    assert.equal(isStatusTransitionToResolved('In Progress', 'Assigned'), false);
  });

  it('validates user preference changes against verified contacts', () => {
    assert.equal(
      validateNotificationPreferenceForUser('both', { emailVerified: true, phoneVerified: false }).valid,
      false
    );
    assert.equal(
      validateNotificationPreferenceForUser('sms', { emailVerified: true, phoneVerified: false }).valid,
      false
    );
    assert.equal(
      validateNotificationPreferenceForUser('both', { emailVerified: true, phoneVerified: true }).valid,
      true
    );
  });
});

describe('Email & SMS Templates + Privacy Masking', () => {
  it('builds exact resolution email subject, details, escaped HTML, and deep-link URL', () => {
    const payload = buildResolutionEmailPayload({
      complaintId: 'CC-KA-BLR-2026-9901',
      citizenName: 'Ramesh <script>alert(1)</script>',
      category: 'roads_potholes',
      description: 'Deep pothole near bus stop',
      locationText: '100 Feet Road, Indiranagar, Bengaluru',
      resolvedAtIso: '2026-12-16T10:30:00.000Z',
      officialRemarks: 'Asphalt patched & rolled',
      appBaseUrl: 'https://civicconnect.example.com/',
    });

    assert.equal(payload.subject, RESOLUTION_EMAIL_SUBJECT);
    assert.equal(
      payload.trackUrl,
      buildResolutionComplaintUrl('https://civicconnect.example.com', 'CC-KA-BLR-2026-9901')
    );
    assert.ok(payload.text.includes('Dear Citizen,'));
    assert.ok(payload.text.includes('Your civic complaint has been successfully marked as resolved.'));
    assert.ok(payload.text.includes('CivicConnect Team.'));
    assert.ok(payload.html.includes('CC-KA-BLR-2026-9901'));
    assert.ok(payload.html.includes('Damaged Roads &amp; Potholes'));
    assert.ok(payload.html.includes('RESOLVED'));
    assert.ok(payload.html.includes('View My Complaint'));
    assert.ok(payload.html.includes('Thank you for helping us improve our city.'));
    assert.ok(!payload.html.includes('<script>alert(1)</script>'));
    assert.ok(payload.text.includes('https://civicconnect.example.com/?track=CC-KA-BLR-2026-9901'));
  });

  it('formats transactional SMS message matching required template', () => {
    const sms = buildResolutionSmsMessage({
      complaintId: 'CC-KA-BLR-2026-9901',
      category: 'water_supply',
      locationText: 'HSR Layout Sector 2',
    });
    assert.equal(
      sms,
      'CivicConnect: Your complaint CC-KA-BLR-2026-9901 regarding Irregular Water Supply / Pipe Leak at HSR Layout Sector 2 has been marked RESOLVED. Please log in to CivicConnect to view details and provide feedback.'
    );
  });

  it('masks email and phone recipients safely', () => {
    assert.equal(maskEmailAddress('ramesh@gmail.com'), 'ra***@gmail.com');
    assert.equal(maskNotificationRecipient('sms', '+919876543210'), '+91 ••••• ••210');
  });
});

describe('HMAC Webhook Signature Security', () => {
  it('accepts valid fresh signatures and rejects tampered payloads or expired timestamps', () => {
    const secret = 'test-webhook-secret-123';
    const body = JSON.stringify({ complaintId: 'CC-1', newStatus: 'Resolved' });
    const nowSec = 1765890000;
    const header = signWebhookPayload(secret, nowSec, body);

    assert.equal(verifyWebhookSignature(secret, header, body, nowSec * 1000), true);
    assert.equal(
      verifyWebhookSignature(secret, header, '{"complaintId":"CC-2","newStatus":"Resolved"}', nowSec * 1000),
      false
    );
    assert.equal(
      verifyWebhookSignature(secret, header, body, (nowSec + 600) * 1000),
      false
    );
    assert.equal(
      verifyWebhookSignature('wrong-secret', header, body, nowSec * 1000),
      false
    );
  });
});
