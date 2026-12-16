import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  fullName: text('full_name').notNull().default(''),
  email: text('email').notNull().default(''),
  phone: text('phone').notNull().default(''),
  emailVerified: boolean('email_verified').notNull().default(false),
  phoneVerified: boolean('phone_verified').notNull().default(false),
  notificationPreference: text('notification_preference').notNull().default('email'),
  authProvider: text('auth_provider').notNull().default('google'),
  role: text('role').notNull().default('citizen'),
  profileCompleted: boolean('profile_completed').notNull().default(false),
  city: text('city').notNull().default('Bengaluru'),
  ward: text('ward').notNull().default('Ward 82 (Indiranagar)'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  lastLoginAt: timestamp('last_login_at').defaultNow().notNull(),
});

export const complaints = pgTable('complaints', {
  id: text('id').primaryKey(),
  citizenUid: text('citizen_uid')
    .references(() => users.uid)
    .notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  priority: text('priority').notNull(),
  priorityReason: text('priority_reason').notNull(),
  status: text('status').notNull().default('Submitted'),
  locationJson: jsonb('location_json').notNull(),
  latitude: doublePrecision('latitude'),
  longitude: doublePrecision('longitude'),
  formattedAddress: text('formatted_address'),
  city: text('city'),
  district: text('district'),
  state: text('state'),
  postalCode: text('postal_code'),
  country: text('country'),
  locationAccuracyMeters: doublePrecision('location_accuracy_meters'),
  locationSource: text('location_source'),
  locationCapturedAt: timestamp('location_captured_at'),
  departmentId: text('department_id').notNull(),
  departmentName: text('department_name').notNull(),
  assignedOfficer: text('assigned_officer').notNull(),
  citizenName: text('citizen_name').notNull(),
  citizenPhone: text('citizen_phone').notNull(),
  citizenEmail: text('citizen_email').notNull(),
  photoUrl: text('photo_url').notNull(),
  resolutionPhotoUrl: text('resolution_photo_url'),
  officialRemarks: text('official_remarks'),
  timelineJson: jsonb('timeline_json').notNull(),
  slaHours: integer('sla_hours').notNull(),
  slaDeadline: text('sla_deadline').notNull(),
  feedbackJson: jsonb('feedback_json'),
  upvotes: integer('upvotes').notNull().default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const complaintResolutionEvents = pgTable('complaint_resolution_events', {
  resolutionEventId: text('resolution_event_id').primaryKey(),
  complaintId: text('complaint_id')
    .references(() => complaints.id, { onDelete: 'cascade' })
    .notNull(),
  citizenUid: text('citizen_uid')
    .references(() => users.uid)
    .notNull(),
  previousStatus: text('previous_status').notNull(),
  newStatus: text('new_status').notNull(),
  triggeredBy: text('triggered_by').notNull().default('admin_api'),
  dispatchedAt: timestamp('dispatched_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const complaintNotifications = pgTable(
  'complaint_notifications',
  {
    notificationId: text('notification_id').primaryKey(),
    complaintId: text('complaint_id')
      .references(() => complaints.id, { onDelete: 'cascade' })
      .notNull(),
    userId: text('user_id')
      .references(() => users.uid)
      .notNull(),
    resolutionEventId: text('resolution_event_id')
      .references(() => complaintResolutionEvents.resolutionEventId, { onDelete: 'cascade' })
      .notNull(),
    notificationType: text('notification_type').notNull(), // 'email' | 'sms' | 'in_app'
    recipient: text('recipient').notNull(),
    recipientMasked: text('recipient_masked').notNull(),
    deliveryStatus: text('delivery_status').notNull().default('Pending'), // 'Pending' | 'Sent' | 'Failed'
    providerName: text('provider_name').notNull().default(''),
    providerMessageId: text('provider_message_id'),
    failureReason: text('failure_reason'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    sentAt: timestamp('sent_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_resolution_event_channel').on(
      table.resolutionEventId,
      table.notificationType
    ),
  ]
);

export const usersRelations = relations(users, ({ many }) => ({
  complaints: many(complaints),
  notifications: many(complaintNotifications),
}));

export const complaintsRelations = relations(complaints, ({ one, many }) => ({
  citizen: one(users, {
    fields: [complaints.citizenUid],
    references: [users.uid],
  }),
  resolutionEvents: many(complaintResolutionEvents),
  notifications: many(complaintNotifications),
}));

export const complaintResolutionEventsRelations = relations(
  complaintResolutionEvents,
  ({ one, many }) => ({
    complaint: one(complaints, {
      fields: [complaintResolutionEvents.complaintId],
      references: [complaints.id],
    }),
    notifications: many(complaintNotifications),
  })
);

export const complaintNotificationsRelations = relations(
  complaintNotifications,
  ({ one }) => ({
    complaint: one(complaints, {
      fields: [complaintNotifications.complaintId],
      references: [complaints.id],
    }),
    citizen: one(users, {
      fields: [complaintNotifications.userId],
      references: [users.uid],
    }),
    resolutionEvent: one(complaintResolutionEvents, {
      fields: [complaintNotifications.resolutionEventId],
      references: [complaintResolutionEvents.resolutionEventId],
    }),
  })
);

