import React from 'react';
import { useCivic } from '../../context/CivicContext';
import { PlusCircle, Search, ArrowRight, Sparkles } from 'lucide-react';

export const CTASection: React.FC = () => {
  const { setActiveView } = useCivic();

  return (
    <section className="py-20 bg-gradient-to-r from-[#071626] via-[#10243A] to-[#071626] text-white relative overflow-hidden">
      {/* Decorative Light Rays */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-[#F28C28]/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-[#16A36A]/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center space-y-6 relative z-10">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-xs text-amber-300">
          <Sparkles className="w-3.5 h-3.5 text-[#F28C28]" />
          <span>National Citizen Empowerment Drive</span>
        </div>

        <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
          Your City Needs Your Voice.
        </h2>

        <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto font-normal">
          Every report you file contributes to cleaner streets, safe pedestrian walkways, and prompt
          government accountability in your neighborhood.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <button
            onClick={() => setActiveView('report-issue')}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-[#F28C28] to-[#e57a16] hover:brightness-110 text-white font-bold text-sm shadow-xl shadow-[#F28C28]/25 flex items-center justify-center gap-2 transition-transform hover:scale-105 active:scale-95"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Report a Civic Issue</span>
          </button>

          <button
            onClick={() => setActiveView('interactive-map')}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <span>Explore City Map</span>
            <ArrowRight className="w-4 h-4 text-[#F28C28]" />
          </button>
        </div>
      </div>
    </section>
  );
};
