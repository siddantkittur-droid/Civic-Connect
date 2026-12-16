import React, { useState, useEffect, useRef } from 'react';
import type { ConfirmationResult, RecaptchaVerifier } from 'firebase/auth';
import { useCivic } from '../../context/CivicContext';
import {
  X,
  Smartphone,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  User,
  MapPin,
  Mail,
  ArrowLeft,
  Clock,
} from 'lucide-react';
import {
  initPhoneRecaptcha,
  sendMobileOtp,
  signInWithGooglePopup,
} from '../../lib/firebase';
import {
  extractIndianMobileDigits,
  isValidOtpCode,
  mapAuthErrorMessage,
  maskIndianPhone,
  normalizeIndianPhone,
  validateProfileInput,
} from '../../utils/authValidation';

type AuthStep = 'login' | 'otp' | 'complete-profile' | 'terms' | 'privacy';

const RESEND_COOLDOWN_SECONDS = 60;
const EMPTY_OTP_DIGITS = ['', '', '', '', '', ''];

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    setAuthModalOpen,
    authRole,
    setAuthRole,
    currentUser,
    needsProfileCompletion,
    refreshSession,
    updateUserProfile,
    setActiveView,
    showToast,
  } = useCivic();

  const isAdminMode = authRole === 'admin';

  const [step, setStep] = useState<AuthStep>('login');
  const [countryCode, setCountryCode] = useState('+91');
  const [mobileInput, setMobileInput] = useState('');
  const [normalizedPhone, setNormalizedPhone] = useState('');
  const [otpDigits, setOtpDigits] = useState<string[]>(EMPTY_OTP_DIGITS);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);

  // Profile completion fields for first-time mobile OTP users
  const [fullName, setFullName] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [cityInput, setCityInput] = useState('Bengaluru');
  const [wardInput, setWardInput] = useState('Ward 82 (Indiranagar)');
  const [profileSaving, setProfileSaving] = useState(false);

  const confirmationRef = useRef<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const isVisible = authModalOpen || needsProfileCompletion;
  const otpCode = otpDigits.join('');

  // Automatically open profile completion if authenticated via phone without full profile
  useEffect(() => {
    if (currentUser && needsProfileCompletion) {
      setFullName(currentUser.name || '');
      setEmailInput(currentUser.email || '');
      setCityInput(currentUser.city || 'Bengaluru');
      setWardInput(currentUser.ward || 'Ward 82 (Indiranagar)');
      setStep('complete-profile');
    }
  }, [currentUser, needsProfileCompletion]);

  // Countdown timer for OTP resend
  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setResendSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendSeconds]);

  // Auto-focus first OTP box when entering OTP verification screen
  useEffect(() => {
    if (isVisible && step === 'otp') {
      const id = window.setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 40);
      return () => window.clearTimeout(id);
    }
  }, [isVisible, step]);

  // Clean up reCAPTCHA verifier on unmount or modal close
  useEffect(() => {
    if (!authModalOpen) {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore cleanup error
        }
        recaptchaRef.current = null;
      }
      setErrorMsg(null);
      if (!needsProfileCompletion) {
        setStep('login');
        setOtpDigits(EMPTY_OTP_DIGITS);
      }
    }
  }, [authModalOpen, needsProfileCompletion]);

  if (!isVisible) return null;

  const isBusy = googleLoading || otpSending || otpVerifying || profileSaving;

  const clearRecaptcha = () => {
    if (recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // ignore cleanup error
      }
      recaptchaRef.current = null;
    }
  };

  const recreateRecaptcha = (): RecaptchaVerifier => {
    if (!recaptchaContainerRef.current) {
      throw new Error('Security verification element is unavailable.');
    }
    clearRecaptcha();
    recaptchaRef.current = initPhoneRecaptcha(recaptchaContainerRef.current, () => {
      recaptchaRef.current = null;
    });
    return recaptchaRef.current;
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setGoogleLoading(true);
    try {
      await signInWithGooglePopup();
      const user = await refreshSession();
      if (!user) {
        setErrorMsg('Signed in with Google, but your profile could not be loaded. Please try again.');
        return;
      }
      if (isAdminMode && user.role !== 'admin') {
        showToast(
          'Signed in as Citizen. Official Dashboard access requires verified Municipal Administrator privileges.',
          'error'
        );
      } else {
        showToast(
          `Welcome, ${user.name || (user.role === 'admin' ? 'Administrator' : 'Citizen')}! Signed in via Google.`,
          'success'
        );
      }
      if (user.profileCompleted) {
        setAuthModalOpen(false);
        setActiveView(user.role === 'admin' ? 'admin-dashboard' : 'citizen-portal');
      } else {
        setStep('complete-profile');
      }
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const triggerOtpDispatch = async (phoneCandidate: string) => {
    setErrorMsg(null);

    if (countryCode !== '+91') {
      setErrorMsg('Enter a valid 10-digit mobile number.');
      return;
    }

    const normalized = normalizeIndianPhone(phoneCandidate);
    if (!normalized) {
      setErrorMsg('Enter a valid 10-digit mobile number.');
      return;
    }

    setOtpSending(true);
    try {
      // Server-side validation & rate-limit check BEFORE attempting SMS delivery
      const preflightRes = await fetch('/api/auth/otp-preflight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: normalized, mode: 'check' }),
      });
      const preflightData = (await preflightRes.json()) as {
        allowed?: boolean;
        error?: string;
        retryAfterSec?: number;
      };

      if (!preflightRes.ok || !preflightData.allowed) {
        if (preflightData.retryAfterSec) {
          setResendSeconds(preflightData.retryAfterSec);
        }
        setErrorMsg(preflightData.error || 'Unable to send OTP. Please try again later.');
        return;
      }

      const verifier = recreateRecaptcha();
      const confirmation = await sendMobileOtp(normalized, verifier);
      confirmationRef.current = confirmation;

      // Record cooldown/window quota only after SMS dispatch succeeds
      fetch('/api/auth/otp-sent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: normalized }),
      }).catch(() => undefined);

      setNormalizedPhone(normalized);
      setOtpDigits(EMPTY_OTP_DIGITS);
      setResendSeconds(RESEND_COOLDOWN_SECONDS);
      setStep('otp');
      showToast('OTP sent successfully. Please check your phone.', 'success');
      window.setTimeout(() => otpInputRefs.current[0]?.focus(), 40);
    } catch (err) {
      clearRecaptcha();
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setOtpSending(false);
    }
  };

  const handleSendOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await triggerOtpDispatch(mobileInput);
  };

  const handleResendOtp = async () => {
    if (resendSeconds > 0 || otpSending) return;
    await triggerOtpDispatch(normalizedPhone || mobileInput);
  };

  const handleOtpBoxChange = (index: number, rawValue: string) => {
    const digitsOnly = rawValue.replace(/\D/g, '');
    if (!digitsOnly) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    // Handle multi-digit input (e.g., mobile SMS autofill or quick typing)
    if (digitsOnly.length > 1) {
      const incoming = digitsOnly.slice(0, 6).split('');
      setOtpDigits((prev) => {
        const next = [...prev];
        const startAt = incoming.length >= 6 ? 0 : index;
        incoming.forEach((digit, offset) => {
          if (startAt + offset < 6) {
            next[startAt + offset] = digit;
          }
        });
        return next;
      });
      const targetIdx = Math.min((digitsOnly.length >= 6 ? 0 : index) + incoming.length, 5);
      otpInputRefs.current[targetIdx]?.focus();
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = digitsOnly;
      return next;
    });
    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpBoxKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (otpDigits[index]) {
        setOtpDigits((prev) => {
          const next = [...prev];
          next[index] = '';
          return next;
        });
      } else if (index > 0) {
        e.preventDefault();
        setOtpDigits((prev) => {
          const next = [...prev];
          next[index - 1] = '';
          return next;
        });
        otpInputRefs.current[index - 1]?.focus();
      }
      return;
    }

    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpBoxPaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!pasted) return;
    e.preventDefault();

    const digits = pasted.slice(0, 6).split('');
    setOtpDigits((prev) => {
      const next = [...prev];
      const startAt = digits.length >= 6 ? 0 : index;
      digits.forEach((digit, offset) => {
        if (startAt + offset < 6) {
          next[startAt + offset] = digit;
        }
      });
      return next;
    });

    const startAt = digits.length >= 6 ? 0 : index;
    const focusIdx = Math.min(startAt + digits.length - 1, 5);
    otpInputRefs.current[focusIdx]?.focus();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!isValidOtpCode(otpCode)) {
      setErrorMsg('Enter the 6-digit OTP sent to your mobile number.');
      const firstEmpty = otpDigits.findIndex((d) => !d);
      otpInputRefs.current[firstEmpty >= 0 ? firstEmpty : 0]?.focus();
      return;
    }

    if (!confirmationRef.current) {
      setErrorMsg('OTP expired. Request a new OTP.');
      setStep('login');
      return;
    }

    setOtpVerifying(true);
    try {
      await confirmationRef.current.confirm(otpCode);
      const user = await refreshSession();
      if (!user) {
        setErrorMsg('Verification failed. Please try again.');
        return;
      }

      if (user.profileCompleted) {
        if (isAdminMode && user.role !== 'admin') {
          showToast(
            'Signed in as Citizen. Official Dashboard access requires verified Municipal Administrator privileges.',
            'error'
          );
        } else {
          showToast(`Welcome back, ${user.name}!`, 'success');
        }
        setAuthModalOpen(false);
        setActiveView(user.role === 'admin' ? 'admin-dashboard' : 'citizen-portal');
      } else {
        showToast(
          `Mobile number verified! Please complete your ${user.role === 'admin' ? 'administrator' : 'citizen'} profile.`,
          'success'
        );
        setStep('complete-profile');
      }
    } catch (err) {
      setErrorMsg(mapAuthErrorMessage(err));
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleCompleteProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const check = validateProfileInput({
      fullName,
      email: emailInput,
      city: cityInput,
      ward: wardInput,
    });
    if (!check.valid) {
      setErrorMsg(check.error || 'Please verify your profile details.');
      return;
    }

    setProfileSaving(true);
    const result = await updateUserProfile({
      fullName: check.sanitized.fullName,
      email: check.sanitized.email,
      city: check.sanitized.city,
      ward: check.sanitized.ward,
    });
    setProfileSaving(false);

    if (!result.ok) {
      setErrorMsg(result.error || 'Unable to save your profile.');
      return;
    }

    setAuthModalOpen(false);
    setActiveView(currentUser?.role === 'admin' ? 'admin-dashboard' : 'citizen-portal');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071626]/75 backdrop-blur-sm animate-in fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-portal-heading"
    >
      {/* Firebase reCAPTCHA mount placed outside overflow-hidden card and flex flow so challenges are never clipped */}
      <div ref={recaptchaContainerRef} id="civic-recaptcha-container" className="fixed bottom-4 right-4 z-[70]" />

      <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 animate-in zoom-in-95">
        {/* Government Header */}
        <div className="p-6 bg-gradient-to-br from-[#10243A] via-[#10243A] to-[#071626] text-white relative">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#F28C28] to-[#d9771a] flex items-center justify-center text-white shadow-md shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] font-mono text-[#F28C28] font-bold tracking-wider uppercase block">
                  {isAdminMode
                    ? 'Municipal Administrator Portal'
                    : 'Citizen & Civic Portal Authentication'}
                </span>
                <h2 id="auth-portal-heading" className="text-lg font-extrabold text-white leading-tight">
                  {isAdminMode ? 'Admin Sign In' : 'Welcome to CivicConnect'}
                </h2>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Your City. Your Voice. Our Responsibility.
                </p>
              </div>
            </div>

            {!needsProfileCompletion && (
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors"
                aria-label="Close authentication modal"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Inline Error Banner */}
        {errorMsg && (
          <div
            role="alert"
            className="mx-6 mt-5 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{errorMsg}</span>
          </div>
        )}

        {/* Step 1: Main Login Screen (Google OAuth + Mobile Number +91) */}
        {step === 'login' && (
          <div className="p-6 space-y-5 text-xs">
            {/* Portal Role Switcher (Citizen Sign In / Admin Sign In) */}
            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200"
              role="tablist"
              aria-label="Select sign in portal"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!isAdminMode}
                onClick={() => {
                  setErrorMsg(null);
                  setAuthRole('citizen');
                }}
                className={`py-2 px-3 rounded-lg text-xs border transition-colors duration-75 cursor-pointer ${
                  !isAdminMode
                    ? 'bg-white border-slate-200 text-[#10243A] font-bold shadow-sm'
                    : 'bg-transparent border-transparent text-slate-600 hover:text-[#10243A] font-medium'
                }`}
              >
                Citizen Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isAdminMode}
                onClick={() => {
                  setErrorMsg(null);
                  setAuthRole('admin');
                }}
                className={`py-2 px-3 rounded-lg text-xs border transition-colors duration-75 cursor-pointer ${
                  isAdminMode
                    ? 'bg-white border-slate-200 text-[#10243A] font-bold shadow-sm'
                    : 'bg-transparent border-transparent text-slate-600 hover:text-[#10243A] font-medium'
                }`}
              >
                Admin Sign In
              </button>
            </div>

            {/* Official Google OAuth Button */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isBusy}
              className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-50 border-2 border-slate-200 hover:border-[#10243A]/30 text-[#10243A] font-bold text-sm shadow-sm transition-all flex items-center justify-center gap-3 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {googleLoading ? (
                <Loader2 className="w-5 h-5 animate-spin text-[#10243A]" />
              ) : (
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
              )}
              <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
            </button>

            {/* OR Divider */}
            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-200" />
              <span className="flex-shrink mx-3 text-[11px] font-bold text-slate-400 tracking-wider uppercase">
                OR
              </span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            {/* Mobile Number OTP Form */}
            <form onSubmit={handleSendOtpSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="citizen-mobile-input" className="font-bold text-[#10243A] block">
                  Continue with Mobile Number
                </label>
                <div className="flex items-stretch gap-2">
                  <div className="shrink-0">
                    <label htmlFor="india-country-code" className="sr-only">
                      Country Code
                    </label>
                    <select
                      id="india-country-code"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="h-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs font-bold text-[#10243A] focus:outline-none focus:border-[#F28C28]"
                    >
                      <option value="+91">IN +91</option>
                    </select>
                  </div>
                  <div className="relative flex-1">
                    <Smartphone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="citizen-mobile-input"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      placeholder="10-digit mobile number"
                      value={mobileInput}
                      onChange={(e) => setMobileInput(extractIndianMobileDigits(e.target.value))}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-[#10243A] placeholder-slate-400 focus:outline-none focus:border-[#F28C28] focus:ring-2 focus:ring-[#F28C28]/15"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  {isAdminMode
                    ? 'We will send a 6-digit SMS verification code to authenticate your Administrator account.'
                    : 'We will send a 6-digit SMS verification code to authenticate your Citizen account.'}
                </p>
              </div>

              <button
                type="submit"
                disabled={isBusy}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#10243A] to-[#163353] hover:brightness-110 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
              >
                {otpSending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#F28C28]" />
                    <span>Sending OTP...</span>
                  </>
                ) : (
                  <>
                    <span>Send OTP</span>
                    <ArrowRight className="w-4 h-4 text-[#F28C28]" />
                  </>
                )}
              </button>
            </form>

            {/* Legal Notice & Policy Links */}
            <div className="pt-2 border-t border-slate-100 text-center text-[11px] text-slate-500 leading-relaxed">
              By signing in, you agree to our{' '}
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setStep('terms');
                }}
                className="text-[#10243A] font-semibold underline hover:text-[#F28C28]"
              >
                Terms of Service
              </button>{' '}
              and{' '}
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setStep('privacy');
                }}
                className="text-[#10243A] font-semibold underline hover:text-[#F28C28]"
              >
                Privacy Policy
              </button>
              .{' '}
              {isAdminMode
                ? 'Administrator access requires a verified municipal admin account (allowlisted email or admin role).'
                : 'Public sign-in always creates a verified Citizen account.'}
            </div>
          </div>
        )}

        {/* Step 2: 6-Digit SMS OTP Verification */}
        {step === 'otp' && (
          <form onSubmit={handleVerifyOtp} noValidate className="p-6 space-y-5 text-xs">
            <div className="text-center space-y-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-bold text-[#F28C28] uppercase tracking-wider">
                SMS Verification
              </span>
              <h3 className="text-base font-bold text-[#10243A]">Verify Your Mobile Number</h3>
              <p className="text-xs text-slate-600">
                Verification code sent to <strong className="text-[#10243A]">{maskIndianPhone(normalizedPhone)}</strong>
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="otp-digit-0" className="font-bold text-[#10243A] block text-center">
                Enter 6-Digit One-Time Password
              </label>
              <div className="grid grid-cols-6 gap-2 max-w-[300px] mx-auto">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpInputRefs.current[idx] = el;
                    }}
                    id={`otp-digit-${idx}`}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                    aria-label={`OTP digit ${idx + 1} of 6`}
                    maxLength={idx === 0 ? 6 : 1}
                    value={digit}
                    onChange={(e) => handleOtpBoxChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpBoxKeyDown(idx, e)}
                    onPaste={(e) => handleOtpBoxPaste(idx, e)}
                    className="w-full h-12 text-center text-xl font-extrabold rounded-xl border border-slate-300 text-[#10243A] bg-white focus:outline-none focus:border-[#16A36A] focus:ring-2 focus:ring-[#16A36A]/20 transition-colors"
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full py-3 rounded-xl bg-[#16A36A] hover:bg-[#138d5c] text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {otpVerifying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying OTP...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Verify OTP</span>
                </>
              )}
            </button>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setOtpDigits(EMPTY_OTP_DIGITS);
                  setStep('login');
                }}
                className="text-slate-600 hover:text-[#10243A] font-medium flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Change Mobile Number</span>
              </button>

              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resendSeconds > 0 || otpSending}
                className={`font-bold flex items-center gap-1 ${
                  resendSeconds > 0
                    ? 'text-slate-400 cursor-not-allowed'
                    : 'text-[#F28C28] hover:underline cursor-pointer'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {resendSeconds > 0 ? `Resend OTP in ${resendSeconds}s` : 'Resend OTP'}
                </span>
              </button>
            </div>
          </form>
        )}

        {/* Step 3: Profile Completion for First-Time Mobile OTP Sign-In */}
        {step === 'complete-profile' && (
          <form onSubmit={handleCompleteProfile} className="p-6 space-y-4 text-xs">
            <div className="space-y-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-[#16A36A] uppercase tracking-wider">
                Account Verified
              </span>
              <h3 className="text-base font-bold text-[#10243A]">Complete Your Citizen Profile</h3>
              <p className="text-xs text-slate-600">
                Please provide your name and municipal ward details to register grievances.
              </p>
            </div>

            <div className="space-y-1">
              <label htmlFor="profile-fullname" className="font-bold text-[#10243A] block">
                Full Name <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="profile-fullname"
                  type="text"
                  required
                  placeholder="Enter your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs text-[#10243A] focus:outline-none focus:border-[#F28C28]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="profile-email" className="font-bold text-[#10243A] block">
                Email Address <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="profile-email"
                  type="email"
                  placeholder="citizen@example.com"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs text-[#10243A] focus:outline-none focus:border-[#F28C28]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="profile-city" className="font-bold text-[#10243A] block">
                  City
                </label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <select
                    id="profile-city"
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    className="w-full pl-8 pr-2 py-2.5 rounded-xl border border-slate-300 text-xs bg-white text-[#10243A] focus:outline-none focus:border-[#F28C28]"
                  >
                    <option value="Bengaluru">Bengaluru</option>
                    <option value="New Delhi">New Delhi</option>
                    <option value="Mumbai">Mumbai</option>
                    <option value="Pune">Pune</option>
                    <option value="Hyderabad">Hyderabad</option>
                    <option value="Chennai">Chennai</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="profile-ward" className="font-bold text-[#10243A] block">
                  Ward / Locality
                </label>
                <input
                  id="profile-ward"
                  type="text"
                  required
                  value={wardInput}
                  onChange={(e) => setWardInput(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs text-[#10243A] focus:outline-none focus:border-[#F28C28]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={profileSaving}
              className="w-full py-3 rounded-xl bg-[#16A36A] hover:bg-[#138d5c] text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {profileSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving Profile...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {currentUser?.role === 'admin'
                      ? 'Save & Enter Official Dashboard'
                      : 'Save & Enter Citizen Portal'}
                  </span>
                </>
              )}
            </button>
          </form>
        )}

        {/* Terms of Service Sub-View */}
        {step === 'terms' && (
          <div className="p-6 space-y-4 text-xs text-slate-700">
            <h3 className="text-base font-bold text-[#10243A]">Terms of Service</h3>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1 leading-relaxed">
              <p>
                CivicConnect (Public Grievance and Civic Issue Reporting System) enables citizens to
                submit verifiable municipal service grievances with location and photographic records.
              </p>
              <p>
                By authenticating via Google OAuth or Indian mobile SMS OTP, you agree to submit
                truthful civic reports and refrain from automated abuse, spam filings, or impersonation
                of municipal officials.
              </p>
              <p>
                All newly registered accounts are provisioned as Citizen accounts. Administrative roles
                are granted exclusively through authorized municipal verification.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep('login')}
              className="w-full py-2.5 rounded-xl bg-[#10243A] text-white font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </button>
          </div>
        )}

        {/* Privacy Policy Sub-View */}
        {step === 'privacy' && (
          <div className="p-6 space-y-4 text-xs text-slate-700">
            <h3 className="text-base font-bold text-[#10243A]">Privacy Policy</h3>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1 leading-relaxed">
              <p>
                We collect only the verified identity details required for grievance routing and status
                notifications: your name, email address (if signed in with Google) or verified mobile
                number, and municipal city/ward.
              </p>
              <p>
                One-time SMS passcodes are never stored in our database. Authentication tokens are
                cryptographically verified server-side, and citizens can access only their own private
                profile and personal grievance history.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep('login')}
              className="w-full py-2.5 rounded-xl bg-[#10243A] text-white font-bold text-xs flex items-center justify-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
