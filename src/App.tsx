import React, { useEffect } from 'react';
import { CivicProvider, useCivic } from './context/CivicContext';
import { Navbar } from './components/layout/Navbar';
import { LandingPage } from './components/landing/LandingPage';
import { CivicInteractiveMap } from './components/map/CivicInteractiveMap';
import { ReportComplaintModal } from './components/complaints/ReportComplaintModal';
import { ComplaintTracker } from './components/tracking/ComplaintTracker';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { CitizenDashboard } from './components/citizen/CitizenDashboard';
import { DepartmentDirectory } from './components/departments/DepartmentDirectory';
import { AuthModal } from './components/auth/AuthModal';
import { Footer } from './components/landing/Footer';
import { CheckCircle2, AlertTriangle, Info } from 'lucide-react';

const AppContent: React.FC = () => {
  const { activeView, setActiveView, setTrackingId, toast } = useCivic();

  // Support deep links & autostart query parameters
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    const trackParam = params.get('track');
    const autostart = params.get('autostart');

    if (trackParam) {
      setTrackingId(trackParam);
      setActiveView('track-complaint');
    } else if (viewParam) {
      if (
        ['landing', 'interactive-map', 'report-issue', 'track-complaint', 'admin-dashboard', 'citizen-portal', 'departments'].includes(
          viewParam
        )
      ) {
        setActiveView(viewParam as any);
      }
    } else if (autostart === '1') {
      setActiveView('interactive-map');
    }
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] font-['Inter',sans-serif] selection:bg-[#F28C28]/20 selection:text-[#10243A]">
      <Navbar />

      <main className="flex-1">
        {activeView === 'landing' && <LandingPage />}
        {activeView === 'interactive-map' && <CivicInteractiveMap />}
        {activeView === 'report-issue' && <ReportComplaintModal />}
        {activeView === 'track-complaint' && <ComplaintTracker />}
        {activeView === 'admin-dashboard' && <AdminDashboard />}
        {activeView === 'citizen-portal' && <CitizenDashboard />}
        {activeView === 'departments' && <DepartmentDirectory />}
      </main>

      <Footer />
      <AuthModal />

      {/* Global Floating Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#10243A] text-white p-4 rounded-xl shadow-2xl border border-white/20 flex items-start gap-3 animate-in slide-in-from-bottom-5">
          {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 text-[#16A36A] shrink-0 mt-0.5" />}
          {toast.type === 'error' && <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />}
          {toast.type === 'info' && <Info className="w-5 h-5 text-[#F28C28] shrink-0 mt-0.5" />}
          <div className="text-xs text-slate-200 leading-snug">
            {toast.message}
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <CivicProvider>
      <AppContent />
    </CivicProvider>
  );
}
