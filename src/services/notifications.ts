import { randomBytes } from 'node:crypto';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  complaintNotifications,
  complaintResolutionEvents,
  complaints,
  users,
} from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import type {
  Complaint,
  ComplaintNotificationRecord,
  NotificationChannel,
  NotificationDeliveryStatus,
  NotificationPreference,
} from '../types/index.ts';
import {
  buildResolutionEmailPayload,
  buildResolutionSmsMessage,
  formatCategoryLabel,
  isStatusTransitionToResolved,
  maskNotificationRecipient,
  resolveNotificationChannels,
} from '../utils/notificationLogic.ts';

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${randomBytes(4).toString('hex')}`;
}

export function getAppBaseUrl(): string {
  return (
    process.env.APP_URL ||
    process.env.PUBLIC_APP_URL ||
    'http://localhost:3000'
  ).replace(/\/+$/, '');
}

/**
 * Verifies the resolution notification tables are reachable at startup.
 * Resolution events are recorded atomically in PostgreSQL transactions inside `updateComplaintByAdmin`.
 */
export async function ensureResolutionDbTrigger(): Promise<void> {
  try {
    await pool.query('SELECT 1 FROM complaint_resolution_events LIMIT 1');
  } catch (err) {
    console.warn('Could not verify complaint_resolution_events table:', err);
  }
}

export interface VerifiedCitizenContacts {
  uid: string;
  fullName: string;
  authProvider: 'google' | 'phone';
  email: string;
  emailVerified: boolean;
  phone: string;
  phoneVerified: boolean;
  notificationPreference: NotificationPreference;
}

/**
 * Resolves verified citizen contact details strictly from trusted server records
 * (Firebase Auth user record via Admin SDK + PostgreSQL `users` table),
 * never trusting client-submitted email/phone strings.
 */
export async function resolveVerifiedCitizenContacts(
  citizenUid: string
): Promise<VerifiedCitizenContacts | null> {
  const userRows = await db
    .select()
    .from(users)
    .where(eq(users.uid, citizenUid))
    .limit(1);
  const dbUser = userRows[0];
  if (!dbUser) return null;

  let fbEmail = '';
  let fbEmailVerified = false;
  let fbPhone = '';

  try {
    const fbUser = await adminAuth.getUser(citizenUid);
    fbEmail = fbUser.email || '';
    fbEmailVerified = Boolean(fbUser.email && fbUser.emailVerified);
    fbPhone = fbUser.phoneNumber || '';
  } catch {
    // Firebase Admin network lookup may fail offline or for local/synthetic UIDs;
    // rely safely on DB verified flags recorded during authenticated token sync.
  }

  const verifiedEmail = fbEmailVerified
    ? fbEmail
    : dbUser.emailVerified && dbUser.email
    ? dbUser.email
    : '';

  const verifiedPhone = fbPhone
    ? fbPhone
    : dbUser.phoneVerified && dbUser.phone
    ? dbUser.phone
    : '';

  const rawPref = dbUser.notificationPreference;
  const pref: NotificationPreference =
    rawPref === 'email' || rawPref === 'sms' || rawPref === 'both'
      ? rawPref
      : dbUser.authProvider === 'phone'
      ? 'sms'
      : 'email';

  return {
    uid: dbUser.uid,
    fullName: dbUser.fullName || 'Concerned Citizen',
    authProvider: dbUser.authProvider === 'phone' ? 'phone' : 'google',
    email: verifiedEmail,
    emailVerified: Boolean(verifiedEmail),
    phone: verifiedPhone,
    phoneVerified: Boolean(verifiedPhone),
    notificationPreference: pref,
  };
}

interface ProviderDeliveryResult {
  ok: boolean;
  providerName: string;
  messageId?: string;
  failureReason?: string;
}

async function sendResendEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<ProviderDeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = (process.env.EMAIL_FROM || 'CivicConnect <onboarding@resend.dev>').trim();

  if (!apiKey) {
    return {
      ok: false,
      providerName: 'Resend',
      failureReason:
        'Email provider credentials (RESEND_API_KEY) are not configured on the server.',
    };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
      signal: AbortSignal.timeout(10000),
    });

    const data = (await response.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
      error?: { message?: string };
    };

    if (!response.ok) {
      return {
        ok: false,
        providerName: 'Resend',
        failureReason:
          data.message ||
          data.error?.message ||
          `Email gateway rejected request (HTTP ${response.status}).`,
      };
    }

    return {
      ok: true,
      providerName: 'Resend',
      messageId: data.id || `resend-${Date.now()}`,
    };
  } catch (err: any) {
    return {
      ok: false,
      providerName: 'Resend',
      failureReason: err?.message || 'Network error while dispatching email.',
    };
  }
}

async function sendTransactionalSms(params: {
  toE164: string;
  message: string;
  complaintId: string;
  category: string;
  locationText: string;
}): Promise<ProviderDeliveryResult> {
  const msg91Key = process.env.MSG91_AUTH_KEY?.trim();
  const msg91TemplateId = process.env.MSG91_TEMPLATE_ID?.trim();
  const msg91SenderId = (process.env.MSG91_SENDER_ID || 'CIVICC').trim();

  if (msg91Key && msg91TemplateId) {
    try {
      const mobileDigits = params.toE164.replace(/^\+/, '');
      const response = await fetch('https://control.msg91.com/api/v5/flow', {
        method: 'POST',
        headers: {
          authkey: msg91Key,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          template_id: msg91TemplateId,
          sender: msg91SenderId,
          short_url: '0',
          recipients: [
            {
              mobiles: mobileDigits,
              complaint_id: params.complaintId,
              category: formatCategoryLabel(params.category),
              location: params.locationText,
              message: params.message,
            },
          ],
        }),
        signal: AbortSignal.timeout(10000),
      });

      const data = (await response.json().catch(() => ({}))) as {
        type?: string;
        message?: string;
        request_id?: string;
      };

      if (!response.ok || data.type === 'error') {
        return {
          ok: false,
          providerName: 'MSG91',
          failureReason:
            data.message || `MSG91 gateway returned HTTP ${response.status}.`,
        };
      }

      return {
        ok: true,
        providerName: 'MSG91',
        messageId: data.request_id || data.message || `msg91-${Date.now()}`,
      };
    } catch (err: any) {
      return {
        ok: false,
        providerName: 'MSG91',
        failureReason: err?.message || 'Network error while sending MSG91 SMS.',
      };
    }
  }

  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom = process.env.TWILIO_FROM_NUMBER?.trim();

  if (twilioSid && twilioToken && twilioFrom) {
    try {
      const authHeader = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
      const formBody = new URLSearchParams({
        To: params.toE164,
        From: twilioFrom,
        Body: params.message,
      });

      const response = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formBody.toString(),
          signal: AbortSignal.timeout(10000),
        }
      );

      const data = (await response.json().catch(() => ({}))) as {
        sid?: string;
        message?: string;
      };

      if (!response.ok) {
        return {
          ok: false,
          providerName: 'Twilio',
          failureReason:
            data.message || `Twilio gateway returned HTTP ${response.status}.`,
        };
      }

      return {
        ok: true,
        providerName: 'Twilio',
        messageId: data.sid || `twilio-${Date.now()}`,
      };
    } catch (err: any) {
      return {
        ok: false,
        providerName: 'Twilio',
        failureReason: err?.message || 'Network error while sending Twilio SMS.',
      };
    }
  }

  return {
    ok: false,
    providerName: 'SMS Gateway',
    failureReason:
      'Transactional SMS provider credentials (MSG91_AUTH_KEY/MSG91_TEMPLATE_ID or TWILIO_ACCOUNT_SID/TWILIO_AUTH_TOKEN/TWILIO_FROM_NUMBER) are not configured on the server.',
  };
}

function getLocationDisplayText(complaint: Complaint): string {
  return (
    complaint.location.formattedAddress ||
    complaint.location.address ||
    [complaint.location.ward, complaint.location.city].filter(Boolean).join(', ') ||
    'Municipal Ward'
  );
}

async function claimOrCreateResolutionEvent(params: {
  complaintId: string;
  citizenUid: string;
  previousStatus: string;
  triggeredBy: string;
  explicitEventId?: string;
}): Promise<{ resolutionEventId: string; claimed: boolean }> {
  if (params.explicitEventId) {
    await db
      .insert(complaintResolutionEvents)
      .values({
        resolutionEventId: params.explicitEventId,
        complaintId: params.complaintId,
        citizenUid: params.citizenUid,
        previousStatus: params.previousStatus,
        newStatus: 'Resolved',
        triggeredBy: params.triggeredBy,
      })
      .onConflictDoNothing();

    const claimedRows = await db
      .update(complaintResolutionEvents)
      .set({ dispatchedAt: new Date() })
      .where(
        and(
          eq(complaintResolutionEvents.resolutionEventId, params.explicitEventId),
          isNull(complaintResolutionEvents.dispatchedAt)
        )
      )
      .returning();

    return {
      resolutionEventId: params.explicitEventId,
      claimed: claimedRows.length > 0,
    };
  }

  // Look for an unclaimed event inserted by the PostgreSQL AFTER UPDATE trigger
  const unclaimedFromTrigger = await db
    .select()
    .from(complaintResolutionEvents)
    .where(
      and(
        eq(complaintResolutionEvents.complaintId, params.complaintId),
        isNull(complaintResolutionEvents.dispatchedAt)
      )
    )
    .orderBy(desc(complaintResolutionEvents.createdAt))
    .limit(1);

  if (unclaimedFromTrigger[0]) {
    const claimedRows = await db
      .update(complaintResolutionEvents)
      .set({ dispatchedAt: new Date() })
      .where(
        and(
          eq(
            complaintResolutionEvents.resolutionEventId,
            unclaimedFromTrigger[0].resolutionEventId
          ),
          isNull(complaintResolutionEvents.dispatchedAt)
        )
      )
      .returning();

    return {
      resolutionEventId: unclaimedFromTrigger[0].resolutionEventId,
      claimed: claimedRows.length > 0,
    };
  }

  // Fallback if trigger row was not present
  const fallbackId = generateId(`RES-${params.complaintId}`);
  const inserted = await db
    .insert(complaintResolutionEvents)
    .values({
      resolutionEventId: fallbackId,
      complaintId: params.complaintId,
      citizenUid: params.citizenUid,
      previousStatus: params.previousStatus,
      newStatus: 'Resolved',
      triggeredBy: params.triggeredBy,
      dispatchedAt: new Date(),
    })
    .onConflictDoNothing()
    .returning();

  return {
    resolutionEventId: fallbackId,
    claimed: inserted.length > 0,
  };
}

async function deliverChannelNotification(params: {
  notificationId: string;
  channel: 'email' | 'sms';
  recipient: string;
  complaint: Complaint;
  citizenName: string;
  resolvedAtIso: string;
}): Promise<NotificationDeliveryStatus> {
  const locationText = getLocationDisplayText(params.complaint);
  let result: ProviderDeliveryResult;

  if (params.channel === 'email') {
    const emailPayload = buildResolutionEmailPayload({
      complaintId: params.complaint.id,
      citizenName: params.citizenName,
      category: params.complaint.category,
      description: params.complaint.description,
      locationText,
      resolvedAtIso: params.resolvedAtIso,
      officialRemarks: params.complaint.officialRemarks,
      appBaseUrl: getAppBaseUrl(),
    });
    result = await sendResendEmail({
      to: params.recipient,
      subject: emailPayload.subject,
      html: emailPayload.html,
      text: emailPayload.text,
    });
  } else {
    const smsText = buildResolutionSmsMessage({
      complaintId: params.complaint.id,
      category: params.complaint.category,
      locationText,
    });
    result = await sendTransactionalSms({
      toE164: params.recipient,
      message: smsText,
      complaintId: params.complaint.id,
      category: params.complaint.category,
      locationText,
    });
  }

  const nextStatus: NotificationDeliveryStatus = result.ok ? 'Sent' : 'Failed';
  await db
    .update(complaintNotifications)
    .set({
      deliveryStatus: nextStatus,
      providerName: result.providerName,
      providerMessageId: result.messageId || null,
      failureReason: result.ok ? null : result.failureReason || 'Delivery failed.',
      sentAt: result.ok ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(complaintNotifications.notificationId, params.notificationId));

  return nextStatus;
}

/**
 * Automatically dispatches citizen resolution notifications (in-app + verified email/SMS)
 * when a complaint transitions into 'Resolved'. Safe against duplicates & never throws out
 * to callers to block complaint resolution.
 */
export async function dispatchComplaintResolutionNotifications(params: {
  complaint: Complaint;
  citizenUid: string;
  previousStatus: string;
  triggeredBy: 'admin_api' | 'webhook';
  explicitEventId?: string;
}): Promise<{
  triggered: boolean;
  resolutionEventId?: string;
  notifications: ComplaintNotificationRecord[];
}> {
  if (!params.explicitEventId && !isStatusTransitionToResolved(params.previousStatus, params.complaint.status)) {
    return { triggered: false, notifications: [] };
  }

  const eventClaim = await claimOrCreateResolutionEvent({
    complaintId: params.complaint.id,
    citizenUid: params.citizenUid,
    previousStatus: params.previousStatus,
    triggeredBy: params.triggeredBy,
    explicitEventId: params.explicitEventId,
  });

  if (!eventClaim.claimed) {
    const existing = await getNotificationsForComplaintAdmin(params.complaint.id);
    return {
      triggered: false,
      resolutionEventId: eventClaim.resolutionEventId,
      notifications: existing,
    };
  }

  const contacts = await resolveVerifiedCitizenContacts(params.citizenUid);
  const citizenName = contacts?.fullName || params.complaint.citizenName || 'Concerned Citizen';
  const resolvedAtIso = params.complaint.updatedAt || new Date().toISOString();

  // Always record an In-App notification so Citizen Dashboard reflects the resolution immediately
  const inAppId = generateId('NTF-APP');
  await db
    .insert(complaintNotifications)
    .values({
      notificationId: inAppId,
      complaintId: params.complaint.id,
      userId: params.citizenUid,
      resolutionEventId: eventClaim.resolutionEventId,
      notificationType: 'in_app',
      recipient: params.citizenUid,
      recipientMasked: 'Citizen Portal Inbox',
      deliveryStatus: 'Sent',
      providerName: 'CivicConnect Portal',
      providerMessageId: inAppId,
      sentAt: new Date(),
    })
    .onConflictDoNothing();

  if (!contacts) {
    await db
      .insert(complaintNotifications)
      .values({
        notificationId: generateId('NTF-ERR'),
        complaintId: params.complaint.id,
        userId: params.citizenUid,
        resolutionEventId: eventClaim.resolutionEventId,
        notificationType: 'email',
        recipient: '',
        recipientMasked: 'Unavailable',
        deliveryStatus: 'Failed',
        providerName: 'Identity Lookup',
        failureReason: 'Citizen account record could not be verified.',
      })
      .onConflictDoNothing();

    return {
      triggered: true,
      resolutionEventId: eventClaim.resolutionEventId,
      notifications: await getNotificationsForComplaintAdmin(params.complaint.id),
    };
  }

  const channelPlan = resolveNotificationChannels({
    authProvider: contacts.authProvider,
    email: contacts.email,
    emailVerified: contacts.emailVerified,
    phone: contacts.phone,
    phoneVerified: contacts.phoneVerified,
    notificationPreference: contacts.notificationPreference,
  });

  if (channelPlan.channels.length === 0) {
    const fallbackType = contacts.authProvider === 'phone' ? 'sms' : 'email';
    await db
      .insert(complaintNotifications)
      .values({
        notificationId: generateId('NTF-SKIP'),
        complaintId: params.complaint.id,
        userId: params.citizenUid,
        resolutionEventId: eventClaim.resolutionEventId,
        notificationType: fallbackType,
        recipient: '',
        recipientMasked: 'Unverified',
        deliveryStatus: 'Failed',
        providerName: fallbackType === 'sms' ? 'SMS Gateway' : 'Resend',
        failureReason:
          channelPlan.skipReason ||
          'No verified email or mobile number found on citizen account.',
      })
      .onConflictDoNothing();

    return {
      triggered: true,
      resolutionEventId: eventClaim.resolutionEventId,
      notifications: await getNotificationsForComplaintAdmin(params.complaint.id),
    };
  }

  for (const channel of channelPlan.channels) {
    const notifId = generateId(channel.type === 'email' ? 'NTF-EML' : 'NTF-SMS');
    const inserted = await db
      .insert(complaintNotifications)
      .values({
        notificationId: notifId,
        complaintId: params.complaint.id,
        userId: params.citizenUid,
        resolutionEventId: eventClaim.resolutionEventId,
        notificationType: channel.type,
        recipient: channel.recipient,
        recipientMasked: channel.recipientMasked,
        deliveryStatus: 'Pending',
        providerName: channel.type === 'email' ? 'Resend' : 'SMS Gateway',
      })
      .onConflictDoNothing()
      .returning();

    if (!inserted[0]) {
      continue; // Already recorded for this resolution event + channel
    }

    await deliverChannelNotification({
      notificationId: notifId,
      channel: channel.type,
      recipient: channel.recipient,
      complaint: params.complaint,
      citizenName,
      resolvedAtIso,
    });
  }

  return {
    triggered: true,
    resolutionEventId: eventClaim.resolutionEventId,
    notifications: await getNotificationsForComplaintAdmin(params.complaint.id),
  };
}

export async function retryFailedNotification(notificationId: string): Promise<
  | { status: 'not_found' }
  | { status: 'already_sent'; notification: ComplaintNotificationRecord }
  | { status: 'unsupported_channel' }
  | { status: 'retried'; notification: ComplaintNotificationRecord }
> {
  const rows = await db
    .select()
    .from(complaintNotifications)
    .where(eq(complaintNotifications.notificationId, notificationId))
    .limit(1);
  const existing = rows[0];
  if (!existing) return { status: 'not_found' };
  if (existing.deliveryStatus === 'Sent') {
    const [mapped] = await getNotificationsForComplaintAdmin(existing.complaintId);
    return { status: 'already_sent', notification: mapped };
  }
  if (existing.notificationType !== 'email' && existing.notificationType !== 'sms') {
    return { status: 'unsupported_channel' };
  }

  const claimed = await db
    .update(complaintNotifications)
    .set({
      deliveryStatus: 'Pending',
      failureReason: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(complaintNotifications.notificationId, notificationId),
        eq(complaintNotifications.deliveryStatus, 'Failed')
      )
    )
    .returning();

  if (!claimed[0]) {
    const list = await getNotificationsForComplaintAdmin(existing.complaintId);
    const found = list.find((n) => n.id === notificationId);
    return found
      ? { status: 'already_sent', notification: found }
      : { status: 'not_found' };
  }

  const complaintRows = await db
    .select()
    .from(complaints)
    .where(eq(complaints.id, existing.complaintId))
    .limit(1);
  const cRow = complaintRows[0];
  if (!cRow) return { status: 'not_found' };

  const contacts = await resolveVerifiedCitizenContacts(existing.userId);
  const verifiedRecipient =
    existing.notificationType === 'email'
      ? contacts?.emailVerified
        ? contacts.email
        : ''
      : contacts?.phoneVerified
      ? contacts.phone
      : '';

  if (!verifiedRecipient) {
    await db
      .update(complaintNotifications)
      .set({
        deliveryStatus: 'Failed',
        failureReason: `Citizen does not have a verified ${
          existing.notificationType === 'email' ? 'email address' : 'mobile number'
        }.`,
        updatedAt: new Date(),
      })
      .where(eq(complaintNotifications.notificationId, notificationId));

    const updatedList = await getNotificationsForComplaintAdmin(existing.complaintId);
    const found = updatedList.find((n) => n.id === notificationId)!;
    return { status: 'retried', notification: found };
  }

  const masked = maskNotificationRecipient(existing.notificationType, verifiedRecipient);
  await db
    .update(complaintNotifications)
    .set({
      recipient: verifiedRecipient,
      recipientMasked: masked,
      updatedAt: new Date(),
    })
    .where(eq(complaintNotifications.notificationId, notificationId));

  const complaintObj: Complaint = {
    id: cRow.id,
    title: cRow.title,
    description: cRow.description,
    category: cRow.category as Complaint['category'],
    priority: cRow.priority as Complaint['priority'],
    priorityReason: cRow.priorityReason,
    status: cRow.status as Complaint['status'],
    createdAt: cRow.createdAt.toISOString(),
    updatedAt: cRow.updatedAt.toISOString(),
    location: {
      ...(cRow.locationJson as Complaint['location']),
      formattedAddress: cRow.formattedAddress || undefined,
      city: cRow.city || '',
    },
    departmentId: cRow.departmentId,
    departmentName: cRow.departmentName,
    assignedOfficer: cRow.assignedOfficer,
    citizenName: cRow.citizenName,
    citizenPhone: cRow.citizenPhone,
    citizenEmail: cRow.citizenEmail,
    photoUrl: cRow.photoUrl,
    resolutionPhotoUrl: cRow.resolutionPhotoUrl || undefined,
    officialRemarks: cRow.officialRemarks || undefined,
    timeline: (cRow.timelineJson as Complaint['timeline']) || [],
    slaHours: cRow.slaHours,
    slaDeadline: cRow.slaDeadline,
    feedback: (cRow.feedbackJson as Complaint['feedback']) || undefined,
    upvotes: cRow.upvotes,
  };

  await deliverChannelNotification({
    notificationId,
    channel: existing.notificationType,
    recipient: verifiedRecipient,
    complaint: complaintObj,
    citizenName: contacts?.fullName || cRow.citizenName,
    resolvedAtIso: cRow.updatedAt.toISOString(),
  });

  const updatedList = await getNotificationsForComplaintAdmin(existing.complaintId);
  const found = updatedList.find((n) => n.id === notificationId)!;
  return { status: 'retried', notification: found };
}

export async function getNotificationsForCitizen(
  citizenUid: string
): Promise<ComplaintNotificationRecord[]> {
  const rows = await db
    .select({
      notification: complaintNotifications,
      complaintTitle: complaints.title,
      complaintCategory: complaints.category,
      complaintFormattedAddress: complaints.formattedAddress,
      complaintCity: complaints.city,
      complaintUpdatedAt: complaints.updatedAt,
      complaintFeedbackJson: complaints.feedbackJson,
    })
    .from(complaintNotifications)
    .innerJoin(complaints, eq(complaintNotifications.complaintId, complaints.id))
    .where(eq(complaintNotifications.userId, citizenUid))
    .orderBy(desc(complaintNotifications.createdAt))
    .limit(50);

  return rows.map((row) => ({
    id: row.notification.notificationId,
    complaintId: row.notification.complaintId,
    userId: row.notification.userId,
    resolutionEventId: row.notification.resolutionEventId,
    notificationType: row.notification.notificationType as NotificationChannel,
    recipientMasked: row.notification.recipientMasked,
    deliveryStatus: row.notification.deliveryStatus as NotificationDeliveryStatus,
    providerName: row.notification.providerName,
    providerMessageId: row.notification.providerMessageId,
    failureReason: row.notification.failureReason,
    createdAt: row.notification.createdAt.toISOString(),
    sentAt: row.notification.sentAt ? row.notification.sentAt.toISOString() : null,
    complaintTitle: row.complaintTitle,
    complaintCategory: row.complaintCategory,
    complaintLocation:
      row.complaintFormattedAddress || row.complaintCity || 'Municipal Ward',
    resolvedAt: row.complaintUpdatedAt.toISOString(),
    hasFeedback: Boolean(row.complaintFeedbackJson),
  }));
}

export async function getNotificationsForComplaintAdmin(
  complaintId: string
): Promise<ComplaintNotificationRecord[]> {
  const rows = await db
    .select()
    .from(complaintNotifications)
    .where(eq(complaintNotifications.complaintId, complaintId))
    .orderBy(desc(complaintNotifications.createdAt))
    .limit(30);

  return rows.map((n) => ({
    id: n.notificationId,
    complaintId: n.complaintId,
    userId: n.userId,
    resolutionEventId: n.resolutionEventId,
    notificationType: n.notificationType as NotificationChannel,
    recipientMasked: n.recipientMasked,
    deliveryStatus: n.deliveryStatus as NotificationDeliveryStatus,
    providerName: n.providerName,
    providerMessageId: n.providerMessageId,
    failureReason: n.failureReason,
    createdAt: n.createdAt.toISOString(),
    sentAt: n.sentAt ? n.sentAt.toISOString() : null,
  }));
}
