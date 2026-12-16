import { createHmac, timingSafeEqual } from 'node:crypto';
import type {
  ComplaintCategory,
  ComplaintStatus,
  NotificationPreference,
} from '../types/index.ts';
import { maskIndianPhone, normalizeIndianPhone } from './authValidation.ts';

export const CATEGORY_DISPLAY_LABELS: Record<ComplaintCategory | string, string> = {
  roads_potholes: 'Damaged Roads & Potholes',
  garbage_dumping: 'Improper Garbage Collection',
  drainage_sewage: 'Overflowing Drainage & Sewage',
  water_supply: 'Irregular Water Supply / Pipe Leak',
  streetlights_electricity: 'Broken Streetlights & Electrical Hazard',
  public_sanitation: 'Poor Public Sanitation',
  illegal_dumping: 'Illegal Waste Dumping',
  damaged_infrastructure: 'Damaged Public Infrastructure',
  waterlogging_floods: 'Waterlogging & Flooding',
};

export function formatCategoryLabel(category: string): string {
  return CATEGORY_DISPLAY_LABELS[category] || category.replace(/_/g, ' ');
}

export function isValidEmailAddress(email: string): boolean {
  const trimmed = (email || '').trim();
  return Boolean(trimmed) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function maskEmailAddress(email: string): string {
  const trimmed = (email || '').trim();
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0) return '***';
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  if (!domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

export function maskNotificationRecipient(
  channel: 'email' | 'sms' | 'in_app',
  recipient: string
): string {
  if (channel === 'email') return maskEmailAddress(recipient);
  if (channel === 'sms') return maskIndianPhone(recipient);
  return 'Citizen Portal Inbox';
}

export function escapeHtml(raw: string): string {
  return (raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isStatusTransitionToResolved(
  previousStatus: string | ComplaintStatus | null | undefined,
  newStatus: string | ComplaintStatus
): boolean {
  return newStatus === 'Resolved' && previousStatus !== 'Resolved';
}

export interface CitizenContactProfile {
  authProvider: 'google' | 'phone';
  email: string;
  emailVerified: boolean;
  phone: string;
  phoneVerified: boolean;
  notificationPreference?: NotificationPreference | string | null;
}

export interface ResolvedChannelPlan {
  channels: Array<{ type: 'email' | 'sms'; recipient: string; recipientMasked: string }>;
  effectivePreference: NotificationPreference;
  skipReason?: string;
}

/**
 * Resolves which external delivery channels should be triggered based strictly
 * on server-verified contact records and the citizen's saved preference:
 * - Case A: Google login (only verified email) -> Email
 * - Case B: Mobile OTP login (only verified phone) -> SMS
 * - Case C: Both verified contacts -> Respect citizen preference ('email' | 'sms' | 'both')
 */
export function resolveNotificationChannels(profile: CitizenContactProfile): ResolvedChannelPlan {
  const verifiedEmail =
    profile.emailVerified && isValidEmailAddress(profile.email)
      ? profile.email.trim()
      : null;

  const normalizedPhone = normalizeIndianPhone(profile.phone || '');
  const verifiedPhone =
    profile.phoneVerified && normalizedPhone ? normalizedPhone : null;

  const rawPref = profile.notificationPreference;
  const normalizedPref: NotificationPreference =
    rawPref === 'email' || rawPref === 'sms' || rawPref === 'both'
      ? rawPref
      : profile.authProvider === 'phone'
      ? 'sms'
      : 'email';

  if (!verifiedEmail && !verifiedPhone) {
    return {
      channels: [],
      effectivePreference: normalizedPref,
      skipReason: 'No verified email address or verified mobile number on citizen account.',
    };
  }

  // Case A: Only verified email exists
  if (verifiedEmail && !verifiedPhone) {
    return {
      channels: [
        {
          type: 'email',
          recipient: verifiedEmail,
          recipientMasked: maskEmailAddress(verifiedEmail),
        },
      ],
      effectivePreference: 'email',
    };
  }

  // Case B: Only verified mobile number exists
  if (!verifiedEmail && verifiedPhone) {
    return {
      channels: [
        {
          type: 'sms',
          recipient: verifiedPhone,
          recipientMasked: maskIndianPhone(verifiedPhone),
        },
      ],
      effectivePreference: 'sms',
    };
  }

  // Case C: Both verified email and verified mobile number exist
  const channels: Array<{ type: 'email' | 'sms'; recipient: string; recipientMasked: string }> = [];
  if ((normalizedPref === 'email' || normalizedPref === 'both') && verifiedEmail) {
    channels.push({
      type: 'email',
      recipient: verifiedEmail,
      recipientMasked: maskEmailAddress(verifiedEmail),
    });
  }
  if ((normalizedPref === 'sms' || normalizedPref === 'both') && verifiedPhone) {
    channels.push({
      type: 'sms',
      recipient: verifiedPhone,
      recipientMasked: maskIndianPhone(verifiedPhone),
    });
  }

  return {
    channels,
    effectivePreference: normalizedPref,
  };
}

export function validateNotificationPreferenceForUser(
  requested: unknown,
  contacts: { emailVerified: boolean; phoneVerified: boolean }
): { valid: boolean; preference?: NotificationPreference; error?: string } {
  if (requested !== 'email' && requested !== 'sms' && requested !== 'both') {
    return { valid: false, error: 'Notification preference must be email, sms, or both.' };
  }
  if (requested === 'email' && !contacts.emailVerified) {
    return { valid: false, error: 'Cannot select Email notifications without a verified email address.' };
  }
  if (requested === 'sms' && !contacts.phoneVerified) {
    return { valid: false, error: 'Cannot select SMS notifications without a verified mobile number.' };
  }
  if (requested === 'both' && (!contacts.emailVerified || !contacts.phoneVerified)) {
    return {
      valid: false,
      error: 'Both verified email and verified mobile number are required for dual notifications.',
    };
  }
  return { valid: true, preference: requested };
}

export interface ResolutionEmailInput {
  complaintId: string;
  citizenName: string;
  category: string;
  description: string;
  locationText: string;
  resolvedAtIso: string;
  officialRemarks?: string;
  appBaseUrl: string;
}

export const RESOLUTION_EMAIL_SUBJECT = 'CivicConnect – Your Complaint Has Been Resolved';

export function buildResolutionComplaintUrl(appBaseUrl: string, complaintId: string): string {
  const cleanBase = (appBaseUrl || 'http://localhost:3000').replace(/\/+$/, '');
  return `${cleanBase}/?track=${encodeURIComponent(complaintId)}`;
}

export function formatIndianDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }) + ' IST';
}

export function buildResolutionEmailPayload(input: ResolutionEmailInput): {
  subject: string;
  text: string;
  html: string;
  trackUrl: string;
} {
  const categoryLabel = formatCategoryLabel(input.category);
  const formattedDate = formatIndianDateTime(input.resolvedAtIso);
  const trackUrl = buildResolutionComplaintUrl(input.appBaseUrl, input.complaintId);
  const safeDescription = (input.description || '').trim();
  const safeLocation = (input.locationText || 'Municipal Ward').trim();
  const safeRemarks = (input.officialRemarks || '').trim();

  const textLines = [
    'Dear Citizen,',
    '',
    'Your civic complaint has been successfully marked as resolved.',
    '',
    `Complaint ID: ${input.complaintId}`,
    `Issue: ${categoryLabel}`,
    `Location: ${safeLocation}`,
    'Status: RESOLVED',
    `Resolution Date: ${formattedDate}`,
    ...(safeDescription ? [`Description: ${safeDescription}`] : []),
    ...(safeRemarks ? [`Official Remarks: ${safeRemarks}`] : []),
    '',
    'Please visit CivicConnect to view the complaint details and submit your feedback.',
    `View Complaint: ${trackUrl}`,
    '',
    'Thank you for helping us improve our city.',
    '',
    'Regards,',
    'CivicConnect Team.',
  ];

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(RESOLUTION_EMAIL_SUBJECT)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F6F8FB;font-family:Inter,Arial,sans-serif;color:#10243A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:#10243A;padding:24px 28px;color:#ffffff;">
              <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#F28C28;font-weight:700;">
                CivicConnect – Smart Public Grievance System
              </div>
              <h1 style="margin:8px 0 4px;font-size:20px;line-height:1.3;color:#ffffff;">
                Your Complaint Has Been Resolved
              </h1>
              <div style="font-size:12px;color:#cbd5e1;">
                Your City. Your Voice. Our Responsibility.
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;font-size:14px;line-height:1.6;">
              <p style="margin:0 0 14px;">Dear Citizen,</p>
              <p style="margin:0 0 18px;color:#334155;">
                Your civic complaint has been successfully marked as resolved.
              </p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F8FAFC;border:1px solid #e2e8f0;border-radius:12px;padding:16px;font-size:13px;">
                <tr>
                  <td style="padding:6px 0;color:#64748b;width:140px;">Complaint ID</td>
                  <td style="padding:6px 0;font-weight:700;color:#10243A;font-family:monospace;">${escapeHtml(input.complaintId)}</td>
                </tr>
                <tr>
                  <td style="padding:6px 0;color:#64748b;">Issue</td>
                  <td style="padding:6px 0;font-weight:600;color:#10243A;">${escapeHtml(categoryLabel)}</td>
                </tr>
                <tr>
                  <td style="padding:6px 0;color:#64748b;vertical-align:top;">Location</td>
                  <td style="padding:6px 0;color:#334155;">${escapeHtml(safeLocation)}</td>
                </tr>
                <tr>
                  <td style="padding:6px 0;color:#64748b;">Status</td>
                  <td style="padding:6px 0;"><span style="display:inline-block;background:#dcfce7;color:#166534;font-weight:700;padding:2px 10px;border-radius:6px;font-size:12px;">RESOLVED</span></td>
                </tr>
                <tr>
                  <td style="padding:6px 0;color:#64748b;">Resolution Date</td>
                  <td style="padding:6px 0;font-weight:600;color:#10243A;">${escapeHtml(formattedDate)}</td>
                </tr>
                ${
                  safeDescription
                    ? `<tr>
                  <td style="padding:6px 0;color:#64748b;vertical-align:top;">Description</td>
                  <td style="padding:6px 0;color:#334155;">${escapeHtml(safeDescription)}</td>
                </tr>`
                    : ''
                }
                ${
                  safeRemarks
                    ? `<tr>
                  <td style="padding:6px 0;color:#64748b;vertical-align:top;">Official Remarks</td>
                  <td style="padding:6px 0;color:#334155;">${escapeHtml(safeRemarks)}</td>
                </tr>`
                    : ''
                }
              </table>

              <p style="margin:18px 0 14px;color:#334155;">
                Please visit CivicConnect to view the complaint details and submit your feedback.
              </p>

              <div style="margin:18px 0 18px;text-align:center;">
                <a href="${escapeHtml(trackUrl)}" style="display:inline-block;background:#F28C28;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:10px;">
                  View My Complaint
                </a>
              </div>

              <p style="margin:0 0 10px;color:#334155;">Thank you for helping us improve our city.</p>
              <p style="margin:0;color:#10243A;">Regards,<br /><strong>CivicConnect Team.</strong></p>
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;padding:16px 28px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;text-align:center;">
              <strong>CivicConnect</strong> – Smart Public Grievance and Civic Issue Reporting System
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject: RESOLUTION_EMAIL_SUBJECT,
    text: textLines.join('\n'),
    html,
    trackUrl,
  };
}

