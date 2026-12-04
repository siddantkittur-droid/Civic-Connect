import React, { useEffect, useRef, useState } from 'react';
import { useCivic } from '../../context/CivicContext';
import L from 'leaflet';
import {
  MapPin,
  Filter,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Layers,
  ArrowRight,
  ThumbsUp,
  X,
  ExternalLink,
  Info,
} from 'lucide-react';
import { Complaint, ComplaintCategory, ComplaintStatus, PriorityLevel } from '../../types';

export const CivicInteractiveMap: React.FC = () => {
  const { complaints, setActiveView, setTrackingId, upvoteComplaint } = useCivic();
  
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedPriority, setSelectedPriority] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeComplaint, setActiveComplaint] = useState<Complaint | null>(null);
  const [selectedCity, setSelectedCity] = useState<string>('bengaluru');

  // City Center presets for easy navigation
  const cityPresets: Record<string, { lat: number; lng: number; zoom: number; label: string }> = {
    bengaluru: { lat: 12.9716, lng: 77.62, zoom: 12, label: 'Bengaluru (Karnataka)' },
    delhi: { lat: 28.64, lng: 77.23, zoom: 12, label: 'New Delhi (NCT)' },
    mumbai: { lat: 19.076, lng: 72.877, zoom: 12, label: 'Mumbai (Maharashtra)' },
    pune: { lat: 18.5204, lng: 73.8567, zoom: 13, label: 'Pune (Maharashtra)' },
  };

  // Helper to get marker color
  const getMarkerColor = (complaint: Complaint): string => {
    if (complaint.status === 'Resolved') return '#16A36A'; // Green
    if (complaint.priority === 'Critical' || complaint.priority === 'High') return '#EF4444'; // Red
    return '#F28C28'; // Orange / Amber
  };

  // Filter complaints based on user controls
  const filteredComplaints = complaints.filter((c) => {
    if (selectedCategory !== 'all' && c.category !== selectedCategory) return false;
    if (selectedStatus !== 'all' && c.status !== selectedStatus) return false;
    if (selectedPriority !== 'all' && c.priority !== selectedPriority) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = c.title.toLowerCase().includes(q);
      const matchWard = c.location.ward.toLowerCase().includes(q);
      const matchAddr = c.location.address.toLowerCase().includes(q);
      const matchId = c.id.toLowerCase().includes(q);
      if (!matchTitle && !matchWard && !matchAddr && !matchId) return false;
    }
    return true;
  });

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!leafletMapRef.current) {
      const initialPreset = cityPresets.bengaluru;
      const map = L.map(mapContainerRef.current, {
        center: [initialPreset.lat, initialPreset.lng],
        zoom: initialPreset.zoom,
        zoomControl: false,
      });

      L.control.zoom({ position: 'bottomright' }).addTo(map);

      // OpenStreetMap Standard Tiles
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      const markersGroup = L.layerGroup().addTo(map);
      markersLayerRef.current = markersGroup;
      leafletMapRef.current = map;

      // Force Leaflet to calculate accurate dimensions
      setTimeout(() => {
        map.invalidateSize();
      }, 250);
    }

    return () => {
      // Map cleanup if component tears down
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, []);

  // Update Markers when filters or complaints change
  useEffect(() => {
    const map = leafletMapRef.current;
    const markersGroup = markersLayerRef.current;
    if (!map || !markersGroup) return;

    markersGroup.clearLayers();

    filteredComplaints.forEach((c) => {
      const color = getMarkerColor(c);
      const isCritical = c.priority === 'Critical';

      // Custom HTML Marker Icon
      const customIcon = L.divIcon({
        className: 'custom-civic-marker',
        html: `
          <div style="
            position: relative;
            display: flex;
            align-items: center;
            justify-content: center;
            width: 32px;
            height: 32px;
            border-radius: 50%;
            background-color: ${color};
            border: 2px solid white;
            box-shadow: 0 4px 10px rgba(0,0,0,0.3);
            cursor: pointer;
            transition: transform 0.2s;
          ">
            ${isCritical ? '<div style="position: absolute; inset: -4px; border-radius: 50%; border: 2px solid #ef4444; animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite; opacity: 0.75;"></div>' : ''}
            <svg style="width: 16px; height: 16px; fill: white;" viewBox="0 0 24 24">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
            </svg>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 32],
        popupAnchor: [0, -32],
      });

      const marker = L.marker([c.location.lat, c.location.lng], { icon: customIcon });

      // Click to inspect complaint
      marker.on('click', () => {
        setActiveComplaint(c);
      });

      marker.bindPopup(`
        <div style="font-family: inherit; font-size: 12px; max-width: 220px;">
          <div style="font-weight: 800; color: #10243A; margin-bottom: 2px;">${c.id}</div>
          <div style="font-weight: 600; color: #334155; line-height: 1.3;">${c.title}</div>
          <div style="margin-top: 6px; display: flex; align-items: center; justify-content: space-between;">
            <span style="background: ${color}20; color: ${color}; border: 1px solid ${color}40; padding: 1px 6px; border-radius: 4px; font-weight: 700; font-size: 10px;">${c.status}</span>
            <span style="color: #64748b; font-size: 10px;">${c.location.ward}</span>
          </div>
        </div>
      `);

      markersGroup.addLayer(marker);
    });
  }, [filteredComplaints]);

  // Handle City Switcher
  const handleCityChange = (cityName: string) => {
    setSelectedCity(cityName);
    const preset = cityPresets[cityName];
    if (preset && leafletMapRef.current) {
      leafletMapRef.current.flyTo([preset.lat, preset.lng], preset.zoom, { duration: 1.2 });
    }
  };

  return (
    <div className="w-full bg-[#F6F8FB] min-h-[calc(100vh-5rem)] flex flex-col pt-20">
      
      {/* Top Controls & Filter Bar */}
      <div className="bg-[#10243A] text-white py-3.5 px-4 sm:px-6 shadow-md border-b border-white/10 z-20">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-3">
          
          {/* Title & City Switcher */}
          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-between lg:justify-start">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-[#F28C28] text-white">
                <MapPin className="w-4 h-4" />
              </div>
              <h1 className="text-base sm:text-lg font-bold text-white tracking-tight">
                Interactive Civic Incident Map
              </h1>
            </div>

            {/* City Preset Pills */}
            <div className="flex items-center gap-1.5 bg-black/30 p-1 rounded-lg border border-white/10 text-xs">
              {Object.entries(cityPresets).map(([key, val]) => (
                <button
                  key={key}
                  onClick={() => handleCityChange(key)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    selectedCity === key
                      ? 'bg-[#F28C28] text-white shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {val.label.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Search and Filter Selectors */}
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            {/* Search Box */}
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search ward, locality, ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white/10 border border-white/20 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#F28C28]"
              />
            </div>

            {/* Category Filter */}
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-white/10 border border-white/20 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#F28C28]"
            >
              <option value="all" className="bg-[#10243A]">All Categories</option>
              <option value="roads_potholes" className="bg-[#10243A]">Roads & Potholes</option>
              <option value="garbage_dumping" className="bg-[#10243A]">Garbage & Waste</option>
              <option value="drainage_sewage" className="bg-[#10243A]">Drainage & Sewage</option>
              <option value="water_supply" className="bg-[#10243A]">Water Supply</option>
              <option value="streetlights_electricity" className="bg-[#10243A]">Streetlights & Power</option>
              <option value="public_sanitation" className="bg-[#10243A]">Public Sanitation</option>
            </select>

            {/* Status Filter */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bg-white/10 border border-white/20 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#F28C28]"
            >
              <option value="all" className="bg-[#10243A]">All Statuses</option>
              <option value="Submitted" className="bg-[#10243A]">Submitted</option>
              <option value="In Progress" className="bg-[#10243A]">In Progress</option>
              <option value="Resolved" className="bg-[#10243A]">Resolved</option>
            </select>
          </div>

        </div>
      </div>

      {/* Main Map View & Inspection Slide-Over */}
      <div className="relative flex-1 w-full min-h-[620px] h-[calc(100vh-10rem)]">
        
        {/* Leaflet Map Canvas */}
        <div ref={mapContainerRef} className="w-full h-full min-h-[620px] z-10" />

        {/* Legend Overlay Card */}
        <div className="absolute top-4 left-4 z-20 bg-white/95 backdrop-blur-md rounded-xl p-3 shadow-xl border border-slate-200 text-xs space-y-1.5 max-w-[210px]">
          <div className="font-bold text-[#10243A] flex items-center justify-between pb-1 border-b border-slate-100">
            <span>Incident Legend</span>
            <span className="text-[10px] text-slate-500 font-normal">Live Pins</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-red-500 shadow-sm" />
            <span className="text-slate-700">Red: Critical / High Priority</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#F28C28] shadow-sm" />
            <span className="text-slate-700">Orange: In Progress</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-[#16A36A] shadow-sm" />
            <span className="text-slate-700">Green: Resolved</span>
          </div>
          <div className="pt-1 text-[10px] text-slate-500 border-t border-slate-100 italic">
            * Demo records shown across wards
          </div>
        </div>

        {/* Active Results Summary Badge */}
        <div className="absolute top-4 right-4 z-20 bg-[#10243A]/90 text-white backdrop-blur-md rounded-lg px-3 py-1.5 text-xs font-semibold shadow-lg border border-white/10 hidden sm:block">
          Showing {filteredComplaints.length} grievances in active view
        </div>

        {/* Selected Complaint Detail Drawer */}
        {activeComplaint && (
          <div className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:bottom-4 sm:top-16 z-30 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-300 overflow-hidden flex flex-col animate-in slide-in-from-right duration-200">
            
            {/* Header */}
            <div className="p-4 bg-[#10243A] text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono text-[#F28C28] font-bold block">
                  {activeComplaint.id}
                </span>
                <span className="text-xs font-bold text-slate-200">
                  {activeComplaint.location.ward}
                </span>
              </div>
              <button
                onClick={() => setActiveComplaint(null)}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white"
                aria-label="Close Drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 overflow-y-auto max-h-[60vh] space-y-3.5 text-xs text-slate-700">
              
              {/* Photo */}
              <div className="relative h-36 w-full rounded-xl overflow-hidden bg-slate-900">
                <img
                  src={activeComplaint.photoUrl}
                  alt={activeComplaint.title}
                  className="w-full h-full object-cover"
                />
                <span
                  className="absolute top-2 right-2 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase text-white shadow-md"
                  style={{ backgroundColor: getMarkerColor(activeComplaint) }}
                >
                  {activeComplaint.status}
                </span>
              </div>

              {/* Title & Description */}
              <div>
                <h3 className="text-sm font-bold text-[#10243A] leading-snug">
                  {activeComplaint.title}
                </h3>
                <p className="mt-1 text-slate-600 leading-relaxed text-xs">
                  {activeComplaint.description}
                </p>
              </div>

              {/* Address */}
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1 text-[11px]">
                <div className="font-semibold text-slate-800 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#F28C28]" />
                  <span>{activeComplaint.location.address}</span>
                </div>
                <div className="text-slate-500 pl-4.5">
                  City: {activeComplaint.location.city} • PIN: {activeComplaint.location.pincode || 'N/A'}
                </div>
              </div>

              {/* Department & Priority */}
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block font-medium">Department</span>
                  <span className="font-bold text-[#10243A]">{activeComplaint.departmentName}</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="text-slate-400 block font-medium">Priority Impact</span>
                  <span className="font-bold text-red-600">{activeComplaint.priority}</span>
                </div>
              </div>

              {/* Resolution Photo if Resolved */}
              {activeComplaint.resolutionPhotoUrl && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[10px] font-bold text-emerald-800 uppercase block mb-1">
                    ✓ Verified Resolution Photo
                  </span>
                  <img
                    src={activeComplaint.resolutionPhotoUrl}
                    alt="Resolution evidence"
                    className="w-full h-24 object-cover rounded-lg"
                  />
                  {activeComplaint.officialRemarks && (
                    <p className="mt-1.5 text-[11px] text-emerald-900 italic">
                      "{activeComplaint.officialRemarks}"
                    </p>
                  )}
                </div>
              )}

              {/* Upvote & Action Bar */}
              <div className="pt-2 flex items-center gap-2">
                <button
                  onClick={() => upvoteComplaint(activeComplaint.id)}
                  className="flex-1 py-2 px-2.5 rounded-lg border border-slate-300 hover:bg-slate-100 font-bold text-slate-700 flex items-center justify-center gap-1.5 text-xs transition-colors"
                >
                  <ThumbsUp className="w-3.5 h-3.5 text-[#F28C28]" />
                  <span>Upvote ({activeComplaint.upvotes})</span>
                </button>

                <button
                  onClick={() => {
                    setTrackingId(activeComplaint.id);
                    setActiveView('track-complaint');
                  }}
                  className="flex-1 py-2 px-2.5 rounded-lg bg-[#10243A] hover:bg-[#163353] font-bold text-white flex items-center justify-center gap-1.5 text-xs transition-colors"
                >
                  <span>Track Timeline</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#F28C28]" />
                </button>
              </div>

            </div>
          </div>
        )}

      </div>
    </div>
  );
};
