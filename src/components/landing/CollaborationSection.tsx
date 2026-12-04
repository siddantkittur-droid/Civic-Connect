import React from 'react';
import { useCivic } from '../../context/CivicContext';
import { Users, Building2, Cpu, CheckCircle2, ShieldCheck, HeartHandshake } from 'lucide-react';

export const CollaborationSection: React.FC = () => {
  const { setActiveView } = useCivic();

  const pillars = [
    {
      title: 'Active Citizen Participation',
      desc: 'Residents act as the eyes and ears of municipal governance, capturing street-level defects before they escalate into casualties.',
      icon: Users,
      badge: 'Community Voice',
    },
    {
      title: 'AI Verification & Smart Routing',
      desc: 'Machine learning instantly validates hazard priority, eliminating bureaucratic triage delays and automated duplicate filings.',
      icon: Cpu,
      badge: 'GovTech Intelligence',
    },
    {
      title: 'Field Engineering Accountability',
      desc: 'Ward quick-repair vehicles operate under enforceable Service Level Agreements (SLAs) with geo-tagged completion proofs.',
      icon: Building2,
      badge: 'Municipal Delivery',
    },
  ];

  return (
    <section className="py-24 bg-white border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#16A36A]/10 border border-[#16A36A]/25 text-xs font-bold text-[#16A36A] uppercase tracking-wider">
            <HeartHandshake className="w-3.5 h-3.5" />
            <span>Civic Partnership</span>
          </div>

          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#10243A] tracking-tight">
            Building Better Communities Together
          </h2>

          <p className="text-slate-600 text-base sm:text-lg">
            Sustainable urban development happens when citizens, municipal corporations, and modern
            technology operate in unified synchronization.
          </p>
        </div>

        {/* 3 Pillars Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {pillars.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="bg-[#F6F8FB] rounded-2xl p-7 border border-slate-200/80 shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-[#10243A] text-white flex items-center justify-center mb-5 shadow-md">
                    <Icon className="w-6 h-6 text-[#F28C28]" />
                  </div>

                  <span className="text-[10px] font-bold text-[#16A36A] uppercase tracking-wider block mb-1">
                    {item.badge}
                  </span>

                  <h3 className="text-lg font-bold text-[#10243A] mb-2">
                    {item.title}
                  </h3>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {item.desc}
                  </p>
                </div>

                <div className="pt-5 mt-5 border-t border-slate-200/60 flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <ShieldCheck className="w-4 h-4 text-[#16A36A]" />
                  <span>Transparent Public Verification</span>
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
};
