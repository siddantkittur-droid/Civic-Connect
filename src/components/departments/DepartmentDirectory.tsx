import React from 'react';
import { useCivic } from '../../context/CivicContext';
import {
  Building2,
  Hammer,
  Trash2,
  Droplets,
  Waves,
  Zap,
  Phone,
  Mail,
  User,
  CheckCircle2,
  Clock,
  ArrowRight,
  Shield,
} from 'lucide-react';

export const DepartmentDirectory: React.FC = () => {
  const { departments, complaints, setActiveView } = useCivic();

  const getIcon = (name: string) => {
    switch (name) {
      case 'Hammer':
        return Hammer;
      case 'Trash2':
        return Trash2;
      case 'Droplets':
        return Droplets;
      case 'Waves':
        return Waves;
      case 'Zap':
        return Zap;
      default:
        return Building2;
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] pt-24 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* Banner */}
        <div className="bg-[#10243A] text-white rounded-2xl p-6 sm:p-8 shadow-xl">
          <div className="max-w-3xl">
            <span className="text-xs font-mono text-[#F28C28] uppercase tracking-wider font-bold">
              MUNICIPAL GOVERNANCE INFRASTRUCTURE
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 text-white">
              Participating Departments & Zonal Cells
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              The Public Grievance and Civic Issue Reporting System interconnects 6 primary municipal line agencies under unified SLA benchmarks
              to eliminate bureaucratic runaround and inter-departmental jurisdiction disputes.
            </p>
          </div>
        </div>

        {/* 6 Department Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {departments.map((dept) => {
            const Icon = getIcon(dept.iconName);
            const deptComplaintsCount = complaints.filter((c) => c.departmentId === dept.id).length;

            return (
              <div
                key={dept.id}
                className="bg-white rounded-2xl p-6 shadow-md border border-slate-200/80 hover:shadow-xl transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {dept.shortCode}
                    </span>
                    <div className="p-2.5 rounded-xl bg-[#10243A]/10 text-[#10243A]">
                      <Icon className="w-5 h-5 text-[#F28C28]" />
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-[#10243A] leading-snug mb-2">
                    {dept.name}
                  </h3>

                  <p className="text-xs text-slate-600 leading-relaxed mb-4">
                    {dept.description}
                  </p>

                  {/* Officer & Contacts */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5 text-xs text-slate-700 mb-4">
                    <div className="flex items-center gap-1.5 font-semibold text-[#10243A]">
                      <User className="w-3.5 h-3.5 text-slate-500" />
                      <span>{dept.headOfficer}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-600 text-[11px]">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      <span>{dept.contactNumber}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-600 text-[11px]">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      <span>{dept.email}</span>
                    </div>
                  </div>
                </div>

                {/* Performance Metrics */}
                <div>
                  <div className="grid grid-cols-3 gap-2 py-3 border-t border-slate-100 text-center text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Active</span>
                      <span className="font-bold text-amber-600">{deptComplaintsCount + dept.activeTickets}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Avg SLA</span>
                      <span className="font-bold text-[#10243A]">{dept.avgResolutionHours}h</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">SLA Score</span>
                      <span className="font-bold text-[#16A36A]">{dept.slaCompliancePercent}%</span>
                    </div>
                  </div>

                  <button
                    onClick={() => setActiveView('report-issue')}
                    className="w-full py-2.5 mt-2 rounded-xl bg-slate-100 hover:bg-[#F28C28] text-slate-700 hover:text-white font-bold text-xs transition-colors flex items-center justify-center gap-1"
                  >
                    <span>File Ticket with {dept.shortCode}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>

              </div>
            );
          })}
        </div>

      </div>
    </div>
  );
};
