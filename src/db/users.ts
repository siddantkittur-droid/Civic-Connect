import { desc, eq } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { db } from './index.ts';
import { complaintResolutionEvents, complaints, users } from './schema.ts';
import type { Complaint, ComplaintFeedback, ComplaintStatus, ComplaintTimelineEvent } from '../types/index.ts';

export type AuthProviderType = 'google' | 'phone';
export type UserRoleType = 'citizen' | 'admin';

export interface SyncUserInput {
  uid: string;
  email: string;
  emailVerified: boolean;
  phone: string;
  fullName: string;
  authProvider: AuthProviderType;
}

function getConfiguredAdminEmails(): Set<string> {
  const raw = process.env['ADMIN_EMAILS'] || '';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
}

/**
 * Atomically retrieves or creates a user profile keyed on verified Firebase UID.
 * - Public logins always initialize as 'citizen'.
 * - Never auto-merges two distinct UIDs.
 * - Only promotes to 'admin' when email is verified AND matches server-side ADMIN_EMAILS.
 * - Never resets an existing admin back to 'citizen' on login.
 */
export async function syncAuthenticatedUser(input: SyncUserInput) {
  try {
    const existingRows = await db
      .select()
      .from(users)
      .where(eq(users.uid, input.uid))
      .limit(1);

    const existing = existingRows[0];
    const adminEmails = getConfiguredAdminEmails();
    const isAllowlistedAdmin =
      input.emailVerified && Boolean(input.email) && adminEmails.has(input.email.toLowerCase());

    const hasVerifiedEmail = Boolean(input.emailVerified && input.email.trim());
    const hasVerifiedPhone = Boolean(input.phone.trim());
    const defaultPreference =
      input.authProvider === 'phone'
        ? hasVerifiedPhone
          ? 'sms'
          : 'email'
        : hasVerifiedEmail
        ? 'email'
        : 'sms';

    if (!existing) {
      const hasName = input.fullName.trim().length >= 2;
      const initialRole: UserRoleType = isAllowlistedAdmin ? 'admin' : 'citizen';
      const profileCompleted =
        input.authProvider === 'google' ? hasName && Boolean(input.email) : hasName;

      const inserted = await db
        .insert(users)
        .values({
          uid: input.uid,
          fullName: input.fullName.trim(),
          email: input.email.trim(),
          phone: input.phone.trim(),
          emailVerified: hasVerifiedEmail,
          phoneVerified: hasVerifiedPhone,
          notificationPreference: defaultPreference,
          authProvider: input.authProvider,
          role: initialRole,
          profileCompleted,
          city: 'Bengaluru',
          ward: 'Ward 82 (Indiranagar)',
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            lastLoginAt: new Date(),
            updatedAt: new Date(),
          },
        })
        .returning();

      return inserted[0];
    }

    const nextFullName = existing.fullName || input.fullName.trim();
    const nextEmail = existing.email || input.email.trim();
    const nextPhone = existing.phone || input.phone.trim();
    const nextEmailVerified = Boolean(existing.emailVerified || hasVerifiedEmail);
    const nextPhoneVerified = Boolean(existing.phoneVerified || hasVerifiedPhone);
    const nextNotificationPreference = existing.notificationPreference || defaultPreference;
    const nextRole: UserRoleType =
      existing.role === 'admin' || isAllowlistedAdmin ? 'admin' : 'citizen';
    const nextProfileCompleted =
      existing.profileCompleted ||
      (input.authProvider === 'google'
        ? nextFullName.length >= 2 && Boolean(nextEmail)
        : nextFullName.length >= 2);

    const updated = await db
      .update(users)
      .set({
        fullName: nextFullName,
        email: nextEmail,
        phone: nextPhone,
        emailVerified: nextEmailVerified,
        phoneVerified: nextPhoneVerified,
        notificationPreference: nextNotificationPreference,
        role: nextRole,
        profileCompleted: nextProfileCompleted,
        lastLoginAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.uid, input.uid))
      .returning();

    return updated[0];
  } catch (error) {
    console.error('Database user sync failed:', error);
    throw new Error('Failed to synchronize user profile.', { cause: error });
  }
}

export async function getUserByUid(uid: string) {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database getUserByUid failed:', error);
    throw new Error('Failed to load user profile.', { cause: error });
  }
}

