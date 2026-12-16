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
import { CheckCircle2, AlertTriangle, Info, ShieldAlert, Lock } from 'lucide-react';

const ProtectedGateFallback: React.FC<{
  mode: 'unauthenticated' | 'forbidden';
  onSignIn: () => void;
  onGoHome: () => void;
}> = ({ mode, onSignIn, onGoHome }) => (
  <div className="min-h-[70vh] flex items-center justify-center px-4 pt-28 pb-16">
    <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-xl p-8 text-center space-y-4">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-[#10243A] text-[#F28C28] flex items-center justify-center shadow-md">
        {mode === 'forbidden' ? <ShieldAlert className="w-7 h-7" /> : <Lock className="w-7 h-7" />}
      </div>
      <h1 className="text-xl font-extrabold text-[#10243A]">
        {mode === 'forbidden' ? 'Administrator Access Required' : 'Authentication Required'}
      </h1>
      <p className="text-xs text-slate-600 leading-relaxed">
        {mode === 'forbidden'
          ? 'You are signed in as a Citizen. The Official Municipal Control Room is restricted to verified Administrators.'
          : 'Please sign in using Google or your verified Indian mobile number (+91) to access this protected portal.'}
      </p>
      <div className="flex items-center justify-center gap-3 pt-2">
        {mode === 'unauthenticated' && (
          <button
            onClick={onSignIn}
            className="px-5 py-2.5 rounded-xl bg-[#F28C28] hover:bg-[#d9771a] text-white text-xs font-bold shadow-md cursor-pointer"
          >
            Sign In Now
          </button>
        )}
        <button
          onClick={onGoHome}
          className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold cursor-pointer"
        >
          Return Home
        </button>
      </div>
    </div>
  </div>
);

const AppContent: React.FC = () => {
  const {
    activeView,
    setActiveView,
    setTrackingId,
    complaints,
    toast,
    currentUser,
    authLoading,
    setAuthModalOpen,
    setAuthRole,
  } = useCivic();

  // Support deep links & autostart query parameters
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    const trackParam = params.get('track');
    const autostart = params.get('autostart');

    if (trackParam) {
      setTrackingId(trackParam);
      setActiveView('track-complaint');
    } else if (viewParam === 'login') {
      setAuthModalOpen(true);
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

  // If a user arrives via notification deep link (?track=<ID>) for a private complaint while signed out,
  // prompt sign-in so their authenticated complaint record loads right into the tracker.
  useEffect(() => {
    if (authLoading) return;
    const params = new URLSearchParams(window.location.search);
    const trackParam = params.get('track');
    if (trackParam && !currentUser) {
      const existsInPublicList = complaints.some(
        (c) => c.id.toLowerCase() === trackParam.trim().toLowerCase()
      );
      if (!existsInPublicList) {
        setAuthModalOpen(true);
      }
    }
  }, [authLoading, currentUser, complaints, setAuthModalOpen]);

  const renderMainContent = () => {
    if (activeView === 'landing') return <LandingPage />;
    if (activeView === 'interactive-map') return <CivicInteractiveMap />;
    if (activeView === 'report-issue') return <ReportComplaintModal />;
    if (activeView === 'track-complaint') return <ComplaintTracker />;
    if (activeView === 'departments') return <DepartmentDirectory />;

    if (activeView === 'citizen-portal') {
      if (authLoading) {
        return (
          <div className="min-h-[70vh] flex items-center justify-center pt-28 text-sm text-slate-600">
            Verifying authenticated session...
          </div>
        );
      }
      if (!currentUser) {
        return (
          <ProtectedGateFallback
            mode="unauthenticated"
            onSignIn={() => {
              setAuthRole('citizen');
              setAuthModalOpen(true);
            }}
            onGoHome={() => setActiveView('landing')}
          />
        );
      }
      return <CitizenDashboard />;
    }

    if (activeView === 'admin-dashboard') {
      if (authLoading) {
        return (
          <div className="min-h-[70vh] flex items-center justify-center pt-28 text-sm text-slate-600">
            Verifying administrator credentials...
          </div>
        );
      }
      if (!currentUser) {
        return (
          <ProtectedGateFallback
            mode="unauthenticated"
            onSignIn={() => {
              setAuthRole('admin');
              setAuthModalOpen(true);
            }}
            onGoHome={() => setActiveView('landing')}
          />
        );
      }
      if (currentUser.role !== 'admin') {
        return (
          <ProtectedGateFallback
            mode="forbidden"
            onSignIn={() => {
              setAuthRole('admin');
              setAuthModalOpen(true);
            }}
            onGoHome={() => setActiveView('citizen-portal')}
          />
        );
      }
      return <AdminDashboard />;
    }

    return <LandingPage />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] font-['Inter',sans-serif] selection:bg-[#F28C28]/20 selection:text-[#10243A]">
      <Navbar />

      <main className="flex-1">{renderMainContent()}</main>

      <Footer />
      <AuthModal />

      {/* Global Floating Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#10243A] text-white p-4 rounded-xl shadow-2xl border border-white/20 flex items-start gap-3 animate-in slide-in-from-bottom-5">
          {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 text-[#16A36A] shrink-0 mt-0.5" />}
          {toast.type === 'error' && <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />}
          {toast.type === 'info' && <Info className="w-5 h-5 text-[#F28C28] shrink-0 mt-0.5" />}
          <div className="text-xs text-slate-200 leading-snug">{toast.message}</div>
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