export function buildResolutionSmsMessage(input: {
  complaintId: string;
  category: string;
  locationText: string;
}): string {
  const cleanCategory = formatCategoryLabel(input.category)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
  const cleanLocation = (input.locationText || 'your ward')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 64);
  return `CivicConnect: Your complaint ${input.complaintId} regarding ${cleanCategory} at ${cleanLocation} has been marked RESOLVED. Please log in to CivicConnect to view details and provide feedback.`;
}

export function signWebhookPayload(
  secret: string,
  timestampSec: number,
  rawBody: string
): string {
  const signedPayload = `${timestampSec}.${rawBody}`;
  const hmac = createHmac('sha256', secret).update(signedPayload).digest('hex');
  return `t=${timestampSec},v1=${hmac}`;
}

export function verifyWebhookSignature(
  secret: string,
  signatureHeader: string | undefined,
  rawBody: string,
  nowMs: number = Date.now(),
  toleranceSec: number = 300
): boolean {
  if (!secret || !signatureHeader) return false;

  const parts = Object.fromEntries(
    signatureHeader
      .split(',')
      .map((part) => part.trim().split('='))
      .filter(([k, v]) => Boolean(k) && Boolean(v))
  );

  const ts = Number(parts.t);
  const providedSig = parts.v1;
  if (!Number.isFinite(ts) || !providedSig || !/^[a-f0-9]{64}$/i.test(providedSig)) {
    return false;
  }

  const ageSec = Math.abs(Math.floor(nowMs / 1000) - ts);
  if (ageSec > toleranceSec) {
    return false;
  }

  const expectedHex = createHmac('sha256', secret)
    .update(`${ts}.${rawBody}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const providedBuf = Buffer.from(providedSig, 'hex');
  if (expectedBuf.length !== providedBuf.length) return false;
  return timingSafeEqual(expectedBuf, providedBuf);
}