export async function updateCitizenProfile(
  uid: string,
  updates: {
    fullName: string;
    email?: string;
    city: string;
    ward: string;
    notificationPreference?: 'email' | 'sms' | 'both';
  }
) {
  try {
    const existing = await getUserByUid(uid);
    if (!existing) return null;

    const nextEmail = updates.email !== undefined ? updates.email.trim() : existing.email;
    const keepEmailVerified =
      nextEmail.toLowerCase() === (existing.email || '').trim().toLowerCase()
        ? existing.emailVerified
        : false;

    const updated = await db
      .update(users)
      .set({
        fullName: updates.fullName.trim(),
        email: nextEmail,
        emailVerified: keepEmailVerified,
        notificationPreference:
          updates.notificationPreference || existing.notificationPreference || 'email',
        city: updates.city.trim(),
        ward: updates.ward.trim(),
        profileCompleted: updates.fullName.trim().length >= 2,
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning();

    return updated[0] ?? null;
  } catch (error) {
    console.error('Database profile update failed:', error);
    throw new Error('Failed to update user profile.', { cause: error });
  }
}

export async function listAllUsersForAdmin() {
  try {
    return await db
      .select({
        id: users.id,
        uid: users.uid,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        emailVerified: users.emailVerified,
        phoneVerified: users.phoneVerified,
        notificationPreference: users.notificationPreference,
        authProvider: users.authProvider,
        role: users.role,
        profileCompleted: users.profileCompleted,
        city: users.city,
        ward: users.ward,
        createdAt: users.createdAt,
        lastLoginAt: users.lastLoginAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(200);
  } catch (error) {
    console.error('Database listAllUsersForAdmin failed:', error);
    throw new Error('Failed to retrieve user directory.', { cause: error });
  }
}

export async function updateUserRoleByAdmin(targetUid: string, role: UserRoleType) {
  try {
    const updated = await db
      .update(users)
      .set({
        role,
        updatedAt: new Date(),
      })
      .where(eq(users.uid, targetUid))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error('Database updateUserRoleByAdmin failed:', error);
    throw new Error('Failed to update user role.', { cause: error });
  }
}

function mapDbComplaint(row: typeof complaints.$inferSelect): Complaint {
  const baseLocation = (row.locationJson as Complaint['location']) || {
    lat: row.latitude ?? 0,
    lng: row.longitude ?? 0,
    address: row.formattedAddress || '',
    ward: '',
    city: row.city || '',
  };

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category as Complaint['category'],
    priority: row.priority as Complaint['priority'],
    priorityReason: row.priorityReason,
    status: row.status as ComplaintStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    location: {
      ...baseLocation,
      lat: row.latitude ?? baseLocation.lat,
      lng: row.longitude ?? baseLocation.lng,
      address: baseLocation.address || row.formattedAddress || '',
      formattedAddress: row.formattedAddress || baseLocation.formattedAddress || baseLocation.address,
      city: row.city || baseLocation.city,
      district: row.district || baseLocation.district || '',
      state: row.state || baseLocation.state || '',
      pincode: row.postalCode || baseLocation.pincode || '',
      country: row.country || baseLocation.country || '',
      accuracyMeters:
        row.locationAccuracyMeters !== null && row.locationAccuracyMeters !== undefined
          ? row.locationAccuracyMeters
          : baseLocation.accuracyMeters ?? null,
      source:
        row.locationSource === 'gps' || row.locationSource === 'manual'
          ? row.locationSource
          : baseLocation.source,
      capturedAt:
        row.locationCapturedAt instanceof Date
          ? row.locationCapturedAt.toISOString()
          : baseLocation.capturedAt,
    },
    departmentId: row.departmentId,
    departmentName: row.departmentName,
    assignedOfficer: row.assignedOfficer,
    citizenName: row.citizenName,
    citizenPhone: row.citizenPhone,
    citizenEmail: row.citizenEmail,
    photoUrl: row.photoUrl,
    resolutionPhotoUrl: row.resolutionPhotoUrl || undefined,
    officialRemarks: row.officialRemarks || undefined,
    timeline: row.timelineJson as ComplaintTimelineEvent[],
    slaHours: row.slaHours,
    slaDeadline: row.slaDeadline,
    feedback: (row.feedbackJson as ComplaintFeedback | null) || undefined,
    upvotes: row.upvotes,
  };
}

export async function createComplaintRecord(citizenUid: string, complaint: Complaint) {
  try {
    const loc = complaint.location;
    const capturedAtDate = loc.capturedAt ? new Date(loc.capturedAt) : new Date();
    const safeCapturedAt = Number.isNaN(capturedAtDate.getTime()) ? new Date() : capturedAtDate;

    const inserted = await db
      .insert(complaints)
      .values({
        id: complaint.id,
        citizenUid,
        title: complaint.title,
        description: complaint.description,
        category: complaint.category,
        priority: complaint.priority,
        priorityReason: complaint.priorityReason,
        status: complaint.status,
        locationJson: loc,
        latitude: loc.lat,
        longitude: loc.lng,
        formattedAddress: loc.formattedAddress || loc.address,
        city: loc.city,
        district: loc.district || null,
        state: loc.state || null,
        postalCode: loc.pincode || null,
        country: loc.country || null,
        locationAccuracyMeters:
          typeof loc.accuracyMeters === 'number' && Number.isFinite(loc.accuracyMeters)
            ? loc.accuracyMeters
            : null,
        locationSource: loc.source === 'gps' ? 'gps' : 'manual',
        locationCapturedAt: safeCapturedAt,
        departmentId: complaint.departmentId,
        departmentName: complaint.departmentName,
        assignedOfficer: complaint.assignedOfficer,
        citizenName: complaint.citizenName,
        citizenPhone: complaint.citizenPhone,
        citizenEmail: complaint.citizenEmail,
        photoUrl: complaint.photoUrl,
        resolutionPhotoUrl: complaint.resolutionPhotoUrl || null,
        officialRemarks: complaint.officialRemarks || null,
        timelineJson: complaint.timeline,
        slaHours: complaint.slaHours,
        slaDeadline: complaint.slaDeadline,
        feedbackJson: complaint.feedback || null,
        upvotes: complaint.upvotes,
      })
      .returning();

    return mapDbComplaint(inserted[0]);
  } catch (error) {
    console.error('Database createComplaintRecord failed:', error);
    throw new Error('Failed to store grievance record.', { cause: error });
  }
}

export async function getComplaintsForCitizen(citizenUid: string) {
  try {
    const rows = await db
      .select()
      .from(complaints)
      .where(eq(complaints.citizenUid, citizenUid))
      .orderBy(desc(complaints.createdAt))
      .limit(100);
    return rows.map(mapDbComplaint);
  } catch (error) {
    console.error('Database getComplaintsForCitizen failed:', error);
    throw new Error('Failed to fetch your grievance history.', { cause: error });
  }
}

export async function getAllComplaintsForAdmin() {
  try {
    const rows = await db
      .select()
      .from(complaints)
      .orderBy(desc(complaints.createdAt))
      .limit(200);
    return rows.map(mapDbComplaint);
  } catch (error) {
    console.error('Database getAllComplaintsForAdmin failed:', error);
    throw new Error('Failed to load administrative complaint queue.', { cause: error });
  }
}

export async function updateComplaintByAdmin(
  complaintId: string,
  newStatus: ComplaintStatus,
  remarks: string,
  officerName: string,
  resolutionPhotoUrl?: string
): Promise<{
  previousStatus: ComplaintStatus;
  citizenUid: string;
  complaint: Complaint;
} | null> {
  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(complaints)
        .where(eq(complaints.id, complaintId))
        .limit(1);
      const existing = existingRows[0];
      if (!existing) return null;

      const previousStatus = existing.status as ComplaintStatus;
      const currentTimeline = (existing.timelineJson as ComplaintTimelineEvent[]) || [];
      const nextTimeline: ComplaintTimelineEvent[] = [
        ...currentTimeline,
        {
          status: newStatus,
          timestamp: new Date().toISOString(),
          note: remarks || `Status updated to ${newStatus}`,
          author: officerName,
        },
      ];

      const updated = await tx
        .update(complaints)
        .set({
          status: newStatus,
          officialRemarks: remarks || existing.officialRemarks,
          assignedOfficer: officerName || existing.assignedOfficer,
          resolutionPhotoUrl: resolutionPhotoUrl || existing.resolutionPhotoUrl,
          timelineJson: nextTimeline,
          updatedAt: new Date(),
        })
        .where(eq(complaints.id, complaintId))
        .returning();

      if (previousStatus !== 'Resolved' && newStatus === 'Resolved') {
        const eventId = `RES-${complaintId}-${Date.now()}-${randomBytes(3).toString('hex')}`;
        await tx
          .insert(complaintResolutionEvents)
          .values({
            resolutionEventId: eventId,
            complaintId,
            citizenUid: existing.citizenUid,
            previousStatus,
            newStatus,
            triggeredBy: 'db_transaction',
          })
          .onConflictDoNothing();
      }

      return {
        previousStatus,
        citizenUid: existing.citizenUid,
        complaint: mapDbComplaint(updated[0]),
      };
    });
  } catch (error) {
    console.error('Database updateComplaintByAdmin failed:', error);
    throw new Error('Failed to update complaint record.', { cause: error });
  }
}

export async function submitCitizenComplaintFeedback(
  complaintId: string,
  citizenUid: string,
  rating: number,
  comment: string
): Promise<{ status: 'ok'; complaint: Complaint } | { status: 'not_found' } | { status: 'forbidden' }> {
  try {
    const rows = await db
      .select()
      .from(complaints)
      .where(eq(complaints.id, complaintId))
      .limit(1);
    const existing = rows[0];
    if (!existing) return { status: 'not_found' };
    if (existing.citizenUid !== citizenUid) return { status: 'forbidden' };

    const feedback: ComplaintFeedback = {
      rating,
      comment,
      submittedAt: new Date().toISOString(),
    };

    const updated = await db
      .update(complaints)
      .set({
        feedbackJson: feedback,
        updatedAt: new Date(),
      })
      .where(eq(complaints.id, complaintId))
      .returning();

    return { status: 'ok', complaint: mapDbComplaint(updated[0]) };
  } catch (error) {
    console.error('Database submitCitizenComplaintFeedback failed:', error);
    throw new Error('Failed to save feedback.', { cause: error });
  }
}
