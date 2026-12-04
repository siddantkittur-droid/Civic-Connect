import React, { createContext, useContext, useState, useEffect } from 'react';
import { Complaint, Department, SupportedLanguage, UserProfile, ComplaintStatus } from '../types';
import { initialComplaints, initialDepartments } from '../data/seedData';
import { translations } from '../data/translations';
import { generateComplaintId } from '../utils/complaintLogic';

interface CivicContextType {
  complaints: Complaint[];
  departments: Department[];
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  currentUser: UserProfile | null;
  setCurrentUser: (user: UserProfile | null) => void;
  activeView: 'landing' | 'citizen-portal' | 'report-issue' | 'track-complaint' | 'interactive-map' | 'admin-dashboard' | 'departments';
  setActiveView: (view: 'landing' | 'citizen-portal' | 'report-issue' | 'track-complaint' | 'interactive-map' | 'admin-dashboard' | 'departments') => void;
  trackingId: string;
  setTrackingId: (id: string) => void;
  addComplaint: (newComplaint: Omit<Complaint, 'id' | 'createdAt' | 'updatedAt' | 'timeline' | 'upvotes'>) => Complaint;
  updateComplaintStatus: (id: string, newStatus: ComplaintStatus, remarks: string, resolutionPhotoUrl?: string, officerName?: string) => void;
  submitFeedback: (id: string, rating: number, comment: string) => void;
  upvoteComplaint: (id: string) => void;
  t: (key: string) => string;
  toast: { message: string; type: 'success' | 'info' | 'error' } | null;
  showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  authRole: 'citizen' | 'admin';
  setAuthRole: (role: 'citizen' | 'admin') => void;
  resetDemoData: () => void;
}

const CivicContext = createContext<CivicContextType | undefined>(undefined);

const COMPLAINTS_KEY = 'civicconnect_complaints_v2';
const USER_KEY = 'civicconnect_user_v2';
const LANG_KEY = 'civicconnect_lang_v2';

export const CivicProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<SupportedLanguage>(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return (saved as SupportedLanguage) || 'en';
  });

  const [complaints, setComplaints] = useState<Complaint[]>(() => {
    const saved = localStorage.getItem(COMPLAINTS_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved complaints', e);
      }
    }
    return initialComplaints;
  });

  const [departments] = useState<Department[]>(initialDepartments);

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem(USER_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved user', e);
      }
    }
    // Default demo citizen profile
    return {
      id: 'usr-cit-101',
      name: 'Aditya Deshmukh',
      email: 'aditya.deshmukh@example.com',
      phone: '+91 98450 12345',
      role: 'citizen',
      city: 'Bengaluru',
      ward: 'Ward 82 (Indiranagar)',
    };
  });

  const [activeView, setActiveView] = useState<'landing' | 'citizen-portal' | 'report-issue' | 'track-complaint' | 'interactive-map' | 'admin-dashboard' | 'departments'>('landing');
  const [trackingId, setTrackingId] = useState<string>('CC-KA-BLR-2026-8492');
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authRole, setAuthRole] = useState<'citizen' | 'admin'>('citizen');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);

  useEffect(() => {
    localStorage.setItem(COMPLAINTS_KEY, JSON.stringify(complaints));
  }, [complaints]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
    } else {
      localStorage.removeItem(USER_KEY);
    }
  }, [currentUser]);

  const setLanguage = (lang: SupportedLanguage) => {
    setLanguageState(lang);
    localStorage.setItem(LANG_KEY, lang);
  };

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4000);
  };

  const t = (key: string): string => {
    const dict = translations[language] || translations.en;
    return dict[key] || translations.en[key] || key;
  };

  const addComplaint = (
    newComplaintData: Omit<Complaint, 'id' | 'createdAt' | 'updatedAt' | 'timeline' | 'upvotes'>
  ): Complaint => {
    const now = new Date().toISOString();
    const cityCode = newComplaintData.location.city.slice(0, 3).toUpperCase() || 'BLR';
    const id = generateComplaintId('KA', cityCode);

    const fullComplaint: Complaint = {
      ...newComplaintData,
      id,
      createdAt: now,
      updatedAt: now,
      upvotes: 1,
      timeline: [
        {
          status: 'Submitted',
          timestamp: now,
          note: 'Grievance submitted by citizen with GPS location and photo documentation.',
          author: `${newComplaintData.citizenName} (Citizen)`,
        },
        {
          status: 'Under Review',
          timestamp: now,
          note: `Automated AI classification: ${newComplaintData.priority} priority assigned (${newComplaintData.priorityReason}).`,
          author: 'CivicConnect AI Engine',
        },
      ],
    };

    setComplaints((prev) => [fullComplaint, ...prev]);
    showToast(`Complaint registered successfully! ID: ${id}`, 'success');
    return fullComplaint;
  };

  const updateComplaintStatus = (
    id: string,
    newStatus: ComplaintStatus,
    remarks: string,
    resolutionPhotoUrl?: string,
    officerName?: string
  ) => {
    const now = new Date().toISOString();
    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          const updatedTimeline = [
            ...c.timeline,
            {
              status: newStatus,
              timestamp: now,
              note: remarks || `Status updated to ${newStatus}`,
              author: officerName || currentUser?.name || 'Municipal Officer',
            },
          ];

          return {
            ...c,
            status: newStatus,
            updatedAt: now,
            officialRemarks: remarks || c.officialRemarks,
            resolutionPhotoUrl: resolutionPhotoUrl || c.resolutionPhotoUrl,
            timeline: updatedTimeline,
          };
        }
        return c;
      })
    );
    showToast(`Complaint ${id} updated to ${newStatus}`, 'success');
  };

  const submitFeedback = (id: string, rating: number, comment: string) => {
    const now = new Date().toISOString();
    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          return {
            ...c,
            feedback: { rating, comment, submittedAt: now },
          };
        }
        return c;
      })
    );
    showToast('Citizen feedback & rating submitted. Thank you for making your ward better!', 'success');
  };

  const upvoteComplaint = (id: string) => {
    setComplaints((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          return { ...c, upvotes: (c.upvotes || 0) + 1 };
        }
        return c;
      })
    );
    showToast('Upvoted! Increased community visibility for this issue.', 'info');
  };

  const resetDemoData = () => {
    setComplaints(initialComplaints);
    localStorage.removeItem(COMPLAINTS_KEY);
    showToast('Demonstration data restored to official baseline.', 'info');
  };

  return (
    <CivicContext.Provider
      value={{
        complaints,
        departments,
        language,
        setLanguage,
        currentUser,
        setCurrentUser,
        activeView,
        setActiveView,
        trackingId,
        setTrackingId,
        addComplaint,
        updateComplaintStatus,
        submitFeedback,
        upvoteComplaint,
        t,
        toast,
        showToast,
        authModalOpen,
        setAuthModalOpen,
        authRole,
        setAuthRole,
        resetDemoData,
      }}
    >
      {children}
    </CivicContext.Provider>
  );
};

export const useCivic = () => {
  const context = useContext(CivicContext);
  if (!context) {
    throw new Error('useCivic must be used within a CivicProvider');
  }
  return context;
};
