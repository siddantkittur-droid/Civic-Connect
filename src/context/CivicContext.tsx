import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Complaint,
  ComplaintNotificationRecord,
  Department,
  NotificationPreference,
  SupportedLanguage,
  UserProfile,
  ComplaintStatus,
} from '../types';
import { initialComplaints, initialDepartments } from '../data/seedData';
import { translations } from '../data/translations';
import { generateComplaintId } from '../utils/complaintLogic';
import { canAccessRoute, mapAuthErrorMessage, type ProtectedView } from '../utils/authValidation';
import { auth, authFetch, signOutFirebase } from '../lib/firebase';

interface CivicContextType {
  complaints: Complaint[];
  notifications: ComplaintNotificationRecord[];
  refreshNotifications: () => Promise<void>;
  departments: Department[];
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  currentUser: UserProfile | null;
  setCurrentUser: (user: UserProfile | null) => void;
  authLoading: boolean;
  needsProfileCompletion: boolean;
  refreshSession: () => Promise<UserProfile | null>;
  updateUserProfile: (updates: {
    fullName: string;
    email?: string;
    city: string;
    ward: string;
    notificationPreference?: NotificationPreference;
  }) => Promise<{ ok: boolean; error?: string }>;
  signOutUser: () => Promise<void>;
  activeView: ProtectedView;
  setActiveView: (view: ProtectedView) => void;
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

const COMPLAINTS_KEY = 'pgcirs_complaints_v1';
const LANG_KEY = 'pgcirs_lang_v1';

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
  const [notifications, setNotifications] = useState<ComplaintNotificationRecord[]>([]);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  const [activeView, setActiveViewState] = useState<ProtectedView>('landing');
  const [trackingId, setTrackingId] = useState<string>('CC-KA-BLR-2026-8492');
  const [authModalOpen, setAuthModalOpenState] = useState<boolean>(false);
  const [authRole, setAuthRole] = useState<'citizen' | 'admin'>('citizen');
  const [pendingView, setPendingView] = useState<ProtectedView | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const inFlightSyncRef = useRef<Promise<UserProfile | null> | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4500);
  }, []);

  useEffect(() => {
    localStorage.setItem(COMPLAINTS_KEY, JSON.stringify(complaints));
  }, [complaints]);

  const mergeDbComplaints = useCallback((dbRows: Complaint[]) => {
    if (!dbRows || dbRows.length === 0) return;
    setComplaints((prev) => {
      const byId = new Map<string, Complaint>();
      dbRows.forEach((c) => byId.set(c.id, c));
      prev.forEach((c) => {
        if (!byId.has(c.id)) byId.set(c.id, c);
      });
      return Array.from(byId.values());
    });
  }, []);

  const refreshNotifications = useCallback(async () => {
    if (!auth.currentUser) {
      setNotifications([]);
      return;
    }
    try {
      const listEndpoint = currentUser?.role === 'admin' ? '/api/admin/complaints' : '/api/complaints/my';
      const [notifRes, listRes] = await Promise.all([
        authFetch('/api/notifications/my'),
        authFetch(listEndpoint),
      ]);
      if (notifRes.ok) {
        const data = (await notifRes.json()) as { notifications?: ComplaintNotificationRecord[] };
        setNotifications(data.notifications || []);
      }
      if (listRes.ok) {
        const listData = (await listRes.json()) as { complaints?: Complaint[] };
        if (listData.complaints) {
          mergeDbComplaints(listData.complaints);
        }
      }
    } catch (err) {
      console.warn('Notification load warning:', err);
    }
  }, [currentUser?.role, mergeDbComplaints]);

  const syncSessionFromFirebase = useCallback(async (): Promise<UserProfile | null> => {
    if (!auth.currentUser) {
      setCurrentUser(null);
      setNotifications([]);
      return null;
    }

    if (inFlightSyncRef.current) {
      return inFlightSyncRef.current;
    }

    const syncPromise = (async (): Promise<UserProfile | null> => {
      try {
        const res = await authFetch('/api/auth/session', { method: 'POST' });
        if (!res.ok) {
          if (res.status === 401) {
            await signOutFirebase();
            setCurrentUser(null);
            setNotifications([]);
            showToast('Your session expired. Please sign in again.', 'error');
          }
          return null;
        }
        const data = (await res.json()) as { user: UserProfile };
        setCurrentUser(data.user);

        // Load authenticated user's complaints (or all DB complaints if verified admin)
        const listEndpoint = data.user.role === 'admin' ? '/api/admin/complaints' : '/api/complaints/my';
        const [listRes, notifRes] = await Promise.all([
          authFetch(listEndpoint),
          authFetch('/api/notifications/my'),
        ]);
        if (listRes.ok) {
          const listData = (await listRes.json()) as { complaints?: Complaint[] };
          if (listData.complaints) {
            mergeDbComplaints(listData.complaints);
          }
        }
        if (notifRes.ok) {
          const notifData = (await notifRes.json()) as { notifications?: ComplaintNotificationRecord[] };
          setNotifications(notifData.notifications || []);
        }
        return data.user;
      } catch (err) {
        console.error('Session restore failed:', err);
        return null;
      } finally {
        inFlightSyncRef.current = null;
      }
    })();

    inFlightSyncRef.current = syncPromise;
    return syncPromise;
  }, [mergeDbComplaints, showToast]);

  // Restore Firebase Auth session automatically across page reloads & token expiry
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setNotifications([]);
        setAuthLoading(false);
        return;
      }
      setAuthLoading(true);
      await syncSessionFromFirebase();
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, [syncSessionFromFirebase]);

  // Redirect user cleanly away from protected routes if signed out, or into pending view once authenticated
  useEffect(() => {
    if (authLoading) return;

    if (currentUser && currentUser.profileCompleted && pendingView) {
      const check = canAccessRoute(pendingView, currentUser);
      if (check.allowed) {
        setActiveViewState(pendingView);
      } else {
        setActiveViewState(currentUser.role === 'admin' ? 'admin-dashboard' : 'citizen-portal');
        showToast('Access denied. Verified Administrator privileges are required.', 'error');
      }
      setPendingView(null);
      setAuthModalOpenState(false);
      return;
    }

    const currentCheck = canAccessRoute(activeView, currentUser);
    if (!currentCheck.allowed) {
      if (currentCheck.reason === 'unauthenticated') {
        const targetRole = activeView === 'admin-dashboard' ? 'admin' : 'citizen';
        setPendingView(activeView);
        setAuthRole(targetRole);
        setActiveViewState('landing');
        setAuthModalOpenState(true);
        showToast(
          targetRole === 'admin'
            ? 'Please sign in with an Administrator account to access the Official Dashboard.'
            : 'Please sign in to access this portal.',
          'info'
        );
      } else if (currentCheck.reason === 'forbidden') {
        setActiveViewState('citizen-portal');
        showToast('Unauthorized access: Official Dashboard is restricted to verified Administrators.', 'error');
      }
    }
  }, [activeView, authLoading, currentUser, pendingView, showToast]);

  const setActiveView = useCallback(
    (view: ProtectedView) => {
      if (!authLoading) {
        const check = canAccessRoute(view, currentUser);
        if (!check.allowed) {
          if (check.reason === 'unauthenticated') {
            const targetRole = view === 'admin-dashboard' ? 'admin' : 'citizen';
            setPendingView(view);
            setAuthRole(targetRole);
            setAuthModalOpenState(true);
            showToast(
              targetRole === 'admin'
                ? 'Please sign in with an Administrator account to access the Official Dashboard.'
                : 'Please sign in to access your portal.',
              'info'
            );
            return;
          }
          if (check.reason === 'forbidden') {
            showToast('Access denied. Official Dashboard is restricted to verified Municipal Administrators.', 'error');
            return;
          }
        }
      }
      setActiveViewState(view);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [authLoading, currentUser, showToast]
  );

  const setAuthModalOpen = useCallback(
    (open: boolean) => {
      if (open && currentUser && currentUser.profileCompleted) {
        // Redirect already-authenticated users away from login modal to their dashboard
        setAuthModalOpenState(false);
        const dest: ProtectedView = currentUser.role === 'admin' ? 'admin-dashboard' : 'citizen-portal';
        setActiveViewState(dest);
        showToast(`Signed in as ${currentUser.name || 'Citizen'}. Redirected to your dashboard.`, 'info');
        return;
      }
      setAuthModalOpenState(open);
    },
    [currentUser, showToast]
  );

  const updateUserProfile = useCallback(
    async (updates: {
      fullName: string;
      email?: string;
      city: string;
      ward: string;
      notificationPreference?: NotificationPreference;
    }) => {
      try {
        const res = await authFetch('/api/auth/profile', {
          method: 'PATCH',
          body: JSON.stringify(updates),
        });
        const data = (await res.json()) as { user?: UserProfile; error?: string };
        if (!res.ok || !data.user) {
          return { ok: false, error: data.error || 'Could not save profile changes.' };
        }
        setCurrentUser(data.user);
        showToast('Your citizen profile and notification preferences have been saved.', 'success');
        return { ok: true };
      } catch (err) {
        return { ok: false, error: mapAuthErrorMessage(err) };
      }
    },
    [showToast]
  );

  const signOutUser = useCallback(async () => {
    try {
      await signOutFirebase();
      setCurrentUser(null);
      setNotifications([]);
      setPendingView(null);
      if (activeView === 'citizen-portal' || activeView === 'admin-dashboard') {
        setActiveViewState('landing');
      }
      showToast('You have been signed out securely.', 'info');
    } catch (err) {
      showToast(mapAuthErrorMessage(err), 'error');
    }
  }, [activeView, showToast]);

  const setLanguage = (lang: SupportedLanguage) => {
    setLanguageState(lang);
    localStorage.setItem(LANG_KEY, lang);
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
          author: 'Public Grievance and Civic Issue Reporting System AI Engine',
        },
      ],
    };

    setComplaints((prev) => [fullComplaint, ...prev]);

    if (auth.currentUser) {
      authFetch('/api/complaints', {
        method: 'POST',
        body: JSON.stringify(newComplaintData),
      })
        .then(async (res) => {
          if (res.ok) {
            const payload = (await res.json()) as { complaint?: Complaint };
            if (payload.complaint) {
              setComplaints((prev) => [
                payload.complaint!,
                ...prev.filter((c) => c.id !== fullComplaint.id),
              ]);
              setTrackingId(payload.complaint.id);
            }
          }
        })
        .catch((err) => console.warn('Background complaint sync warning:', err));
    }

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

    if (auth.currentUser && currentUser?.role === 'admin') {
      authFetch(`/api/admin/complaints/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: newStatus,
          remarks,
          resolutionPhotoUrl,
          officerName,
        }),
      })
        .then(async (res) => {
          if (res.ok) {
            const payload = (await res.json()) as {
              notificationTriggered?: boolean;
            };
            if (payload.notificationTriggered) {
              showToast(
                `Complaint ${id} marked Resolved. Citizen resolution notification processed.`,
                'success'
              );
              void refreshNotifications();
            }
          }
        })
        .catch((err) => console.warn('Admin DB update sync warning:', err));
    }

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

    if (auth.currentUser) {
      authFetch(`/api/complaints/${encodeURIComponent(id)}/feedback`, {
        method: 'POST',
        body: JSON.stringify({ rating, comment }),
      })
        .then((res) => {
          if (res.ok) void refreshNotifications();
        })
        .catch((err) => console.warn('Feedback sync warning:', err));
    }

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

  const needsProfileCompletion = Boolean(currentUser && !currentUser.profileCompleted);

  return (
    <CivicContext.Provider
      value={{
        complaints,
        notifications,
        refreshNotifications,
        departments,
        language,
        setLanguage,
        currentUser,
        setCurrentUser,
        authLoading,
        needsProfileCompletion,
        refreshSession: syncSessionFromFirebase,
        updateUserProfile,
        signOutUser,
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
