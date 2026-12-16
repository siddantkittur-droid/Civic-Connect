import React, { useEffect, useMemo, useState } from 'react';
import { useCivic } from '../../context/CivicContext';
import {
  User,
  PlusCircle,
  Clock,
  CheckCircle2,
  ArrowRight,
  Bell,
  MapPin,
  FileCheck2,
  Settings,
  ShieldCheck,
  Save,
  Mail,
  MessageSquare,
  Star,
} from 'lucide-react';
import { validateProfileInput } from '../../utils/authValidation';
import type { ComplaintNotificationRecord, NotificationPreference } from '../../types';

export const CitizenDashboard: React.FC = () => {
  const {
    complaints,
    notifications,
    refreshNotifications,
    currentUser,
    updateUserProfile,
    setActiveView,
    setTrackingId,
  } = useCivic();

  useEffect(() => {
    void refreshNotifications();
  }, [refreshNotifications]);

  const [editingProfile, setEditingProfile] = useState(false);
  const [fullName, setFullName] = useState(currentUser?.name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [city, setCity] = useState(currentUser?.city || 'Bengaluru');
  const [ward, setWard] = useState(currentUser?.ward || 'Ward 82 (Indiranagar)');
  const [notificationPreference, setNotificationPreference] = useState<NotificationPreference>(
    currentUser?.notificationPreference ||
      (currentUser?.authProvider === 'phone' ? 'sms' : 'email')
  );
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const emailVerified = Boolean(currentUser?.emailVerified && currentUser?.email);
  const phoneVerified = Boolean(currentUser?.phoneVerified && currentUser?.phone);

  // Group resolution notifications per complaint (combining in-app + external channel statuses)
  const resolutionFeed = useMemo(() => {
    const byComplaint = new Map<
      string,
      {
        complaintId: string;
        complaintTitle: string;
        complaintLocation: string;
        resolvedAt: string;
        hasFeedback: boolean;
        channels: ComplaintNotificationRecord[];
      }
    >();

    for (const item of notifications) {
      const existing = byComplaint.get(item.complaintId);
      if (!existing) {
        byComplaint.set(item.complaintId, {
          complaintId: item.complaintId,
          complaintTitle: item.complaintTitle || 'Resolved Civic Grievance',
          complaintLocation: item.complaintLocation || 'Municipal Ward',
          resolvedAt: item.resolvedAt || item.createdAt,
          hasFeedback: Boolean(item.hasFeedback),
          channels: [item],
        });
      } else {
        existing.channels.push(item);
      }
    }

    return Array.from(byComplaint.values());
  }, [notifications]);

  // Show user's submitted complaints (plus matching email/phone baseline records)
  const userComplaints = complaints;
  const pendingCount = userComplaints.filter((c) => c.status !== 'Resolved' && c.status !== 'Rejected').length;
  const resolvedCount = userComplaints.filter((c) => c.status === 'Resolved').length;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    const check = validateProfileInput({ fullName, email, city, ward });
    if (!check.valid) {
      setProfileError(check.error || 'Please check your profile inputs.');
      return;
    }
    setSavingProfile(true);
    const res = await updateUserProfile({
      ...check.sanitized,
      notificationPreference,
    });
    setSavingProfile(false);
    if (!res.ok) {
      setProfileError(res.error || 'Could not update profile.');
      return;
    }
    setEditingProfile(false);
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] pt-24 pb-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* Welcome Banner */}
        <div className="bg-gradient-to-r from-[#10243A] via-[#163353] to-[#071626] text-white rounded-2xl p-6 sm:p-8 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#F28C28] flex items-center justify-center text-white shadow-lg shrink-0">
              <User className="w-7 h-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-bold text-amber-300 uppercase tracking-wider">
                  CITIZEN SELF-SERVICE PORTAL
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-semibold">
                  {currentUser?.authProvider === 'phone' ? 'Verified Mobile OTP' : 'Verified Google Account'}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Namaste, {currentUser?.name || 'Concerned Citizen'}
              </h1>
              <p className="text-xs text-slate-300 mt-1">
                Ward Registered: <strong className="text-white">{currentUser?.ward || 'Ward 82 (Indiranagar)'}, {currentUser?.city || 'Bengaluru'}</strong>
                {currentUser?.email ? ` • ${currentUser.email}` : currentUser?.phone ? ` • ${currentUser.phone}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
            <button
              onClick={() => {
                setFullName(currentUser?.name || '');
                setEmail(currentUser?.email || '');
                setCity(currentUser?.city || 'Bengaluru');
                setWard(currentUser?.ward || 'Ward 82 (Indiranagar)');
                setNotificationPreference(
                  currentUser?.notificationPreference ||
                    (currentUser?.authProvider === 'phone' ? 'sms' : 'email')
                );
                setProfileError(null);
                setEditingProfile(!editingProfile);
              }}
              className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4 text-[#F28C28]" />
              <span>{editingProfile ? 'Close Profile' : 'Manage Profile'}</span>
            </button>

            <button
              onClick={() => setActiveView('report-issue')}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#e57a16] hover:brightness-110 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#F28C28]/25 transition-all transform active:scale-95 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Report New Issue</span>
            </button>
          </div>
        </div>

        {/* Citizen Profile Management Card */}
        {editingProfile && (
          <form
            onSubmit={handleSaveProfile}
            className="bg-white rounded-2xl border border-slate-200 shadow-lg p-6 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#16A36A]" />
                <h2 className="text-sm font-bold text-[#10243A]">Citizen Account & Profile Details</h2>
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                Role: <strong className="uppercase text-[#10243A]">{currentUser?.role}</strong>
                {currentUser?.createdAt ? ` • Joined ${new Date(currentUser.createdAt).toLocaleDateString()}` : ''}
              </span>
            </div>

            {profileError && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700">
                {profileError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label htmlFor="cit-prof-name" className="font-bold text-slate-700 block">Full Name</label>
                <input
                  id="cit-prof-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#F28C28]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="cit-prof-email" className="font-bold text-slate-700 block">Email Address</label>
                <input
                  id="cit-prof-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#F28C28]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="cit-prof-city" className="font-bold text-slate-700 block">City</label>
                <input
                  id="cit-prof-city"
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#F28C28]"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="cit-prof-ward" className="font-bold text-slate-700 block">Ward / Locality</label>
                <input
                  id="cit-prof-ward"
                  type="text"
                  required
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#F28C28]"
                />
              </div>
            </div>

            {/* Resolution Notification Channel Preference */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-[#10243A] block">
                    Resolution Notification Preference
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Choose how CivicConnect alerts you when a complaint is marked Resolved. Alerts are sent only to verified contacts.
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[10px] font-semibold">
                  {emailVerified && (
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      Email Verified
                    </span>
                  )}
                  {phoneVerified && (
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                      Mobile Verified
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                {[
                  {
                    value: 'email' as const,
                    label: 'Email Only',
                    enabled: emailVerified,
                    hint: emailVerified ? currentUser?.email : 'Verify Google/email first',
                  },
                  {
                    value: 'sms' as const,
                    label: 'SMS Only (+91)',
                    enabled: phoneVerified,
                    hint: phoneVerified ? currentUser?.phone : 'Verify mobile OTP first',
                  },
                  {
                    value: 'both' as const,
                    label: 'Both Email & SMS',
                    enabled: emailVerified && phoneVerified,
                    hint:
                      emailVerified && phoneVerified
                        ? 'Send to both verified contacts'
                        : 'Requires both email & mobile verified',
                  },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-colors ${
                      !opt.enabled
                        ? 'bg-slate-100/80 border-slate-200 text-slate-400 cursor-not-allowed'
                        : notificationPreference === opt.value
                        ? 'bg-white border-[#F28C28] text-[#10243A] shadow-sm cursor-pointer'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 cursor-pointer'
                    }`}
                  >
                    <input
                      type="radio"
                      name="notificationPreference"
                      value={opt.value}
                      disabled={!opt.enabled}
                      checked={notificationPreference === opt.value}
                      onChange={() => setNotificationPreference(opt.value)}
                      className="mt-0.5 accent-[#F28C28]"
                    />
                    <span className="min-w-0">
                      <span className="font-bold block">{opt.label}</span>
                      <span className="text-[10px] block truncate">{opt.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2 rounded-xl bg-[#16A36A] hover:bg-[#138d5c] text-white font-bold flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingProfile ? 'Saving...' : 'Save Profile'}</span>
              </button>
            </div>
          </form>
        )}

        {/* 3 Overview Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase">Total Submissions</span>
              <FileCheck2 className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-3xl font-extrabold text-[#10243A] mt-2">
              {userComplaints.length}
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">Tracked via Public Grievance and Civic Issue Reporting System</span>
          </div>

          <div className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase">Under Resolution</span>
              <Clock className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-3xl font-extrabold text-amber-600 mt-2">
              {pendingCount}
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">Active field teams dispatched</span>
          </div>

          <div className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase">Successfully Resolved</span>
              <CheckCircle2 className="w-4 h-4 text-[#16A36A]" />
            </div>
            <div className="text-3xl font-extrabold text-[#16A36A] mt-2">
              {resolvedCount}
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">Verified with photo evidence</span>
          </div>
        </div>

        {/* Recent Notifications & Resolution Alerts */}
        {resolutionFeed.length > 0 ? (
          <div className="bg-white rounded-2xl shadow-md border border-emerald-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#16A36A]" />
                <h2 className="text-sm font-bold text-[#10243A]">
                  Complaint Resolution Notifications
                </h2>
              </div>
              <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-semibold">
                {resolutionFeed.length} Resolved {resolutionFeed.length === 1 ? 'Update' : 'Updates'}
              </span>
            </div>

            <div className="space-y-2.5">
              {resolutionFeed.map((item) => (
                <div
                  key={item.complaintId}
                  className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[#10243A]">
                        {item.complaintId}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px] uppercase">
                        Resolved
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Resolved on{' '}
                        {new Date(item.resolvedAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="font-semibold text-slate-800 truncate">
                      {item.complaintTitle} — {item.complaintLocation}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {item.channels
                        .filter((ch) => ch.notificationType !== 'in_app')
                        .map((ch) => (
                          <span
                            key={ch.id}
                            className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded border font-semibold ${
                              ch.deliveryStatus === 'Sent'
                                ? 'bg-white border-emerald-200 text-emerald-700'
                                : ch.deliveryStatus === 'Failed'
                                ? 'bg-amber-50 border-amber-200 text-amber-800'
                                : 'bg-white border-slate-200 text-slate-600'
                            }`}
                          >
                            {ch.notificationType === 'email' ? (
                              <Mail className="w-3 h-3" />
                            ) : (
                              <MessageSquare className="w-3 h-3" />
                            )}
                            <span>
                              {ch.notificationType.toUpperCase()} ({ch.recipientMasked}):{' '}
                              {ch.deliveryStatus}
                            </span>
                          </span>
                        ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        setTrackingId(item.complaintId);
                        setActiveView('track-complaint');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#10243A] hover:bg-[#163353] text-white font-bold text-[11px] cursor-pointer"
                    >
                      View Complaint
                    </button>
                    {!item.hasFeedback && (
                      <button
                        onClick={() => {
                          setTrackingId(item.complaintId);
                          setActiveView('track-complaint');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#F28C28] hover:bg-[#d9771a] text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Star className="w-3 h-3" />
                        <span>Provide Feedback</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-3 text-xs text-blue-900">
            <div className="flex items-center gap-2.5">
              <Bell className="w-4 h-4 text-blue-600 shrink-0" />
              <span>
                <strong>Grievance Alerts Active:</strong> You will automatically receive resolution alerts via{' '}
                <strong>
                  {notificationPreference === 'both'
                    ? 'Email & SMS'
                    : notificationPreference === 'sms'
                    ? 'SMS (+91)'
                    : 'Verified Email'}
                </strong>{' '}
                when your complaints are resolved.
              </span>
            </div>
            <button
              onClick={() => {
                setTrackingId(userComplaints[0]?.id || 'CC-KA-BLR-2026-8492');
                setActiveView('track-complaint');
              }}
              className="px-3 py-1 bg-blue-600 text-white rounded-lg font-bold text-[11px] shrink-0"
            >
              Inspect
            </button>
          </div>
        )}

        {/* My Complaints History */}
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-base font-bold text-[#10243A]">
                My Grievance Submission History
              </h2>
              <p className="text-xs text-slate-500">
                Live monitoring of all tickets registered from this citizen profile.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-slate-500">
              {userComplaints.length} Records
            </span>
          </div>

          <div className="space-y-3">
            {userComplaints.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl border border-slate-200/80 hover:border-slate-300 hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <img
                    src={item.photoUrl}
                    alt={item.title}
                    className="w-14 h-14 rounded-lg object-cover shrink-0 border border-slate-200"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-[#F28C28]">
                        {item.id}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                          item.status === 'Resolved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : item.status === 'In Progress'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-[#10243A] truncate">
                      {item.title}
                    </h3>

                    <div className="flex items-center gap-3 text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>{item.location.ward}</span>
                      </span>
                      <span>•</span>
                      <span>{item.departmentName}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      setTrackingId(item.id);
                      setActiveView('track-complaint');
                    }}
                    className="px-4 py-2 rounded-lg bg-[#10243A] hover:bg-[#163353] text-white text-xs font-bold flex items-center gap-1 transition-colors"
                  >
                    <span>Track Live</span>
                    <ArrowRight className="w-3 h-3 text-[#F28C28]" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
};
