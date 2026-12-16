import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { Complaint } from '../../types';
import { formatCoordinate, getAdminMarkerTone, isValidCoordinates } from '../../utils/locationLogic';

interface AdminComplaintMapProps {
  complaints: Complaint[];
  focusedComplaintId?: string | null;
  onSelectComplaint?: (complaint: Complaint) => void;
  heightClassName?: string;
  showLegend?: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const AdminComplaintMap: React.FC<AdminComplaintMapProps> = ({
  complaints,
  focusedComplaintId = null,
  onSelectComplaint,
  heightClassName = 'h-80 sm:h-96',
  showLegend = true,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const markersByIdRef = useRef<Map<string, L.Marker>>(new Map());
  const onSelectRef = useRef(onSelectComplaint);

  useEffect(() => {
    onSelectRef.current = onSelectComplaint;
  }, [onSelectComplaint]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const validComplaints = complaints.filter((c) => isValidCoordinates(c.location.lat, c.location.lng));
    const initialCenter: [number, number] =
      validComplaints.length > 0
        ? [validComplaints[0].location.lat, validComplaints[0].location.lng]
        : [12.9716, 77.5946];

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: 12,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    layerGroupRef.current = group;
    mapRef.current = map;

    const timer = window.setTimeout(() => map.invalidateSize(), 200);
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    if (observer && containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      window.clearTimeout(timer);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      markersByIdRef.current.clear();
    };
  }, []);

  // Sync markers whenever complaints list updates
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markersByIdRef.current.clear();

    const bounds: L.LatLngExpression[] = [];

    complaints.forEach((complaint) => {
      if (!isValidCoordinates(complaint.location.lat, complaint.location.lng)) return;

      const { hex } = getAdminMarkerTone(complaint.status, complaint.priority);
      const isFocused = focusedComplaintId === complaint.id;

      const icon = L.divIcon({
        className: 'admin-complaint-pin',
        html: `
          <div style="
            width: ${isFocused ? 36 : 28}px;
            height: ${isFocused ? 36 : 28}px;
            border-radius: 50%;
            background-color: ${hex};
            border: 3px solid #ffffff;
            box-shadow: 0 3px 10px rgba(0,0,0,0.35);
            display: flex;
            align-items: center;
            justify-content: center;
          ">
            <svg style="width: 14px; height: 14px; fill: white;" viewBox="0 0 24 24">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
            </svg>
          </div>
        `,
        iconSize: [isFocused ? 36 : 28, isFocused ? 36 : 28],
        iconAnchor: [isFocused ? 18 : 14, isFocused ? 36 : 28],
        popupAnchor: [0, -28],
      });

      const marker = L.marker([complaint.location.lat, complaint.location.lng], { icon });

      // Popup shows complaint & geographical details ONLY (no private citizen phone/email)
      const safeId = escapeHtml(complaint.id);
      const safeTitle = escapeHtml(complaint.title);
      const safeAddr = escapeHtml(complaint.location.formattedAddress || complaint.location.address);
      const safeStatus = escapeHtml(complaint.status);
      const coordText = `${formatCoordinate(complaint.location.lat)}, ${formatCoordinate(complaint.location.lng)}`;

      marker.bindPopup(`
        <div style="font-family: inherit; font-size: 12px; max-width: 240px;">
          <div style="font-weight: 800; color: #10243A;">${safeId}</div>
          <div style="font-weight: 600; color: #1e293b; margin-top: 2px;">${safeTitle}</div>
          <div style="color: #475569; font-size: 11px; margin-top: 4px;">${safeAddr}</div>
          <div style="margin-top: 6px; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
            <span style="background: ${hex}20; color: ${hex}; padding: 1px 6px; border-radius: 4px; font-weight: 700; font-size: 10px;">${safeStatus}</span>
            <span style="font-family: monospace; font-size: 10px; color: #64748b;">${coordText}</span>
          </div>
        </div>
      `);

      marker.on('click', () => {
        onSelectRef.current?.(complaint);
      });

      group.addLayer(marker);
      markersByIdRef.current.set(complaint.id, marker);
      bounds.push([complaint.location.lat, complaint.location.lng]);
    });

    if (focusedComplaintId && markersByIdRef.current.has(focusedComplaintId)) {
      const target = complaints.find((c) => c.id === focusedComplaintId);
      const marker = markersByIdRef.current.get(focusedComplaintId);
      if (target && marker) {
        map.flyTo([target.location.lat, target.location.lng], 16, { duration: 0.7 });
        marker.openPopup();
      }
    } else if (bounds.length > 1) {
      map.fitBounds(bounds as L.LatLngBoundsExpression, { padding: [36, 36], maxZoom: 13 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 15);
    }
  }, [complaints, focusedComplaintId]);

  return (
    <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
      <div ref={containerRef} data-testid="admin-complaint-map" className={`w-full ${heightClassName} z-10`} />

      {showLegend && (
        <div className="bg-white/95 backdrop-blur-sm border-t border-slate-200 px-3.5 py-2 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-700">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-bold text-[#10243A]">Marker Status Legend:</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" />
              <span>Red: High-Priority / Pending</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F28C28]" />
              <span>Orange: In Progress</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#16A36A]" />
              <span>Green: Resolved</span>
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-500">
            {complaints.filter((c) => isValidCoordinates(c.location.lat, c.location.lng)).length} Geo-Tagged Grievances
          </span>
        </div>
      )}
    </div>
  );
};
