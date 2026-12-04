import React from 'react';
import { useCivic } from '../../context/CivicContext';
import {
  User,
  PlusCircle,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Bell,
  MapPin,
  Calendar,
  FileCheck2,
} from 'lucide-react';

export const CitizenDashboard: React.FC = () => {
  const { complaints, currentUser, setActiveView, setTrackingId } = useCivic();

  // Show either user's complaints or all complaints if demo
  const userComplaints = complaints;
  const pendingCount = userComplaints.filter((c) => c.status !== 'Resolved' && c.status !== 'Rejected').length;
  const resolvedCount = userComplaints.filter((c) => c.status === 'Resolved').length;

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
              <span className="text-xs font-mono font-bold text-amber-300 uppercase tracking-wider">
                CITIZEN SELF-SERVICE PORTAL
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                Namaste, {currentUser?.name || 'Concerned Citizen'}
              </h1>
              <p className="text-xs text-slate-300 mt-1">
                Ward Registered: <strong className="text-white">{currentUser?.ward || 'Ward 82 (Indiranagar), Bengaluru'}</strong>
              </p>
            </div>
          </div>

          <button
            onClick={() => setActiveView('report-issue')}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#e57a16] hover:brightness-110 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#F28C28]/25 transition-all transform active:scale-95"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Report New Issue</span>
          </button>
        </div>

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
            <span className="text-[11px] text-slate-400 mt-1 block">Tracked via CivicConnect</span>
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

        {/* Recent Notifications Pill */}
        <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-3 text-xs text-blue-900">
          <div className="flex items-center gap-2.5">
            <Bell className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              <strong>Grievance Update:</strong> Work order has been issued for{' '}
              <strong className="underline">CC-KA-BLR-2026-8492</strong> (Pothole 100ft Rd). Quick repair vehicle dispatched.
            </span>
          </div>
          <button
            onClick={() => {
              setTrackingId('CC-KA-BLR-2026-8492');
              setActiveView('track-complaint');
            }}
            className="px-3 py-1 bg-blue-600 text-white rounded-lg font-bold text-[11px] shrink-0"
          >
            Inspect
          </button>
        </div>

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
