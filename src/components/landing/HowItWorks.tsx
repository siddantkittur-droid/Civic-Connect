import React from 'react';
import { useCivic } from '../../context/CivicContext';
import { Camera, MapPin, Search, CheckCircle2, Sparkles, ArrowRight } from 'lucide-react';

export const HowItWorks: React.FC = () => {
  const { setActiveView } = useCivic();

  const steps = [
    {
      num: '01',
      title: 'Identify Problem',
      subtitle: 'Citizen spots a civic breakdown',
      desc: 'Notice a dangerous pothole, overflowing garbage, broken streetlight, or dry water tap in your neighborhood.',
      icon: Camera,
      badge: 'Step 1: Citizen Discovery',
      accent: 'border-t-4 border-t-[#F28C28]',
      iconBg: 'bg-[#F28C28]/10 text-[#F28C28]',
    },
    {
      num: '02',
      title: 'Report & AI Vision',
      subtitle: 'Photo + GPS location uploaded',
      desc: 'Our computer vision engine automatically verifies defect severity, categorizes the grievance, and assigns the correct municipal department.',
      icon: Sparkles,
      badge: 'Step 2: AI Assistance',
      accent: 'border-t-4 border-t-amber-500',
      iconBg: 'bg-amber-500/10 text-amber-600',
    },
    {
      num: '03',
      title: 'Track Transparently',
      subtitle: 'Unique permanent Complaint ID',
      desc: 'Receive live SMS/portal updates as the ticket progresses from Inspection to Work Order to Field Deployment with SLA countdown.',
      icon: Search,
      badge: 'Step 3: Public Accountability',
      accent: 'border-t-4 border-t-blue-500',
      iconBg: 'bg-blue-500/10 text-blue-600',
    },
    {
      num: '04',
      title: 'Verified Resolution',
      subtitle: 'Photographic proof of repair',
      desc: 'Municipal engineers upload high-resolution completion photographs. Citizens review the work and provide a 1-5 star service rating.',
      icon: CheckCircle2,
      badge: 'Step 4: Citizen Verification',
      accent: 'border-t-4 border-t-[#16A36A]',
      iconBg: 'bg-[#16A36A]/10 text-[#16A36A]',
    },
  ];

  return (
    <section className="py-24 bg-white border-y border-slate-200 relative overflow-hidden">
      {/* Background Subtle Wave */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#10243A]/5 border border-[#10243A]/15 text-xs font-bold text-[#10243A] uppercase tracking-wider">
            <span>Seamless 4-Stage Redressal</span>
          </div>
          
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#10243A] tracking-tight">
            How the Public Grievance and Civic Issue Reporting System Works
          </h2>
          
          <p className="text-slate-600 text-base sm:text-lg">
            A frictionless workflow designed to replace delayed paper files with intelligent,
            location-aware government execution.
          </p>
        </div>

        {/* 4 Steps Grid with connecting elements */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className={`bg-[#F6F8FB] rounded-2xl p-6 shadow-sm border border-slate-200/80 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between ${step.accent} relative`}
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-3xl font-extrabold font-mono text-[#10243A]">
                      {step.num}
                    </span>
                    <div className={`p-2.5 rounded-xl ${step.iconBg}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>

                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                    {step.badge}
                  </span>

                  <h3 className="text-lg font-bold text-[#10243A] mb-1">
                    {step.title}
                  </h3>

                  <p className="text-xs font-semibold text-[#F28C28] mb-3">
                    {step.subtitle}
                  </p>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {step.desc}
                  </p>
                </div>

                <div className="pt-4 mt-4 border-t border-slate-200/60 flex items-center text-[11px] font-semibold text-slate-500">
                  <span>Stage {index + 1} of 4</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Action Callout */}
        <div className="mt-14 text-center">
          <button
            onClick={() => setActiveView('report-issue')}
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-[#10243A] hover:bg-[#163353] text-white font-bold text-sm shadow-xl shadow-slate-900/10 transition-all hover:scale-105 active:scale-95"
          >
            <span>Start Reporting in 60 Seconds</span>
            <ArrowRight className="w-4 h-4 text-[#F28C28]" />
          </button>
        </div>

      </div>
    </section>
  );
};
