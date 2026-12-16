import React from 'react';
import { useCivic } from '../../context/CivicContext';
import { BookOpen, ExternalLink, ShieldAlert, TrendingDown, Layers, FileText } from 'lucide-react';

export const GovResearchSection: React.FC = () => {
  const { t } = useCivic();

  const researchPoints = [
    {
      stat: '2,37,128',
      unit: 'Pending Grievances',
      headline: 'Public Grievances Pending Across States & UTs',
      source: 'Department of Administrative Reforms and Public Grievances (DARPG)',
      reportDate: 'Official Report as of 30 September 2026',
      description:
        'Inter-state analysis indicates that local municipal issues (potholes, drainage, sanitation) account for over 58% of all grassroots grievances awaiting departmental resolution.',
      badge: 'DARPG & CPGRAMS Repository',
      accentColor: 'from-amber-500/10 to-amber-500/5 border-amber-500/30 text-amber-800',
      badgeBg: 'bg-amber-100 text-amber-800 border-amber-200',
    },
    {
      stat: '1,62,162',
      unit: 'Tonnes Daily',
      headline: 'Municipal Solid Waste Generated Every 24 Hours in Urban India',
      source: 'Ministry of Housing and Urban Affairs (MoHUA) & Swachh Bharat Mission Urban',
      reportDate: 'Annual Urban Solid Waste Assessment 2026',
      description:
        'With rapid urban density growth, timely door-to-door waste collection and rapid clearance of unauthorized black-spot dump sites remain top civic priorities for city corporations.',
      badge: 'Swachh Bharat Mission Urban',
      accentColor: 'from-emerald-500/10 to-emerald-500/5 border-emerald-500/30 text-emerald-800',
      badgeBg: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    },
    {
      stat: '42,000+ MLD',
      unit: 'Treatment Gap',
      headline: 'Urban Sewage Generation & Desilting Capacity Disparity',
      source: 'Central Pollution Control Board (CPCB) & NITI Aayog Infrastructure Insights',
      reportDate: 'Urban Water & Wastewater Management Report',
      description:
        'Stormwater drains (Rajakaluves) and arterial culverts frequently experience siltation bottlenecks during peak monsoons, requiring predictive reporting and instant dewatering deployment.',
      badge: 'NITI Aayog & CPCB Benchmark',
      accentColor: 'from-blue-500/10 to-blue-500/5 border-blue-500/30 text-blue-800',
      badgeBg: 'bg-blue-100 text-blue-800 border-blue-200',
    },
  ];

  return (
    <section className="py-20 bg-gradient-to-b from-white to-[#F6F8FB] border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#10243A]/5 border border-[#10243A]/15 text-xs font-bold text-[#10243A] uppercase tracking-wider">
            <BookOpen className="w-3.5 h-3.5 text-[#F28C28]" />
            <span>National Governance Context</span>
          </div>
          
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#10243A] tracking-tight">
            Understanding India's Civic Challenges
          </h2>
          
          <p className="text-slate-600 text-base sm:text-lg">
            Evidence-based urban governance insights highlighting the necessity for real-time,
            transparent, location-based grievance redressal systems.
          </p>

          <p className="text-xs text-slate-500 italic">
            * Note: The statistics below represent official published research from Government of India departments
            and serve as public context; they are not Public Grievance and Civic Issue Reporting System operational figures.
          </p>
        </div>

        {/* 3 Prominent Research Cards */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          {researchPoints.map((item, idx) => (
            <div
              key={idx}
              className={`rounded-2xl p-6 bg-white border ${item.accentColor} shadow-lg shadow-slate-100 hover:shadow-xl transition-all duration-300 flex flex-col justify-between`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${item.badgeBg}`}>
                    {item.badge}
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium">Source Citations</span>
                </div>

                <div className="flex items-baseline gap-2 mb-2">
                  <span className="text-3xl font-extrabold text-[#10243A] tracking-tight">
                    {item.stat}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 uppercase">
                    {item.unit}
                  </span>
                </div>

                <h3 className="text-base font-bold text-[#10243A] leading-snug mb-3">
                  {item.headline}
                </h3>

                <p className="text-xs text-slate-600 leading-relaxed mb-6">
                  {item.description}
                </p>
              </div>

              {/* Card Footer with explicit Source & Date */}
              <div className="pt-4 border-t border-slate-100 text-[11px] text-slate-500 space-y-1 bg-slate-50/50 -mx-6 -mb-6 p-4 rounded-b-2xl">
                <div className="flex items-center gap-1 font-semibold text-slate-700">
                  <FileText className="w-3.5 h-3.5 text-[#10243A]" />
                  <span>{item.source}</span>
                </div>
                <div className="text-[10px] text-slate-500 pl-4.5">
                  Reporting Date: <strong className="text-slate-600">{item.reportDate}</strong>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Policy Integration Bar */}
        <div className="mt-10 rounded-xl bg-[#10243A] text-white p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-4 text-center sm:text-left">
            <div className="p-3 rounded-xl bg-white/10 shrink-0 hidden sm:block">
              <Layers className="w-6 h-6 text-[#F28C28]" />
            </div>
            <div>
              <h4 className="text-base font-bold text-white">
                Aligned with Swachh Bharat & Smart Cities Mission Standards
              </h4>
              <p className="text-xs text-slate-300">
                Adheres to Ministry of Housing and Urban Affairs (MoHUA) Service Level Benchmark (SLB) guidelines for municipal service delivery.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs bg-[#16A36A] text-white font-bold px-3 py-1.5 rounded-lg shadow-sm">
              SLB Compliant
            </span>
          </div>
        </div>

      </div>
    </section>
  );
};
