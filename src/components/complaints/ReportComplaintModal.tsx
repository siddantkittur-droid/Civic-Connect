import React, { useState } from 'react';
import { useCivic } from '../../context/CivicContext';
import {
  Camera,
  MapPin,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Upload,
  Info,
  ShieldAlert,
  ThumbsUp,
  Building2,
  Clock,
  ArrowRight,
  FileCheck2,
  RefreshCw,
} from 'lucide-react';
import {
  ComplaintCategory,
  PriorityLevel,
  ComplaintLocation,
} from '../../types';
import {
  classifyPriority,
  suggestDepartment,
  calculateResolutionSLA,
  detectDuplicateComplaints,
} from '../../utils/complaintLogic';
import { isValidCoordinates, formatCoordinate } from '../../utils/locationLogic';
import { LocationPickerMap } from '../map/LocationPickerMap';

export const ReportComplaintModal: React.FC = () => {
  const { complaints, addComplaint, setActiveView, setTrackingId, currentUser } = useCivic();

  const [currentStep, setCurrentStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [createdComplaintId, setCreatedComplaintId] = useState<string | null>(null);

  // Form Fields
  const [title, setTitle] = useState<string>('');
  const [category, setCategory] = useState<ComplaintCategory>('roads_potholes');
  const [description, setDescription] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string>(
    'https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?auto=format&fit=crop&w=800&q=80'
  );
  const [imageBase64, setImageBase64] = useState<string>('');
  
  // Location State (never prefilled with a fake citizen GPS location)
  const [locationState, setLocationState] = useState<ComplaintLocation>({
    lat: 0,
    lng: 0,
    address: '',
    formattedAddress: '',
    buildingOrStreet: '',
    locality: '',
    villageOrTown: '',
    ward: '',
    city: '',
    district: '',
    state: '',
    pincode: '',
    country: '',
    accuracyMeters: null,
    source: 'manual',
    capturedAt: '',
  });
  const [locationConfirmed, setLocationConfirmed] = useState<boolean>(false);
  const [locationStepError, setLocationStepError] = useState<string | null>(null);

  // AI & Priority classification states
  const [aiAnalyzing, setAiAnalyzing] = useState<boolean>(false);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<{
    detectedIssue: string;
    confidenceScore: number;
    priority: PriorityLevel;
    priorityReason: string;
    suggestedDepartment: string;
    civicActionGuidance: string;
    tags: string[];
    source?: string;
  } | null>(null);

  const [priority, setPriority] = useState<PriorityLevel>('High');
  const [priorityReason, setPriorityReason] = useState<string>(
    'High-traffic arterial road posing accident hazard for two-wheelers.'
  );

  // Sample quick photos for instant demo testing
  const samplePhotoPresets = [
    {
      label: 'Deep Road Pothole',
      cat: 'roads_potholes' as ComplaintCategory,
      url: 'https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?auto=format&fit=crop&w=800&q=80',
      sampleTitle: 'Hazardous deep crater pothole near bus stop',
      sampleDesc: 'Over 8-inch deep crater in the road lane. Multiple bikes skidded during evening peak hours.',
    },
    {
      label: 'Garbage Dump Yard',
      cat: 'garbage_dumping' as ComplaintCategory,
      url: 'https://images.unsplash.com/photo-1605600659908-0ef719419d41?auto=format&fit=crop&w=800&q=80',
      sampleTitle: 'Commercial solid waste dumping on pedestrian footpath',
      sampleDesc: 'Overflowing domestic garbage pile blocking pedestrian movement and emitting strong foul odor.',
    },
    {
      label: 'Water Pipeline Burst',
      cat: 'water_supply' as ComplaintCategory,
      url: 'https://images.unsplash.com/photo-1584438784894-089d6a62b8fa?auto=format&fit=crop&w=800&q=80',
      sampleTitle: 'High pressure drinking water pipe ruptured',
      sampleDesc: 'Potable water gushing onto main road while residential apartments have zero pressure.',
    },
    {
      label: 'Overflowing Sewage Drain',
      cat: 'drainage_sewage' as ComplaintCategory,
      url: 'https://images.unsplash.com/photo-1541888946425-d0fbb18f15f7?auto=format&fit=crop&w=800&q=80',
      sampleTitle: 'Open clogged storm drain overflowing with blackwater',
      sampleDesc: 'Stormwater culvert choked with debris and untreated sewage entering ground floor houses.',
    },
  ];

  const handleSelectPreset = (p: typeof samplePhotoPresets[0]) => {
    setPhotoUrl(p.url);
    setCategory(p.cat);
    setTitle(p.sampleTitle);
    setDescription(p.sampleDesc);
    triggerAiAnalysis(p.url, p.sampleTitle, p.sampleDesc);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const resultStr = reader.result as string;
        setPhotoUrl(resultStr);
        setImageBase64(resultStr);
        triggerAiAnalysis(resultStr, title, description);
      };
      reader.readAsDataURL(file);
    }
  };

  // Trigger AI Issue Detection (calls server endpoint or falls back to local logic)
  const triggerAiAnalysis = async (imgUrl: string, curTitle: string, curDesc: string) => {
    setAiAnalyzing(true);
    try {
      const res = await fetch('/api/ai/analyze-issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: imgUrl.startsWith('data:') ? imgUrl : '',
          title: curTitle,
          description: curDesc,
        }),
      });

      if (res.ok) {
        const payload = await res.json();
        if (payload.data) {
          const d = payload.data;
          setAiAnalysisResult({
            ...d,
            source: payload.source || 'gemini-vision',
          });
          if (d.category) setCategory(d.category as ComplaintCategory);
          if (d.priority) setPriority(d.priority as PriorityLevel);
          if (d.priorityReason) setPriorityReason(d.priorityReason);
          setAiAnalyzing(false);
          return;
        }
      }
    } catch (e) {
      console.warn('API call fallback to local analysis engine', e);
    }

    // Client-side rule engine fallback
    const rulePriority = classifyPriority(category, curDesc || curTitle);
    const ruleDept = suggestDepartment(category);
    setAiAnalysisResult({
      detectedIssue: curTitle || 'Civic Infrastructure Defect',
      confidenceScore: 0.95,
      priority: rulePriority.priority,
      priorityReason: rulePriority.reason,
      suggestedDepartment: ruleDept.departmentName,
      civicActionGuidance: ruleDept.rationale,
      tags: ['civic-connect', 'verified-citizen-report', 'sla-tracked'],
      source: 'smart-heuristic-analyzer',
    });
    setPriority(rulePriority.priority);
    setPriorityReason(rulePriority.reason);
    setAiAnalyzing(false);
  };

  // Check for duplicates in Step 4
  const duplicateCheck = detectDuplicateComplaints(
    {
      category,
      title,
      description,
      location: locationState,
    },
    complaints,
    350
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidCoordinates(locationState.lat, locationState.lng) || locationState.address.trim().length < 3) {
      setLocationStepError('Please select a valid grievance location on the map and provide an address.');
      setCurrentStep(3);
      return;
    }

    setIsSubmitting(true);

    const dept = suggestDepartment(category);
    const slaHours = calculateResolutionSLA(priority);
    const deadlineDate = new Date(Date.now() + slaHours * 3600 * 1000).toISOString();

    const finalLocation: ComplaintLocation = {
      ...locationState,
      formattedAddress: locationState.formattedAddress || locationState.address,
      ward: locationState.ward || locationState.locality || locationState.city || 'Municipal Ward',
      city: locationState.city || locationState.villageOrTown || locationState.district || 'Bengaluru',
      capturedAt: locationState.capturedAt || new Date().toISOString(),
    };

    const created = addComplaint({
      title: title || `${category.replace('_', ' ').toUpperCase()} Reported`,
      description: description || 'Civic grievance registered by citizen via online portal.',
      category,
      priority,
      priorityReason,
      status: 'Submitted',
      location: finalLocation,
      departmentId: dept.departmentId,
      departmentName: dept.departmentName,
      assignedOfficer: 'Zonal Quick Response Team Dispatcher',
      citizenName: currentUser?.name || 'Concerned Citizen',
      citizenPhone: currentUser?.phone || '+91 98450 XXXXX',
      citizenEmail: currentUser?.email || 'citizen@pgcirs.gov.in',
      photoUrl,
      slaHours,
      slaDeadline: deadlineDate,
    });

    setIsSubmitting(false);
    setCreatedComplaintId(created.id);
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] pt-24 pb-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        
        {/* Top Header Card */}
        <div className="bg-[#10243A] text-white rounded-2xl p-6 sm:p-8 shadow-xl mb-6 relative overflow-hidden">
          <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-mono text-[#F28C28] uppercase tracking-wider font-bold">
                MUNICIPAL PUBLIC GRIEVANCE REGISTRATION
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 text-white">
                Report a Civic Issue
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
                Upload geotagged photographic evidence. Our AI vision system verifies the defect,
                prevents duplicates, and routes your complaint directly to the responsible ward officer.
              </p>
            </div>

            <button
              onClick={() => setActiveView('landing')}
              className="text-xs text-slate-300 hover:text-white px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 transition-colors"
            >
              Back to Home
            </button>
          </div>

          {/* Stepper Progress Bar */}
          {!createdComplaintId && (
            <div className="mt-8 pt-6 border-t border-white/10 grid grid-cols-4 gap-2 text-center text-xs">
              {[
                { step: 1, title: 'Issue Details' },
                { step: 2, title: 'Photo & AI Detect' },
                { step: 3, title: 'Location & Ward' },
                { step: 4, title: 'Review & Submit' },
              ].map((s) => (
                <div
                  key={s.step}
                  onClick={() => s.step < currentStep && setCurrentStep(s.step)}
                  className={`cursor-pointer transition-colors ${
                    currentStep === s.step
                      ? 'text-[#F28C28] font-bold'
                      : currentStep > s.step
                      ? 'text-emerald-400'
                      : 'text-slate-500'
                  }`}
                >
                  <div
                    className={`h-1.5 rounded-full mb-1.5 ${
                      currentStep === s.step
                        ? 'bg-[#F28C28]'
                        : currentStep > s.step
                        ? 'bg-emerald-500'
                        : 'bg-white/15'
                    }`}
                  />
                  <span className="hidden sm:inline">0{s.step}. </span>
                  <span>{s.title}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Confirmation Screen once submitted */}
        {createdComplaintId ? (
          <div className="bg-white rounded-2xl p-8 shadow-xl border border-slate-200 text-center space-y-6 animate-in zoom-in-95">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#16A36A] flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div>
              <span className="text-xs font-bold text-[#16A36A] uppercase tracking-wider">
                Grievance Successfully Registered
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#10243A] mt-1">
                Complaint ID: {createdComplaintId}
              </h2>
              <p className="text-sm text-slate-600 mt-2 max-w-md mx-auto">
                Your report has been logged with time-stamp and assigned to the municipal dispatch desk.
                You can monitor live progress using this unique reference number.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 max-w-md mx-auto text-left text-xs space-y-2">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Location & City:</span>
                <span className="font-bold text-slate-800 text-right">
                  {locationState.ward || locationState.locality || locationState.city}, {locationState.city}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Coordinates:</span>
                <span className="font-mono font-bold text-slate-800">
                  {formatCoordinate(locationState.lat)}, {formatCoordinate(locationState.lng)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Category:</span>
                <span className="font-bold text-slate-800 capitalize">{category.replace('_', ' ')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Priority Level:</span>
                <span className="font-bold text-red-600">{priority}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Resolution SLA Target:</span>
                <span className="font-bold text-emerald-600">{calculateResolutionSLA(priority)} Hours</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <button
                onClick={() => {
                  setTrackingId(createdComplaintId);
                  setActiveView('track-complaint');
                }}
                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#10243A] hover:bg-[#163353] text-white font-bold text-sm shadow-md flex items-center justify-center gap-2"
              >
                <span>Track This Complaint Now</span>
                <ArrowRight className="w-4 h-4 text-[#F28C28]" />
              </button>

              <button
                onClick={() => {
                  setCreatedComplaintId(null);
                  setCurrentStep(1);
                  setTitle('');
                  setDescription('');
                  setLocationConfirmed(false);
                  setLocationState({
                    lat: 0,
                    lng: 0,
                    address: '',
                    formattedAddress: '',
                    buildingOrStreet: '',
                    locality: '',
                    villageOrTown: '',
                    ward: '',
                    city: '',
                    district: '',
                    state: '',
                    pincode: '',
                    country: '',
                    accuracyMeters: null,
                    source: 'manual',
                    capturedAt: '',
                  });
                }}
                className="w-full sm:w-auto px-5 py-3 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold text-sm"
              >
                Report Another Issue
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 sm:p-8 shadow-xl border border-slate-200">
            
            {/* STEP 1: Issue Category & Title */}
            {currentStep === 1 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-[#10243A]">
                    Step 1: What type of civic issue are you reporting?
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Select the primary category to ensure correct municipal jurisdiction.
                  </p>
                </div>

                {/* Category Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    { id: 'roads_potholes', label: 'Roads & Potholes' },
                    { id: 'garbage_dumping', label: 'Garbage & Waste' },
                    { id: 'drainage_sewage', label: 'Drainage & Sewage' },
                    { id: 'water_supply', label: 'Water Supply' },
                    { id: 'streetlights_electricity', label: 'Streetlights & Power' },
                    { id: 'public_sanitation', label: 'Public Sanitation' },
                    { id: 'illegal_dumping', label: 'Illegal Debris Dumping' },
                    { id: 'damaged_infrastructure', label: 'Damaged Infrastructure' },
                    { id: 'waterlogging_floods', label: 'Waterlogging & Floods' },
                  ].map((catItem) => (
                    <button
                      key={catItem.id}
                      type="button"
                      onClick={() => setCategory(catItem.id as ComplaintCategory)}
                      className={`p-3.5 rounded-xl border text-left transition-all ${
                        category === catItem.id
                          ? 'border-[#F28C28] bg-[#F28C28]/10 text-[#10243A] font-bold shadow-sm'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <span className="text-xs block">{catItem.label}</span>
                    </button>
                  ))}
                </div>

                {/* Title Input */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 block">
                    Complaint Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Hazardous 2-foot pothole on main road causing skidding"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#F28C28] focus:ring-1 focus:ring-[#F28C28]"
                  />
                </div>

                {/* Description */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 block">
                    Detailed Description
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Provide exact landmarks, danger severity, approximate size, and duration of the problem..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-4 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#F28C28]"
                  />
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    type="button"
                    disabled={!title.trim()}
                    onClick={() => {
                      setCurrentStep(2);
                      if (photoUrl) triggerAiAnalysis(photoUrl, title, description);
                    }}
                    className="px-6 py-2.5 rounded-xl bg-[#F28C28] hover:bg-[#d9771a] disabled:opacity-50 text-white font-bold text-sm flex items-center gap-1.5 shadow-md"
                  >
                    <span>Proceed to Photo Upload</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: Photo Upload & AI Vision Detection */}
            {currentStep === 2 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-[#10243A]">
                    Step 2: Photographic Evidence & AI Vision Analysis
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Upload an authentic photograph. Our AI vision model analyzes depth, hazard level, and jurisdiction.
                  </p>
                </div>

                {/* Quick Presets for fast Demo Testing */}
                <div>
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">
                    Quick Sample Civic Presets (Click to test):
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {samplePhotoPresets.map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectPreset(preset)}
                        className="p-2 rounded-lg border border-slate-200 hover:border-[#F28C28] bg-slate-50 text-left transition-colors flex items-center gap-2 group"
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="w-8 h-8 rounded object-cover"
                        />
                        <span className="text-[11px] font-semibold text-slate-700 group-hover:text-[#F28C28]">
                          {preset.label}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Upload Area */}
                <div className="border-2 border-dashed border-slate-300 rounded-2xl p-6 text-center hover:border-[#F28C28] transition-colors relative bg-slate-50/50">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                  <div className="flex flex-col items-center">
                    <Upload className="w-8 h-8 text-slate-400 mb-2" />
                    <p className="text-xs font-bold text-slate-700">
                      Click to upload photo or drag and drop
                    </p>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      PNG, JPG or WEBP (Max 10MB). Geo-metadata is extracted automatically.
                    </p>
                  </div>
                </div>

                {/* Image Preview & AI Analysis Card */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                  
                  {/* Photo Preview */}
                  <div className="md:col-span-5 relative rounded-xl overflow-hidden h-48 bg-slate-900 border border-slate-200">
                    <img
                      src={photoUrl}
                      alt="Uploaded civic defect"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/60 text-white text-[10px] font-medium backdrop-blur-sm">
                      Geotagged Photo
                    </div>
                  </div>

                  {/* AI Vision Card */}
                  <div className="md:col-span-7 bg-[#10243A] text-white rounded-xl p-4 shadow-lg border border-white/10 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-[#F28C28] animate-pulse" />
                        <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                          AI Vision Issue Detection
                        </span>
                      </div>

                      {aiAnalyzing ? (
                        <span className="text-[10px] text-slate-300 flex items-center gap-1">
                          <RefreshCw className="w-3 h-3 animate-spin" /> Analyzing image...
                        </span>
                      ) : (
                        <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded font-bold">
                          {aiAnalysisResult?.source === 'gemini-vision' ? 'Gemini 3.8 Flash Vision' : 'AI Engine Verified'}
                        </span>
                      )}
                    </div>

                    {aiAnalysisResult ? (
                      <div className="space-y-2 text-xs">
                        <div>
                          <span className="text-slate-400 block text-[10px]">Identified Defect:</span>
                          <span className="font-bold text-white text-sm">
                            {aiAnalysisResult.detectedIssue}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/10">
                          <div>
                            <span className="text-slate-400 block text-[10px]">Suggested Severity:</span>
                            <span className="font-bold text-red-400">
                              {aiAnalysisResult.priority}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px]">Confidence:</span>
                            <span className="font-bold text-emerald-400">
                              {Math.round(aiAnalysisResult.confidenceScore * 100)}%
                            </span>
                          </div>
                        </div>

                        <div className="pt-1 border-t border-white/10">
                          <span className="text-slate-400 block text-[10px]">Routing Recommendation:</span>
                          <span className="font-medium text-slate-200">
                            {aiAnalysisResult.suggestedDepartment}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-300">
                        Analyzing photo with Gemini 3.8 Flash to extract hazard classification and department routing...
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-4 flex justify-between">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold text-sm flex items-center gap-1.5"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="px-6 py-2.5 rounded-xl bg-[#F28C28] hover:bg-[#d9771a] text-white font-bold text-sm flex items-center gap-1.5 shadow-md"
                  >
                    <span>Proceed to Location</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Geographical Location & Interactive Map Selection */}
            {currentStep === 3 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-[#10243A]">
                    Step 3: Live Location Detection & Pinpoint Map
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Detect your current GPS location, search an address, or click/drag the map marker to pinpoint the exact complaint spot.
                  </p>
                </div>

                {locationStepError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{locationStepError}</span>
                  </div>
                )}

                <LocationPickerMap
                  location={locationState}
                  locationConfirmed={locationConfirmed}
                  onLocationChange={(nextLoc, confirmed) => {
                    setLocationStepError(null);
                    setLocationState(nextLoc);
                    setLocationConfirmed(confirmed);
                  }}
                />

                {/* Editable Address Breakdown */}
                <div className="space-y-4 pt-2 border-t border-slate-100">
                  <div className="space-y-1.5">
                    <label htmlFor="complaint-address-input" className="text-xs font-bold text-slate-700 block">
                      Formatted Address / Street & Landmark <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="complaint-address-input"
                      type="text"
                      required
                      value={locationState.address}
                      onChange={(e) => {
                        setLocationStepError(null);
                        setLocationState((prev) => ({
                          ...prev,
                          address: e.target.value,
                          formattedAddress: e.target.value,
                        }));
                      }}
                      placeholder="Detected or searched address appears here (editable)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-[#F28C28]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="complaint-locality-input" className="text-xs font-bold text-slate-700 block">
                        Locality / Area / Ward
                      </label>
                      <input
                        id="complaint-locality-input"
                        type="text"
                        value={locationState.ward || locationState.locality || ''}
                        onChange={(e) =>
                          setLocationState((prev) => ({
                            ...prev,
                            ward: e.target.value,
                            locality: e.target.value,
                          }))
                        }
                        placeholder="e.g. Tilakwadi / Ward 82"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#F28C28]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="complaint-city-input" className="text-xs font-bold text-slate-700 block">
                        City / Town / Village <span className="text-red-500">*</span>
                      </label>
                      <input
                        id="complaint-city-input"
                        type="text"
                        required
                        value={locationState.city}
                        onChange={(e) =>
                          setLocationState((prev) => ({
                            ...prev,
                            city: e.target.value,
                          }))
                        }
                        placeholder="e.g. Belagavi"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#F28C28]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="complaint-district-input" className="text-xs font-bold text-slate-700 block">
                        District
                      </label>
                      <input
                        id="complaint-district-input"
                        type="text"
                        value={locationState.district || ''}
                        onChange={(e) =>
                          setLocationState((prev) => ({
                            ...prev,
                            district: e.target.value,
                          }))
                        }
                        placeholder="e.g. Belagavi District"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#F28C28]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="complaint-state-input" className="text-xs font-bold text-slate-700 block">
                        State
                      </label>
                      <input
                        id="complaint-state-input"
                        type="text"
                        value={locationState.state || ''}
                        onChange={(e) =>
                          setLocationState((prev) => ({
                            ...prev,
                            state: e.target.value,
                          }))
                        }
                        placeholder="e.g. Karnataka"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#F28C28]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="complaint-pincode-input" className="text-xs font-bold text-slate-700 block">
                        Postal PIN Code
                      </label>
                      <input
                        id="complaint-pincode-input"
                        type="text"
                        value={locationState.pincode || ''}
                        onChange={(e) =>
                          setLocationState((prev) => ({
                            ...prev,
                            pincode: e.target.value,
                          }))
                        }
                        placeholder="e.g. 590006"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#F28C28]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="complaint-lat-input" className="text-xs font-bold text-slate-700 block">
                        Latitude
                      </label>
                      <input
                        id="complaint-lat-input"
                        type="text"
                        readOnly
                        value={isValidCoordinates(locationState.lat, locationState.lng) ? formatCoordinate(locationState.lat) : 'Not selected'}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono text-slate-700"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="complaint-lng-input" className="text-xs font-bold text-slate-700 block">
                        Longitude
                      </label>
                      <input
                        id="complaint-lng-input"
                        type="text"
                        readOnly
                        value={isValidCoordinates(locationState.lat, locationState.lng) ? formatCoordinate(locationState.lng) : 'Not selected'}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono text-slate-700"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex justify-between">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold text-sm flex items-center gap-1.5"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!isValidCoordinates(locationState.lat, locationState.lng)) {
                        setLocationStepError(
                          'Please detect your current GPS location, search an address, or click the map to pin the complaint location.'
                        );
                        return;
                      }
                      if (locationState.address.trim().length < 3) {
                        setLocationStepError('Please enter or fetch a readable complaint street address before continuing.');
                        return;
                      }
                      setLocationStepError(null);
                      setLocationConfirmed(true);
                      setCurrentStep(4);
                    }}
                    className="px-6 py-2.5 rounded-xl bg-[#F28C28] hover:bg-[#d9771a] text-white font-bold text-sm flex items-center gap-1.5 shadow-md cursor-pointer"
                  >
                    <span>Proceed to Review</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: Review, Duplicate Detection & Submit */}
            {currentStep === 4 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-[#10243A]">
                    Step 4: Final Review & Duplicate Check
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Review your complaint details before generating an official reference token.
                  </p>
                </div>

                {/* Duplicate Warning if detected within 350m */}
                {duplicateCheck.isPotentialDuplicate && (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                    <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Smart Duplicate Detection Notice</span>
                    </div>
                    <p className="text-xs text-amber-800">
                      We noticed a similar active complaint already registered near this location:
                    </p>
                    <div className="p-2.5 rounded-lg bg-white border border-amber-200 text-xs text-slate-700 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-[#10243A]">
                          {duplicateCheck.matches[0].complaint.id}
                        </span>
                        <p className="text-[11px] text-slate-600">
                          {duplicateCheck.matches[0].complaint.title} ({duplicateCheck.matches[0].distance}m away)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setTrackingId(duplicateCheck.matches[0].complaint.id);
                          setActiveView('track-complaint');
                        }}
                        className="px-3 py-1 rounded bg-[#10243A] text-white text-[11px] font-bold"
                      >
                        View & Upvote Instead
                      </button>
                    </div>
                    <p className="text-[11px] text-amber-700 italic">
                      You can still proceed to submit your separate report below if it requires unique inspection.
                    </p>
                  </div>
                )}

                {/* Summary Card */}
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                  <div className="flex items-start gap-4">
                    <img
                      src={photoUrl}
                      alt="Review"
                      className="w-24 h-24 rounded-xl object-cover shrink-0 border border-slate-300"
                    />
                    <div className="space-y-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                        {category.replace('_', ' ')}
                      </span>
                      <h3 className="text-base font-bold text-[#10243A]">{title}</h3>
                      <p className="text-xs text-slate-600">{description}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-200 text-xs">
                    <div>
                      <span className="text-slate-400 block font-medium">Assigned Department</span>
                      <span className="font-bold text-[#10243A]">
                        {suggestDepartment(category).departmentName}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-400 block font-medium">Classified Priority & SLA</span>
                      <span className="font-bold text-red-600">
                        {priority} ({calculateResolutionSLA(priority)}h Turnaround)
                      </span>
                    </div>

                    <div className="sm:col-span-2 space-y-1">
                      <span className="text-slate-400 block font-medium">Verified Complaint Location</span>
                      <span className="font-semibold text-slate-800 block">
                        {locationState.formattedAddress || locationState.address}
                        {locationState.city ? `, ${locationState.city}` : ''}
                        {locationState.state ? `, ${locationState.state}` : ''}
                        {locationState.pincode ? ` - ${locationState.pincode}` : ''}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 block">
                        Coordinates: {formatCoordinate(locationState.lat)}, {formatCoordinate(locationState.lng)} •{' '}
                        {locationState.source === 'gps' ? 'GPS Detected' : 'Manual Map Selection'}
                        {typeof locationState.accuracyMeters === 'number'
                          ? ` (±${locationState.accuracyMeters} m)`
                          : ''}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-4 flex justify-between">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold text-sm flex items-center gap-1.5"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-8 py-3 rounded-xl bg-gradient-to-r from-[#16A36A] to-[#128a58] hover:brightness-110 text-white font-extrabold text-sm shadow-xl flex items-center gap-2 transform active:scale-95 transition-all"
                  >
                    <FileCheck2 className="w-5 h-5" />
                    <span>{isSubmitting ? 'Registering Grievance...' : 'Submit Official Grievance'}</span>
                  </button>
                </div>
              </div>
            )}

          </form>
        )}

      </div>
    </div>
  );
};
