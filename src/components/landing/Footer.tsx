import React from 'react';
import { useCivic } from '../../context/CivicContext';
import { Building2, Phone, Mail, MapPin, Globe, ExternalLink, ShieldCheck } from 'lucide-react';

export const Footer: React.FC = () => {
  const { setActiveView, resetDemoData } = useCivic();

  return (
    <footer className="bg-[#071626] text-slate-300 border-t border-white/10 pt-16 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main 4 Column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 pb-12 border-b border-white/10 text-xs">
          
          {/* Brand & Purpose */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#F28C28] via-[#10243A] to-[#16A36A] p-[2px] shrink-0">
                <div className="w-full h-full bg-[#071626] rounded-[10px] flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-[#F28C28]" />
                </div>
              </div>
              <div>
                <span className="font-['Manrope'] font-extrabold text-base sm:text-lg tracking-tight text-white leading-tight block">
                  Public <span className="text-[#F28C28]">Grievance</span>
                </span>
                <span className="text-xs font-medium text-slate-300 leading-tight block">
                  and Civic Issue Reporting System
                </span>
              </div>
            </div>

            <p className="text-slate-400 text-xs leading-relaxed max-w-sm">
              An intelligent, transparent, and location-based public grievance management platform
              connecting Indian citizens with municipal corporations and government line departments.
            </p>

            <div className="pt-2 text-[11px] text-slate-400 space-y-1">
              <p>Aligned with Digital India, Smart Cities Mission, and Swachh Bharat Urban 2.0.</p>
              <p className="text-slate-500 italic">"Your City. Your Voice. Our Responsibility."</p>
            </div>
          </div>

          {/* Citizen Services */}
          <div className="space-y-3">
            <h4 className="font-bold text-white text-xs uppercase tracking-wider">
              Citizen Services
            </h4>
            <ul className="space-y-2 text-slate-400">
              <li>
                <button
                  onClick={() => setActiveView('report-issue')}
                  className="hover:text-white transition-colors"
                >
                  Report a Civic Issue
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveView('track-complaint')}
                  className="hover:text-white transition-colors"
                >
                  Track Grievance Status
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveView('interactive-map')}
                  className="hover:text-white transition-colors"
                >
                  Interactive City Map
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveView('citizen-portal')}
                  className="hover:text-white transition-colors"
                >
                  Citizen Self-Service Portal
                </button>
              </li>
            </ul>
          </div>

          {/* Departmental Portals */}
          <div className="space-y-3">
            <h4 className="font-bold text-white text-xs uppercase tracking-wider">
              Departments & SLAs
            </h4>
            <ul className="space-y-2 text-slate-400">
              <li>
                <button
                  onClick={() => setActiveView('departments')}
                  className="hover:text-white transition-colors"
                >
                  Public Works Department (PWD)
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveView('departments')}
                  className="hover:text-white transition-colors"
                >
                  Solid Waste & Sanitation Board
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveView('departments')}
                  className="hover:text-white transition-colors"
                >
                  Water Supply & Sewerage Board
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveView('departments')}
                  className="hover:text-white transition-colors"
                >
                  Stormwater Drainage & Flood Cell
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveView('admin-dashboard')}
                  className="text-amber-400 hover:text-amber-300 font-semibold transition-colors"
                >
                  Official Control Room
                </button>
              </li>
            </ul>
          </div>

          {/* Emergency & Municipal Helplines */}
          <div className="space-y-3">
            <h4 className="font-bold text-white text-xs uppercase tracking-wider">
              24x7 Civic Helplines
            </h4>
            <div className="space-y-2 text-slate-400 text-xs">
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-[#F28C28]" />
                <span>Central Control: <strong>1916</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-[#16A36A]" />
                <span>Electricity Grid: <strong>1912</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-blue-400" />
                <span>grievance@pgcirs.gov.in</span>
              </div>
            </div>

            <div className="pt-2">
              <button
                onClick={resetDemoData}
                className="text-[11px] text-slate-400 hover:text-white underline"
              >
                Reset Demo Data Baseline
              </button>
            </div>
          </div>

        </div>

        {/* Bottom Legal & Copyright Bar */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#16A36A]" />
            <span>
              Public Grievance and Civic Issue Reporting System • Designed as a Production-Grade Smart City Grievance Redressal Architecture.
            </span>
          </div>

          <div className="flex items-center gap-4 text-slate-400">
            <span>Illustrative Demonstration Model</span>
            <span>•</span>
            <span>NIC / DARPG Guidelines Compliant</span>
          </div>
        </div>

      </div>
    </footer>
  );
};
