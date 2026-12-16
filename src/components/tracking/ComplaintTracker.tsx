import React, { useEffect, useState } from 'react';
import { useCivic } from '../../context/CivicContext';
import {
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Building2,
  MapPin,
  Calendar,
  User,
  Star,
  Send,
  ArrowRight,
  ShieldAlert,
  FileText,
  ThumbsUp,
  Share2,
} from 'lucide-react';
import { ComplaintStatus, PriorityLevel } from '../../types';

export const ComplaintTracker: React.FC = () => {
  const { complaints, trackingId, setTrackingId, submitFeedback, upvoteComplaint, setActiveView } = useCivic();
  
  const [searchInput, setSearchInput] = useState<string>(trackingId || 'CC-KA-BLR-2026-8492');
  const [rating, setRating] = useState<number>(5);
  const [feedbackComment, setFeedbackComment] = useState<string>('');

  useEffect(() => {
    if (trackingId) {
      setSearchInput(trackingId);
    }
  }, [trackingId]);

  const activeComplaint = complaints.find(
    (c) => c.id.toLowerCase() === searchInput.trim().toLowerCase()
  ) || complaints[0];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setTrackingId(searchInput.trim());
    }
  };

  const handleFeedbackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeComplaint) {
      submitFeedback(activeComplaint.id, rating, feedbackComment);
      setFeedbackComment('');
    }
  };

  const sampleQuickIds = [
    { id: 'CC-KA-BLR-2026-8492', label: 'Indiranagar Pothole (In Progress)' },
    { id: 'CC-KA-BLR-2026-7814', label: 'Koramangala Garbage (Resolved)' },
    { id: 'CC-KA-BLR-2026-6240', label: 'HSR Layout Water Pipe (In Progress)' },
    { id: 'CC-DL-DEL-2026-3105', label: 'Delhi Gate Sanitation (Resolved)' },
  ];

  const statusSteps: ComplaintStatus[] = [
    'Submitted',
    'Under Review',
    'Assigned',
    'In Progress',
    'Resolved',
  ];

  const getStepStatus = (step: ComplaintStatus, currentStatus: ComplaintStatus) => {
    if (currentStatus === 'Rejected') {
      return step === 'Submitted' ? 'completed' : 'rejected';
    }
    const order = ['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved'];
    const currentIndex = order.indexOf(currentStatus);
    const stepIndex = order.indexOf(step);

    if (stepIndex < currentIndex) return 'completed';
    if (stepIndex === currentIndex) return 'current';
    return 'upcoming';
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] pt-24 pb-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        
        {/* Search Header */}
        <div className="bg-[#10243A] text-white rounded-2xl p-6 sm:p-8 shadow-xl mb-8">
          <div className="max-w-3xl">
            <span className="text-xs font-mono text-[#F28C28] uppercase tracking-wider font-bold">
              TRANSPARENT CITIZEN AUDIT SYSTEM
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 text-white">
              Track Grievance Redressal Status
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Every complaint is stamped with a cryptographic audit token. Inspect real-time field team movements,
              official remarks, and before/after verification evidence.
            </p>

            {/* Search Bar */}
            <form onSubmit={handleSearch} className="mt-6 flex flex-col sm:flex-row gap-2 max-w-xl">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Enter Complaint ID (e.g. CC-KA-BLR-2026-8492)"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-slate-400 text-sm focus:outline-none focus:border-[#F28C28]"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-[#F28C28] hover:bg-[#d9771a] text-white font-bold text-sm shadow-md transition-colors whitespace-nowrap"
              >
                Track Status
              </button>
            </form>

            {/* Quick Demo ID pills */}
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400">Try Sample IDs:</span>
              {sampleQuickIds.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setSearchInput(item.id);
                    setTrackingId(item.id);
                  }}
                  className={`px-2.5 py-1 rounded-lg border transition-colors ${
                    activeComplaint?.id === item.id
                      ? 'bg-[#F28C28] border-[#F28C28] text-white font-bold'
                      : 'bg-white/5 border-white/15 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

          </div>
        </div>

        {activeComplaint ? (
          <div className="space-y-6">
            
            {/* Top Status & Summary Card */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-xl border border-slate-200 space-y-6">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-[#F28C28] bg-[#F28C28]/10 px-2 py-0.5 rounded border border-[#F28C28]/20">
                      {activeComplaint.id}
                    </span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full border uppercase ${
                        activeComplaint.status === 'Resolved'
                          ? 'bg-emerald-50 text-[#16A36A] border-emerald-300'
                          : activeComplaint.status === 'In Progress'
                          ? 'bg-amber-50 text-amber-700 border-amber-300'
                          : 'bg-blue-50 text-blue-700 border-blue-300'
                      }`}
                    >
                      {activeComplaint.status}
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-[#10243A] mt-2">
                    {activeComplaint.title}
                  </h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => upvoteComplaint(activeComplaint.id)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700"
                  >
                    <ThumbsUp className="w-3.5 h-3.5 text-[#F28C28]" />
                    <span>Upvote ({activeComplaint.upvotes})</span>
                  </button>
                  <button
                    onClick={() => setActiveView('report-issue')}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#10243A] text-white text-xs font-bold hover:bg-[#163353]"
                  >
                    <span>Report Similar</span>
                  </button>
                </div>
              </div>

              {/* Progress Milestones Bar */}
              <div className="py-2">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-4">
                  Official Resolution Pipeline
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {statusSteps.map((st, idx) => {
                    const stepState = getStepStatus(st, activeComplaint.status);
                    return (
                      <div
                        key={st}
                        className={`p-3 rounded-xl border text-center transition-all ${
                          stepState === 'completed'
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                            : stepState === 'current'
                            ? 'bg-[#10243A] border-[#10243A] text-white shadow-md'
                            : 'bg-slate-50 border-slate-200 text-slate-400'
                        }`}
                      >
                        <div className="flex justify-center mb-1.5">
                          {stepState === 'completed' ? (
                            <CheckCircle2 className="w-5 h-5 text-[#16A36A]" />
                          ) : stepState === 'current' ? (
                            <Clock className="w-5 h-5 text-[#F28C28] animate-spin" />
                          ) : (
                            <div className="w-5 h-5 rounded-full border-2 border-slate-300 text-[10px] flex items-center justify-center font-bold">
                              {idx + 1}
                            </div>
                          )}
                        </div>
                        <span className="text-xs font-bold block">{st}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Core Information Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-200 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block font-medium">Assigned Department</span>
                  <span className="font-bold text-[#10243A] text-sm mt-0.5 block">
                    {activeComplaint.departmentName}
                  </span>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Officer: {activeComplaint.assignedOfficer}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block font-medium">Location & Ward</span>
                  <span className="font-bold text-[#10243A] text-sm mt-0.5 block">
                    {activeComplaint.location.ward}
                  </span>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    {activeComplaint.location.address}, {activeComplaint.location.city}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block font-medium">Priority & SLA</span>
                  <span className="font-bold text-red-600 text-sm mt-0.5 block">
                    {activeComplaint.priority} ({activeComplaint.slaHours} Hours)
                  </span>
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Target Resolution: {new Date(activeComplaint.slaDeadline).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>

              {/* Photos: Before & After Evidence */}
              <div className="pt-4 border-t border-slate-200">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                  Photographic Evidence & Verification Trail
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  
                  {/* Before Photo */}
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                    <div className="p-2 bg-slate-800 text-slate-200 text-[11px] font-bold flex items-center justify-between">
                      <span>BEFORE: Citizen Geotagged Evidence</span>
                      <span className="text-slate-400">Submitted</span>
                    </div>
                    <img
                      src={activeComplaint.photoUrl}
                      alt="Before repair"
                      className="w-full h-56 object-cover"
                    />
                  </div>

                  {/* After Photo or Pending Card */}
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                    <div className="p-2 bg-[#10243A] text-slate-200 text-[11px] font-bold flex items-center justify-between">
                      <span>AFTER: Official Resolution Proof</span>
                      <span className={activeComplaint.resolutionPhotoUrl ? 'text-[#16A36A]' : 'text-amber-400'}>
                        {activeComplaint.resolutionPhotoUrl ? 'Verified Closure' : 'Work In Progress'}
                      </span>
                    </div>
                    {activeComplaint.resolutionPhotoUrl ? (
                      <img
                        src={activeComplaint.resolutionPhotoUrl}
                        alt="After repair"
                        className="w-full h-56 object-cover"
                      />
                    ) : (
                      <div className="h-56 bg-slate-100 flex flex-col items-center justify-center p-6 text-center text-slate-500">
                        <Clock className="w-8 h-8 text-[#F28C28] mb-2 animate-pulse" />
                        <span className="text-xs font-bold text-slate-700">
                          Work In Progress on Site
                        </span>
                        <p className="text-[11px] text-slate-500 mt-1 max-w-xs">
                          Ward engineers will upload high-resolution photographic proof immediately upon work completion.
                        </p>
                      </div>
                    )}
                  </div>

                </div>

                {/* Official Remarks */}
                {activeComplaint.officialRemarks && (
                  <div className="mt-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                    <span className="font-bold text-emerald-800 uppercase text-[10px] block mb-1">
                      Official Ward Engineer Remark:
                    </span>
                    <p className="text-emerald-900 italic font-medium">
                      "{activeComplaint.officialRemarks}"
                    </p>
                  </div>
                )}
              </div>

            </div>

            {/* Complete Activity Timeline */}
            <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-xl border border-slate-200">
              <h3 className="text-base font-bold text-[#10243A] mb-4">
                Milestone Activity Audit Log
              </h3>

              <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                {activeComplaint.timeline.map((event, idx) => (
                  <div key={idx} className="relative">
                    <div className="absolute -left-6 top-1 w-3.5 h-3.5 rounded-full bg-[#10243A] border-2 border-white shadow-sm" />
                    <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#10243A]">{event.status}</span>
                        <span className="text-slate-500 font-mono text-[11px]">
                          {new Date(event.timestamp).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 mt-1">{event.note}</p>
                      <span className="text-[10px] text-slate-400 mt-1.5 block">
                        Logged by: <strong>{event.author}</strong>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Citizen Feedback & Rating Module */}
            {activeComplaint.status === 'Resolved' && (
              <div className="bg-white rounded-2xl p-6 sm:p-8 shadow-xl border border-slate-200">
                <h3 className="text-base font-bold text-[#10243A] mb-1">
                  Citizen Redressal Feedback
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Help the Municipal Corporation evaluate engineer performance and service turnaround quality.
                </p>

                {activeComplaint.feedback ? (
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="flex items-center gap-1 mb-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-4 h-4 ${
                            star <= activeComplaint.feedback!.rating
                              ? 'text-amber-500 fill-amber-500'
                              : 'text-slate-300'
                          }`}
                        />
                      ))}
                      <span className="text-xs font-bold text-slate-700 ml-2">
                        {activeComplaint.feedback.rating} / 5 Stars
                      </span>
                    </div>
                    <p className="text-xs text-slate-800 italic mt-2">
                      "{activeComplaint.feedback.comment}"
                    </p>
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      Submitted on {new Date(activeComplaint.feedback.submittedAt).toLocaleDateString('en-IN')}
                    </span>
                  </div>
                ) : (
                  <form onSubmit={handleFeedbackSubmit} className="space-y-4">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">
                        Rate the Quality & Speed of Resolution:
                      </label>
                      <div className="flex items-center gap-2">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <button
                            type="button"
                            key={s}
                            onClick={() => setRating(s)}
                            className="p-1 hover:scale-110 transition-transform"
                          >
                            <Star
                              className={`w-6 h-6 ${
                                s <= rating
                                  ? 'text-amber-500 fill-amber-500'
                                  : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">
                        Comments / Remarks:
                      </label>
                      <textarea
                        rows={2}
                        required
                        placeholder="Was the defect fully cleared? Are you satisfied with the repair quality?"
                        value={feedbackComment}
                        onChange={(e) => setFeedbackComment(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#F28C28]"
                      />
                    </div>

                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-[#16A36A] hover:bg-[#138d5c] text-white text-xs font-bold flex items-center gap-1.5 shadow-md"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Submit Citizen Review</span>
                    </button>
                  </form>
                )}
              </div>
            )}

          </div>
        ) : (
          <div className="bg-white rounded-2xl p-12 text-center border border-slate-200">
            <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-[#10243A]">No Complaint Found</h3>
            <p className="text-xs text-slate-500 mt-1">
              Please check the complaint ID or choose one from the sample buttons above.
            </p>
          </div>
        )}

      </div>
    </div>
  );
};
