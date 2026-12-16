import React, { useState } from 'react';
import { useCivic } from '../../context/CivicContext';
import {
  Hammer,
  Trash2,
  Waves,
  Droplets,
  Zap,
  Building2,
  AlertOctagon,
  Construction,
  ArrowRight,
  ShieldAlert,
  X,
  PlusCircle,
} from 'lucide-react';
import { ComplaintCategory } from '../../types';

interface IssueCardInfo {
  category: ComplaintCategory;
  title: string;
  tagline: string;
  department: string;
  sla: string;
  typicalImpact: string;
  resolutionProcedure: string;
  icon: any;
  imageUrl: string;
  badgeColor: string;
}

export const CivicIssuesCards: React.FC = () => {
  const { setActiveView, t } = useCivic();
  const [selectedIssue, setSelectedIssue] = useState<IssueCardInfo | null>(null);

  const issues: IssueCardInfo[] = [
    {
      category: 'roads_potholes',
      title: 'Road Damage & Potholes',
      tagline: 'Craters, asphalt peeling, and uneven road surfaces endangering commuters.',
      department: 'Public Works Department (PWD)',
      sla: '24-48 Hours Target',
      typicalImpact: 'Major cause of two-wheeler skidding, spinal strain, vehicle axle breakage, and peak traffic congestion.',
      resolutionProcedure: 'Quick-response infrared asphalt patching van dispatched, base cleared, hot-mix rolled and compacted.',
      icon: Hammer,
      imageUrl: 'https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?auto=format&fit=crop&w=700&q=80',
      badgeColor: 'bg-red-50 text-red-700 border-red-200',
    },
    {
      category: 'garbage_dumping',
      title: 'Garbage Accumulation',
      tagline: 'Uncollected domestic and commercial waste accumulating along walkways.',
      department: 'Solid Waste Management & Sanitation Board',
      sla: '18-24 Hours Target',
      typicalImpact: 'Breeding ground for dengue/malaria mosquitoes, rodent infestations, and severe air quality degradation.',
      resolutionProcedure: 'Hydraulic compactor tipper vehicle deployed, perimeter bleached, night patrolling unit designated.',
      icon: Trash2,
      imageUrl: 'https://images.unsplash.com/photo-1605600659908-0ef719419d41?auto=format&fit=crop&w=700&q=80',
      badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    {
      category: 'drainage_sewage',
      title: 'Drainage & Sewage Overflow',
      tagline: 'Clogged storm canals, open manholes, and hazardous blackwater backflow.',
      department: 'Stormwater Drainage & Flood Control Cell',
      sla: '24-36 Hours Target',
      typicalImpact: 'Direct contamination of drinking water lines, foul smell, and monsoon overflow into residential basements.',
      resolutionProcedure: 'High-velocity jetting cum suction machine deployed to extract solid debris and silt blockages.',
      icon: Waves,
      imageUrl: 'https://images.unsplash.com/photo-1541888946425-d0fbb18f15f7?auto=format&fit=crop&w=700&q=80',
      badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    },
    {
      category: 'water_supply',
      title: 'Irregular Water Supply & Leaks',
      tagline: 'High-pressure feeder pipe bursts, murky water, or unannounced supply cuts.',
      department: 'Water Supply & Sewerage Board',
      sla: '24 Hours Target',
      typicalImpact: 'Acute drinking water scarcity forcing reliance on unregulated private water tankers at high cost.',
      resolutionProcedure: 'Distribution valve isolated, trench excavated by mini-JCB, damaged pipe sleeve welded and pressure-tested.',
      icon: Droplets,
      imageUrl: 'https://images.unsplash.com/photo-1584438784894-089d6a62b8fa?auto=format&fit=crop&w=700&q=80',
      badgeColor: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    },
    {
      category: 'streetlights_electricity',
      title: 'Streetlight & Electrical Failures',
      tagline: 'Dark street corridors, hanging live wires, and damaged transformer boxes.',
      department: 'Electricity Supply Company (Lighting Grid)',
      sla: '12-24 Hours Target',
      typicalImpact: 'Immediate risk of pedestrian electrocution during rains, vehicle collisions, and night crime.',
      resolutionProcedure: 'Line technician checks feeder pillar fuse, replaces burnt LED driver module, and secures earthing.',
      icon: Zap,
      imageUrl: 'https://images.unsplash.com/photo-1509114397022-ed747cca3f65?auto=format&fit=crop&w=700&q=80',
      badgeColor: 'bg-yellow-50 text-yellow-800 border-yellow-200',
    },
    {
      category: 'public_sanitation',
      title: 'Public Sanitation & Toilets',
      tagline: 'Unhygienic community latrines, broken plumbing taps, and missing doors.',
      department: 'Solid Waste Management & Sanitation Board',
      sla: '24-48 Hours Target',
      typicalImpact: 'Violates basic human dignity, especially affecting women, senior citizens, and transit workers.',
      resolutionProcedure: 'Contractor replaces water fixtures, restores overhead cistern, conducts deep sanitization wash.',
      icon: Building2,
      imageUrl: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=700&q=80',
      badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    {
      category: 'illegal_dumping',
      title: 'Illegal Waste Dumping & Debris',
      tagline: 'Midnight dumping of concrete debris, plastic sacks, and industrial scraps.',
      department: 'Municipal Corporation General Cell',
      sla: '48 Hours Target',
      typicalImpact: 'Destruction of green buffers, encroachment on lake beds, and dangerous glass/wire debris on roads.',
      resolutionProcedure: 'CCTV footage audited by ward marshall, heavy excavators clear debris, property owner fined under Municipal Act.',
      icon: AlertOctagon,
      imageUrl: 'https://images.unsplash.com/photo-1530587191325-3db32d826c18?auto=format&fit=crop&w=700&q=80',
      badgeColor: 'bg-rose-50 text-rose-700 border-rose-200',
    },
    {
      category: 'damaged_infrastructure',
      title: 'Damaged Public Infrastructure',
      tagline: 'Broken footpath slabs, missing drain covers, collapsed divider railings.',
      department: 'Public Works Department (Roads & Bridges)',
      sla: '24-72 Hours Target',
      typicalImpact: 'Hazardous for school children and elderly pedestrians; vehicles falling into open stormwater trenches.',
      resolutionProcedure: 'Heavy-duty precast RCC slabs hoisted in place, structural steel re-anchored, yellow safety stripes painted.',
      icon: Construction,
      imageUrl: 'https://images.unsplash.com/photo-1518458028785-8fbcd101ebb9?auto=format&fit=crop&w=700&q=80',
      badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
    },
  ];

  return (
    <section className="py-24 bg-[#F6F8FB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F28C28]/10 border border-[#F28C28]/25 text-xs font-bold text-[#F28C28] uppercase tracking-wider">
            <span>Everyday Citizen Priorities</span>
          </div>
          
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#10243A] tracking-tight">
            Small Problems. Big Impact on Everyday Life.
          </h2>
          
          <p className="text-slate-600 text-base sm:text-lg">
            Unaddressed minor civic issues rapidly snowball into safety hazards and traffic gridlocks.
            The Public Grievance and Civic Issue Reporting System empowers you to trigger immediate municipal accountability.
          </p>
        </div>

        {/* 8 Interactive Issue Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {issues.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.category}
                className="group bg-white rounded-2xl overflow-hidden border border-slate-200/80 shadow-md hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  {/* Photo with subtle zoom */}
                  <div className="relative h-44 w-full overflow-hidden bg-slate-900">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 opacity-90 group-hover:opacity-100"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    
                    <span className="absolute top-3 right-3 text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/60 text-white backdrop-blur-sm border border-white/20">
                      {item.sla}
                    </span>

                    <div className="absolute bottom-3 left-3 flex items-center gap-2">
                      <div className="p-2 rounded-lg bg-[#10243A] text-white shadow-md">
                        <Icon className="w-4 h-4 text-[#F28C28]" />
                      </div>
                      <span className="text-xs font-bold text-white drop-shadow-md">
                        {item.title}
                      </span>
                    </div>
                  </div>

                  {/* Body Text */}
                  <div className="p-5 space-y-2">
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {item.tagline}
                    </p>

                    <div className="pt-2 text-[11px] text-slate-500">
                      Assigned Authority: <strong className="text-[#10243A] block">{item.department}</strong>
                    </div>
                  </div>
                </div>

                {/* Card Action Buttons */}
                <div className="p-5 pt-0 flex items-center gap-2">
                  <button
                    onClick={() => setSelectedIssue(item)}
                    className="flex-1 text-center py-2 px-3 text-xs font-semibold text-[#10243A] hover:bg-slate-100 rounded-lg transition-colors border border-slate-200"
                  >
                    Learn More
                  </button>

                  <button
                    onClick={() => setActiveView('report-issue')}
                    className="flex-1 text-center py-2 px-3 text-xs font-bold bg-[#F28C28] hover:bg-[#d9771a] text-white rounded-lg transition-colors flex items-center justify-center gap-1 shadow-sm"
                  >
                    <span>Report</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

      </div>

      {/* Detailed Modal on Learn More */}
      {selectedIssue && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 relative animate-in zoom-in-95">
            <button
              onClick={() => setSelectedIssue(null)}
              className="absolute top-3 right-3 p-2 rounded-full bg-black/50 text-white hover:bg-black/80 transition-colors z-10"
              aria-label="Close Modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="relative h-48 w-full">
              <img
                src={selectedIssue.imageUrl}
                alt={selectedIssue.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-5">
                <h3 className="text-xl font-bold text-white">{selectedIssue.title}</h3>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Civic & Safety Impact
                </h4>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {selectedIssue.typicalImpact}
                </p>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Standard Municipal Redressal Protocol
                </h4>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {selectedIssue.resolutionProcedure}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <span className="text-slate-400 block font-medium">Department</span>
                  <span className="font-bold text-[#10243A]">{selectedIssue.department}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">Target SLA</span>
                  <span className="font-bold text-[#16A36A]">{selectedIssue.sla}</span>
                </div>
              </div>

              <div className="pt-4 flex items-center gap-3">
                <button
                  onClick={() => setSelectedIssue(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    setSelectedIssue(null);
                    setActiveView('report-issue');
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-[#F28C28] hover:bg-[#d9771a] text-xs font-bold text-white shadow-md flex items-center justify-center gap-1.5"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Report this Issue</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
