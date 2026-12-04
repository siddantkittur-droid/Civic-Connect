import React, { useState } from 'react';
import { useCivic } from '../../context/CivicContext';
import {
  X,
  User,
  Shield,
  Smartphone,
  Mail,
  Lock,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Building2,
} from 'lucide-react';

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, authRole, setAuthRole, setCurrentUser, showToast } = useCivic();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('Aditya Deshmukh');
  const [email, setEmail] = useState('aditya.deshmukh@example.com');
  const [phone, setPhone] = useState('+91 98450 12345');
  const [otpSent, setOtpSent] = useState(false);
  const [enteredOtp, setEnteredOtp] = useState('123456');

  if (!authModalOpen) return null;

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setOtpSent(true);
    showToast('Demo OTP generated: 123456 (Sent via simulated GovTech SMS Gateway)', 'info');
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (enteredOtp !== '123456') {
      showToast('Invalid OTP. Please enter 123456 for the demonstration.', 'error');
      return;
    }

    if (authRole === 'admin') {
      setCurrentUser({
        id: 'usr-adm-001',
        name: 'Er. Rajeshwar Rao',
        email: 'commissioner@civicconnect.gov.in',
        phone: '+91 80 2266 1122',
        role: 'admin',
        city: 'Bengaluru',
        ward: 'Zonal Headquarters',
      });
      showToast('Logged in as Municipal Commissioner / Admin', 'success');
    } else {
      setCurrentUser({
        id: `usr-cit-${Date.now().toString().slice(-4)}`,
        name: name || 'Aditya Deshmukh',
        email: email || 'citizen@civicconnect.gov.in',
        phone: phone || '+91 98450 12345',
        role: 'citizen',
        city: 'Bengaluru',
        ward: 'Ward 82 (Indiranagar)',
      });
      showToast('Citizen identity authenticated successfully!', 'success');
    }

    setAuthModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 animate-in zoom-in-95">
        
        {/* Header */}
        <div className="p-5 bg-[#10243A] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#F28C28] flex items-center justify-center text-white">
              {authRole === 'admin' ? <Shield className="w-4 h-4" /> : <User className="w-4 h-4" />}
            </div>
            <div>
              <span className="text-[10px] font-mono text-[#F28C28] font-bold block uppercase">
                {authRole === 'admin' ? 'GOVERNMENT OFFICER GATEWAY' : 'CITIZEN VERIFICATION'}
              </span>
              <h3 className="text-base font-bold text-white">
                {authRole === 'admin' ? 'Municipal Administration Portal' : mode === 'login' ? 'Citizen Sign In' : 'New Citizen Registration'}
              </h3>
            </div>
          </div>

          <button
            onClick={() => setAuthModalOpen(false)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Role Switcher Pill */}
        <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              setAuthRole('citizen');
              setOtpSent(false);
            }}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
              authRole === 'citizen'
                ? 'bg-[#10243A] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-200'
            }`}
          >
            Citizen Access
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthRole('admin');
              setOtpSent(false);
            }}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
              authRole === 'admin'
                ? 'bg-[#F28C28] text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-200'
            }`}
          >
            Official / Admin Access
          </button>
        </div>

        {/* Demo OTP Banner */}
        <div className="mx-6 mt-4 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <strong>Interactive Demonstration Auth:</strong>
            <p className="text-[11px] text-amber-800">
              Pre-filled with test credentials. Simulated OTP code is <strong>123456</strong>.
            </p>
          </div>
        </div>

        {/* Form Body */}
        {!otpSent ? (
          <form onSubmit={handleSendOtp} className="p-6 space-y-4 text-xs">
            {mode === 'register' && authRole === 'citizen' && (
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#F28C28]"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Mobile Number (India +91)</label>
              <div className="relative">
                <Smartphone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#F28C28]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">Email Address</label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#F28C28]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#10243A] hover:bg-[#163353] text-white font-bold text-xs shadow-md transition-colors flex items-center justify-center gap-1.5"
            >
              <span>Send Verification OTP</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#F28C28]" />
            </button>

            {authRole === 'citizen' && (
              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
                  className="text-xs text-[#F28C28] font-bold hover:underline"
                >
                  {mode === 'login' ? "Don't have an account? Register now" : 'Already registered? Sign in'}
                </button>
              </div>
            )}
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="p-6 space-y-4 text-xs">
            <div className="text-center space-y-1">
              <span className="font-bold text-slate-800">Enter 6-Digit OTP</span>
              <p className="text-[11px] text-slate-500">
                Sent to {phone} (Test code: <strong>123456</strong>)
              </p>
            </div>

            <div>
              <input
                type="text"
                required
                maxLength={6}
                value={enteredOtp}
                onChange={(e) => setEnteredOtp(e.target.value)}
                className="w-full tracking-widest text-center text-xl font-bold py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#16A36A]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#16A36A] hover:bg-[#138d5c] text-white font-bold text-xs shadow-md flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Verify & Access Portal</span>
            </button>

            <button
              type="button"
              onClick={() => setOtpSent(false)}
              className="w-full text-center text-xs text-slate-500 hover:text-slate-800"
            >
              Change Mobile Number
            </button>
          </form>
        )}

      </div>
    </div>
  );
};
