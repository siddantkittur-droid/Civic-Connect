import React, { useState, useEffect } from 'react';
import { useCivic } from '../../context/CivicContext';
import {
  Building2,
  MapPin,
  FileText,
  Search,
  Shield,
  Menu,
  X,
  Globe,
  PlusCircle,
  User,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import { SupportedLanguage } from '../../types';

export const Navbar: React.FC = () => {
  const {
    activeView,
    setActiveView,
    language,
    setLanguage,
    currentUser,
    authLoading,
    signOutUser,
    setAuthModalOpen,
    setAuthRole,
    t,
  } = useCivic();

  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 20) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { id: 'landing', label: t('home') },
    { id: 'interactive-map', label: t('interactiveMap'), icon: MapPin },
    { id: 'track-complaint', label: t('trackMyComplaint'), icon: Search },
    { id: 'departments', label: 'Departments', icon: Building2 },
    { id: 'admin-dashboard', label: t('adminDashboard'), icon: Shield },
  ];

  const handleLanguageChange = (lang: SupportedLanguage) => {
    setLanguage(lang);
    setLangDropdownOpen(false);
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled || activeView !== 'landing'
          ? 'bg-[#071626]/95 backdrop-blur-md shadow-lg shadow-black/20 border-b border-[#10243A]'
          : 'bg-[#071626]/80 backdrop-blur-sm border-b border-white/10'
      }`}
    >
      {/* Top Government Banner */}
      <div className="bg-[#10243A] text-slate-300 text-xs py-1 px-4 border-b border-white/5">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-[#16A36A] animate-pulse"></span>
            <span className="font-medium tracking-wide">
              GOVERNMENT OF INDIA • SMART CITIES CIVIC GRIEVANCE SYSTEM
            </span>
          </div>
          <div className="hidden md:flex items-center gap-4 text-[11px] text-slate-400">
            <span>Toll-Free Helpline: 1916 / 1912</span>
            <span>•</span>
            <span className="text-[#F28C28] font-medium">Digital India Initiative</span>
          </div>
        </div>
      </div>

      {/* Main Navbar */}
      <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6">
        <div className="flex items-center justify-between gap-2 h-16 sm:h-20">
          {/* Logo & Emblem */}
          <button
            onClick={() => setActiveView('landing')}
            className="flex items-center gap-2 text-left focus:outline-none group min-w-0 shrink-0 cursor-pointer"
            aria-label="Public Grievance and Civic Issue Reporting System Home"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F28C28] via-[#10243A] to-[#16A36A] p-[2px] shadow-md group-hover:scale-105 transition-transform shrink-0">
              <div className="w-full h-full bg-[#071626] rounded-[10px] flex items-center justify-center">
                <Building2 className="w-4 h-4 text-[#F28C28]" />
              </div>
            </div>
            <div className="min-w-0">
              <span className="font-['Manrope'] font-extrabold text-sm sm:text-[15px] tracking-tight text-white leading-tight whitespace-nowrap block">
                Public <span className="text-[#F28C28]">Grievance</span>
              </span>
              <p className="text-[10px] font-medium text-slate-300 leading-tight tracking-tight truncate max-w-[145px] 2xl:max-w-none">
                and Civic Issue Reporting System
              </p>
            </div>
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-0.5 min-w-0">
            {navLinks.map((link) => {
              const isActive = activeView === link.id;
              const Icon = link.icon;
              return (
                <button
                  key={link.id}
                  onClick={() => setActiveView(link.id as any)}
                  className={`px-2 2xl:px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-white/10 text-white font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {Icon && <Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Language Selector, Report Issue CTA, Auth */}
          <div className="hidden sm:flex items-center gap-1.5 shrink-0">
            {/* Language Selector Dropdown */}
            <div className="relative">
              <button
                onClick={() => setLangDropdownOpen(!langDropdownOpen)}
                className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
                aria-label="Select Language"
              >
                <Globe className="w-3.5 h-3.5 text-[#F28C28]" />
                <span>
                  {language === 'en' ? 'English' : language === 'kn' ? 'ಕನ್ನಡ' : 'हिन्दी'}
                </span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {langDropdownOpen && (
                <div className="absolute right-0 mt-2 w-32 bg-[#10243A] border border-white/15 rounded-lg shadow-xl py-1 z-50">
                  <button
                    onClick={() => handleLanguageChange('en')}
                    className={`w-full text-left px-3 py-1.5 text-xs ${
                      language === 'en'
                        ? 'bg-[#F28C28]/20 text-[#F28C28] font-bold'
                        : 'text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    English
                  </button>
                  <button
                    onClick={() => handleLanguageChange('kn')}
                    className={`w-full text-left px-3 py-1.5 text-xs ${
                      language === 'kn'
                        ? 'bg-[#F28C28]/20 text-[#F28C28] font-bold'
                        : 'text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    ಕನ್ನಡ (Kannada)
                  </button>
                  <button
                    onClick={() => handleLanguageChange('hi')}
                    className={`w-full text-left px-3 py-1.5 text-xs ${
                      language === 'hi'
                        ? 'bg-[#F28C28]/20 text-[#F28C28] font-bold'
                        : 'text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    हिन्दी (Hindi)
                  </button>
                </div>
              )}
            </div>

            {/* Primary Action: Report Issue Button */}
            <button
              onClick={() => setActiveView('report-issue')}
              className="bg-gradient-to-r from-[#F28C28] to-[#E07912] hover:brightness-110 text-white font-semibold text-xs px-2.5 py-1.5 rounded-lg shadow-md shadow-[#F28C28]/20 flex items-center gap-1 transition-all transform active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>{t('reportAnIssue')}</span>
            </button>

            {/* User Profile or Login */}
            {authLoading ? (
              <div className="px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-300 whitespace-nowrap">
                Checking session...
              </div>
            ) : currentUser ? (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() =>
                    setActiveView(currentUser.role === 'admin' ? 'admin-dashboard' : 'citizen-portal')
                  }
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white whitespace-nowrap"
                  title="Open Dashboard"
                >
                  <User className="w-3.5 h-3.5 text-[#16A36A] shrink-0" />
                  <span className="max-w-[80px] truncate">
                    {(currentUser.name || 'Citizen').split(' ')[0]}
                  </span>
                  <span className="text-[10px] bg-white/10 px-1 rounded text-slate-300 capitalize">
                    {currentUser.role}
                  </span>
                </button>
                <button
                  onClick={() => {
                    void signOutUser();
                  }}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition-colors shrink-0"
                  title="Sign Out"
                  aria-label="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => {
                    setAuthRole('citizen');
                    setAuthModalOpen(true);
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-200 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 whitespace-nowrap cursor-pointer"
                >
                  {t('loginRegister')}
                </button>
                <button
                  onClick={() => {
                    setAuthRole('admin');
                    setAuthModalOpen(true);
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#F28C28] hover:text-white bg-[#F28C28]/10 hover:bg-[#F28C28]/20 border border-[#F28C28]/30 flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('adminSignIn')}</span>
                </button>
              </div>
            )}
          </div>

          {/* Mobile Hamburger Button */}
          <div className="flex items-center gap-2 lg:hidden">
            <button
              onClick={() => setActiveView('report-issue')}
              className="bg-[#F28C28] text-white text-xs px-2.5 py-1.5 rounded-md font-medium flex items-center gap-1"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Report</span>
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 focus:outline-none"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#071626] border-b border-white/15 px-4 pt-3 pb-6 space-y-3 animate-in slide-in-from-top-2">
          <div className="grid grid-cols-2 gap-2 pb-2 border-b border-white/10">
            {navLinks.map((link) => (
              <button
                key={link.id}
                onClick={() => {
                  setActiveView(link.id as any);
                  setMobileMenuOpen(false);
                }}
                className={`px-3 py-2 rounded-md text-xs font-medium text-left ${
                  activeView === link.id
                    ? 'bg-[#F28C28] text-white'
                    : 'bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                {link.label}
              </button>
            ))}
          </div>

          {/* Mobile Language Switcher */}
          <div className="flex items-center justify-between text-xs text-slate-300 py-1">
            <span>Language / ಭಾಷೆ:</span>
            <div className="flex gap-1.5">
              {(['en', 'kn', 'hi'] as SupportedLanguage[]).map((lang) => (
                <button
                  key={lang}
                  onClick={() => handleLanguageChange(lang)}
                  className={`px-2 py-1 rounded text-xs ${
                    language === lang
                      ? 'bg-[#F28C28] text-white font-bold'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {lang === 'en' ? 'EN' : lang === 'kn' ? 'ಕನ್ನಡ' : 'हिन्दी'}
                </button>
              ))}
            </div>
          </div>

          {/* User Role Actions */}
          <div className="pt-2 flex items-center justify-between border-t border-white/10">
            {currentUser ? (
              <div className="flex items-center justify-between w-full">
                <button
                  onClick={() => {
                    setActiveView(currentUser.role === 'admin' ? 'admin-dashboard' : 'citizen-portal');
                    setMobileMenuOpen(false);
                  }}
                  className="text-xs text-slate-300 hover:text-white text-left"
                >
                  Signed in as <strong className="text-white">{currentUser.name || 'Citizen'}</strong> ({currentUser.role})
                </button>
                <button
                  onClick={() => {
                    void signOutUser();
                    setMobileMenuOpen(false);
                  }}
                  className="text-xs text-red-400 hover:underline font-semibold"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 w-full">
                <button
                  onClick={() => {
                    setAuthRole('citizen');
                    setAuthModalOpen(true);
                    setMobileMenuOpen(false);
                  }}
                  className="py-2.5 px-2 text-center text-xs font-semibold bg-[#F28C28] hover:bg-[#d9771a] rounded-lg text-white cursor-pointer"
                >
                  {t('loginRegister')}
                </button>
                <button
                  onClick={() => {
                    setAuthRole('admin');
                    setAuthModalOpen(true);
                    setMobileMenuOpen(false);
                  }}
                  className="py-2.5 px-2 text-center text-xs font-semibold bg-white/10 hover:bg-white/15 border border-[#F28C28]/40 rounded-lg text-[#F28C28] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('adminSignIn')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
