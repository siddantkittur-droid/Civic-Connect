import React, { useState } from 'react';
import { useCivic } from '../../context/CivicContext';
import {
  MapPin,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Search,
  Sparkles,
  ChevronRight,
  Palette,
  MousePointer2,
} from 'lucide-react';
import { TubesBackground, CIVIC_TUBE_PALETTES } from '../3d/TubesBackground';

export const HeroSection: React.FC = () => {
  const { setActiveView, setTrackingId, t } = useCivic();
  const [heroSearchInput, setHeroSearchInput] = useState('');
  const [activePaletteName, setActivePaletteName] = useState('Tiranga & Smart City');

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (heroSearchInput.trim()) {
      setTrackingId(heroSearchInput.trim().toUpperCase());
      setActiveView('track-complaint');
    }
  };

  const sampleRecentComplaints = [
    {
      id: 'CC-KA-BLR-2026-8492',
      title: 'Pothole on 100ft Road Indiranagar',
      status: 'In Progress',
      ward: 'Ward 82 • PWD Asphalt Van On Site',
      color: 'bg-amber-500',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    },
    {
      id: 'CC-KA-BLR-2026-7814',
      title: 'Solid Waste Cleared in Koramangala',
      status: 'Resolved',
      ward: 'Ward 151 • 3.4T Cleared in 18 hrs',
      color: 'bg-emerald-500',
      badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    },
    {
      id: 'CC-KA-BLR-2026-6240',
      title: 'HSR Layout Water Feeder Pipeline Repaired',
      status: 'Resolved',
      ward: 'Ward 174 • BWSSB Quick Response',
      color: 'bg-blue-500',
      badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
    },
  ];

  return (
    <TubesBackground
      className="min-h-[92vh] pt-28 pb-20 flex items-center justify-center text-white"
      defaultPalette="national"
      onColorChange={(name) => setActivePaletteName(name)}
    >
      {/* Decorative Grid Lines Overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f293710_1px,transparent_1px),linear-gradient(to_bottom,#1f293710_1px,transparent_1px)] bg-[size:3.5rem_3.5rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full pointer-events-none">
        
        {/* Floating 3D Tubes Interactive Hint Pill */}
        <div className="flex justify-center lg:justify-start mb-4 pointer-events-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#10243A]/80 backdrop-blur-md border border-white/20 text-[11px] text-slate-300 shadow-lg">
            <Palette className="w-3.5 h-3.5 text-[#F28C28]" />
            <span>Interactive 3D Field:</span>
            <span className="font-semibold text-white">{activePaletteName}</span>
            <span className="text-[10px] text-slate-400 hidden sm:inline">• Click background to cycle colors</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          
          {/* Left Column: Headline, Copy, Action Buttons, Trust Bar */}
          <div className="lg:col-span-7 text-center lg:text-left space-y-7 pointer-events-auto">
            
            {/* Government Innovation Tag */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs text-slate-200 shadow-inner">
              <span className="flex h-2 w-2 rounded-full bg-[#F28C28] animate-ping" />
              <span className="font-medium text-slate-200">
                AI-Driven Municipal Accountability & Citizen Engagement
              </span>
            </div>

            {/* Main Editorial Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.12] drop-shadow-md">
              Your City.{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#F28C28] via-amber-300 to-[#F28C28]">
                Your Voice.
              </span>
              <br />
              <span className="font-['Playfair_Display'] italic font-normal text-slate-100">
                Our Responsibility.
              </span>
            </h1>

            {/* Supporting Copy */}
            <p className="text-base sm:text-lg text-slate-200 max-w-2xl mx-auto lg:mx-0 font-normal leading-relaxed drop-shadow-sm">
              From potholes to public sanitation, report civic problems with GPS photos,
              track ward resolutions milestone-by-milestone, and build cleaner, safer and smarter communities across India.
            </p>

            {/* Quick Action Button Group */}
            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
              <button
                onClick={() => setActiveView('report-issue')}
                className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-gradient-to-r from-[#F28C28] via-[#e57a16] to-[#d46a06] text-white font-bold text-base shadow-xl shadow-[#F28C28]/30 hover:shadow-[#F28C28]/50 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 group cursor-pointer"
              >
                <Sparkles className="w-5 h-5 text-amber-200" />
                <span>{t('reportAnIssue')}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => setActiveView('track-complaint')}
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold text-base transition-all flex items-center justify-center gap-2 hover:border-white/40 backdrop-blur-md cursor-pointer"
              >
                <Search className="w-4 h-4 text-[#F28C28]" />
                <span>{t('trackMyComplaint')}</span>
              </button>
            </div>

            {/* Quick Complaint ID Search Bar */}
            <form
              onSubmit={handleHeroSearch}
              className="max-w-md mx-auto lg:mx-0 flex items-center bg-[#0d1e32]/95 border border-white/20 rounded-xl p-1.5 shadow-2xl backdrop-blur-md"
            >
              <div className="pl-3 pr-2 text-slate-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                placeholder="Enter Complaint ID (e.g. CC-KA-BLR-2026-8492)"
                value={heroSearchInput}
                onChange={(e) => setHeroSearchInput(e.target.value)}
                className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-[#16A36A] hover:bg-[#138d5c] text-white text-xs font-semibold tracking-wide transition-colors whitespace-nowrap cursor-pointer"
              >
                Track
              </button>
            </form>

            {/* Trust Statement */}
            <div className="pt-2 flex items-center justify-center lg:justify-start gap-6 text-xs text-slate-300 border-t border-white/15">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#16A36A]" />
                <span>Transparent Public Audit Trail</span>
              </div>
              <div className="hidden sm:flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#F28C28]" />
                <span>Geo-Tagged Photographic Proof</span>
              </div>
            </div>

            <p className="text-xs italic text-slate-400">
              "{t('heroTrust')}"
            </p>
          </div>

          {/* Right Column: Smart City Interactive Radar & Live Incident Cards */}
          <div className="lg:col-span-5 relative pointer-events-auto">
            <div className="relative mx-auto max-w-md lg:max-w-none">
              
              {/* Main Card: Interactive Smart City Radar View */}
              <div className="rounded-2xl bg-gradient-to-b from-[#132a42]/95 to-[#0a1827]/95 border border-white/20 p-5 shadow-2xl relative overflow-hidden backdrop-blur-md">
                
                {/* Header of the Radar Card */}
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-red-500 animate-ping" />
                    <span className="text-xs font-bold text-white tracking-wide uppercase">
                      Live City Grievance Radar
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-[#F28C28] bg-[#F28C28]/10 px-2 py-0.5 rounded border border-[#F28C28]/20">
                    BENGALURU CENTRAL
                  </span>
                </div>

                {/* Simulated Visual City Map Grid */}
                <div className="my-4 relative h-64 rounded-xl overflow-hidden bg-[#071320]/90 border border-white/10 flex items-center justify-center">
                  
                  {/* Grid Lines */}
                  <div className="absolute inset-0 bg-[radial-gradient(#1f354d_1px,transparent_1px)] [background-size:16px_16px]" />
                  
                  {/* Radar Circles */}
                  <div className="absolute w-48 h-48 rounded-full border border-emerald-500/20" />
                  <div className="absolute w-32 h-32 rounded-full border border-emerald-500/30" />
                  <div className="absolute w-16 h-16 rounded-full border border-emerald-500/40" />
                  
                  {/* Radar Sweep Animation */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-48 h-48 rounded-full border-t-2 border-[#16A36A] animate-spin [animation-duration:6s] opacity-70" />
                  </div>

                  {/* Simulated City Location Markers */}
                  {/* Marker 1: Indiranagar Pothole */}
                  <div className="absolute top-14 left-24 group cursor-pointer">
                    <div className="w-6 h-6 rounded-full bg-red-500/20 flex items-center justify-center animate-pulse">
                      <div className="w-3 h-3 rounded-full bg-red-500 shadow-lg shadow-red-500/50" />
                    </div>
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block bg-[#071626] border border-red-500/40 text-[10px] text-white px-2 py-0.5 rounded whitespace-nowrap shadow-lg z-20">
                      Pothole • 100ft Road
                    </div>
                  </div>

                  {/* Marker 2: Koramangala Waste */}
                  <div className="absolute bottom-16 right-20 group cursor-pointer">
                    <div className="w-6 h-6 rounded-full bg-emerald-500/20 flex items-center justify-center">
                      <div className="w-3 h-3 rounded-full bg-emerald-500 shadow-lg shadow-emerald-500/50" />
                    </div>
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block bg-[#071626] border border-emerald-500/40 text-[10px] text-white px-2 py-0.5 rounded whitespace-nowrap shadow-lg z-20">
                      Resolved • Koramangala
                    </div>
                  </div>

                  {/* Marker 3: HSR Water Pipe */}
                  <div className="absolute bottom-12 left-16 group cursor-pointer">
                    <div className="w-6 h-6 rounded-full bg-amber-500/20 flex items-center justify-center">
                      <div className="w-3 h-3 rounded-full bg-amber-500 shadow-lg shadow-amber-500/50" />
                    </div>
                  </div>

                  {/* Center Pulse Pin */}
                  <div className="relative z-10 flex flex-col items-center">
                    <div className="p-2 rounded-full bg-[#10243A] border border-white/20 shadow-xl">
                      <MapPin className="w-5 h-5 text-[#F28C28]" />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-200 mt-1 bg-black/60 px-1.5 py-0.5 rounded">
                      Vidhana Soudha Zonal Hub
                    </span>
                  </div>

                  {/* Overlay button to open full map */}
                  <button
                    onClick={() => setActiveView('interactive-map')}
                    className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded bg-[#10243A]/90 hover:bg-[#163353] border border-white/20 text-[11px] text-white font-medium flex items-center gap-1 shadow-md transition-colors cursor-pointer"
                  >
                    <span>Open Interactive Map</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>

                {/* Live Activity Feed */}
                <div className="space-y-2 mt-3">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium">
                    <span>Recent Live Grievances</span>
                    <span className="text-[#16A36A]">● Real-time Updates</span>
                  </div>

                  {sampleRecentComplaints.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        setTrackingId(item.id);
                        setActiveView('track-complaint');
                      }}
                      className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all cursor-pointer flex items-center justify-between group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`w-2 h-2 rounded-full ${item.color} shrink-0`} />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-100 truncate group-hover:text-[#F28C28] transition-colors">
                            {item.title}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate">{item.ward}</p>
                        </div>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase shrink-0 ${item.badgeClass}`}>
                        {item.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Floating Decorative Milestone Pill */}
              <div className="absolute -bottom-6 -left-6 hidden sm:flex items-center gap-3 p-3 rounded-xl bg-[#0e2236]/95 border border-[#16A36A]/40 shadow-xl backdrop-blur-md animate-bounce [animation-duration:4s]">
                <div className="p-2 rounded-lg bg-[#16A36A]/20 text-[#16A36A]">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">83.3% Resolution Rate</p>
                  <p className="text-[10px] text-slate-400">Within designated 48-hr SLA</p>
                </div>
              </div>

              {/* Floating SLA Badge */}
              <div className="absolute -top-4 -right-4 hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#10243A]/90 backdrop-blur-md border border-[#F28C28]/40 shadow-lg">
                <Clock className="w-3.5 h-3.5 text-[#F28C28]" />
                <span className="text-[11px] font-medium text-amber-200">
                  Avg 34h Turnaround
                </span>
              </div>

            </div>
          </div>

        </div>
      </div>
    </TubesBackground>
  );
};
