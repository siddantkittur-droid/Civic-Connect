import React from 'react';
import { useCivic } from '../../context/CivicContext';
import { CheckCircle2, Clock, AlertCircle, FileCheck2, Info } from 'lucide-react';

export const ImpactStats: React.FC = () => {
  const { complaints, t } = useCivic();

  const totalComplaints = 14892 + complaints.length - 8;
  const resolvedCount = 12410 + complaints.filter((c) => c.status === 'Resolved').length;
  const inProgressCount = 1842 + complaints.filter((c) => c.status === 'In Progress').length;
  const avgHours = 34;

  const statCards = [
    {
      id: 'total',
      label: t('statTotal'),
      value: totalComplaints.toLocaleString('en-IN'),
      suffix: '+',
      change: '+14% this month',
      icon: FileCheck2,
      accent: 'border-l-4 border-l-[#10243A]',
      iconBg: 'bg-[#10243A]/10 text-[#10243A]',
    },
    {
      id: 'resolved',
      label: t('statResolved'),
      value: resolvedCount.toLocaleString('en-IN'),
      suffix: '',
      change: '83.3% SLA compliance',
      icon: CheckCircle2,
      accent: 'border-l-4 border-l-[#16A36A]',
      iconBg: 'bg-[#16A36A]/10 text-[#16A36A]',
    },
    {
      id: 'inprogress',
      label: t('statInProgress'),
      value: inProgressCount.toLocaleString('en-IN'),
      suffix: '',
      change: 'Active ward teams dispatched',
      icon: Clock,
      accent: 'border-l-4 border-l-[#F28C28]',
      iconBg: 'bg-[#F28C28]/10 text-[#F28C28]',
    },
    {
      id: 'avgTime',
      label: t('statAvgTime'),
      value: `${avgHours}`,
      suffix: ' Hours',
      change: '6h faster than state benchmark',
      icon: AlertCircle,
      accent: 'border-l-4 border-l-blue-600',
      iconBg: 'bg-blue-600/10 text-blue-600',
    },
  ];

  return (
    <section className="relative -mt-10 z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      {/* Demo Data Disclaimer Banner */}
      <div className="mb-3 flex items-center justify-between bg-amber-500/10 border border-amber-500/30 rounded-lg px-3.5 py-1.5 text-xs text-amber-900">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-amber-700 shrink-0" />
          <span className="font-semibold">{t('demoNotice')}</span>
        </div>
        <span className="text-[11px] text-amber-800 hidden sm:inline">
          Public Grievance Redressal Benchmark Prototype
        </span>
      </div>

      {/* Grid of 4 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.id}
              className={`bg-white rounded-xl p-5 shadow-xl shadow-slate-200/60 border border-slate-200/80 hover:shadow-2xl hover:-translate-y-0.5 transition-all duration-200 ${card.accent}`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {card.label}
                </span>
                <div className={`p-2 rounded-lg ${card.iconBg}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>

              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-3xl font-extrabold text-[#10243A] tracking-tight">
                  {card.value}
                </span>
                <span className="text-lg font-bold text-slate-600">{card.suffix}</span>
              </div>

              <div className="mt-2 text-xs font-medium text-slate-500 flex items-center gap-1.5">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#16A36A]" />
                <span>{card.change}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
