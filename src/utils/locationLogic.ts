import type { ComplaintLocation, ComplaintStatus, LocationSource, PriorityLevel } from '../types';

export interface ParsedGeocodedAddress {
  buildingOrStreet: string;
  locality: string;
  villageOrTown: string;
  city: string;
  district: string;
  state: string;
  postalCode: string;
  country: string;
  formattedAddress: string;
}

export interface NominatimRawAddress {
  house_number?: string;
  building?: string;
  amenity?: string;
  road?: string;
  pedestrian?: string;
  footway?: string;
  residential?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  city_district?: string;
  village?: string;
  town?: string;
  hamlet?: string;
  city?: string;
  municipality?: string;
  county?: string;
  state_district?: string;
  state?: string;
  postcode?: string;
  country?: string;
}

export function isValidCoordinates(lat: unknown, lng: unknown): boolean {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
}

export function formatCoordinate(value: number): string {
  return Number.isFinite(value) ? value.toFixed(6) : '0.000000';
}

export function mapGeolocationError(code: number | undefined): string {
  switch (code) {
    case 1:
      return 'Location access was denied. Please enable location permission or select your location manually on the map.';
    case 2:
      return 'Your current location could not be detected. Please check your device location settings.';
    case 3:
      return 'Location detection is taking too long. Please try again or select your location manually.';
    default:
      return 'Unable to access device location right now. Please select your location manually on the map.';
  }
}

export function parseNominatimAddress(
  raw: NominatimRawAddress | undefined | null,
  displayName = ''
): ParsedGeocodedAddress {
  const addr = raw || {};

  const buildingPart = addr.house_number || addr.building || addr.amenity || '';
  const roadPart = addr.road || addr.pedestrian || addr.footway || addr.residential || '';
  const buildingOrStreet = [buildingPart, roadPart].filter(Boolean).join(', ').trim();

  const locality = (
    addr.neighbourhood ||
    addr.suburb ||
    addr.quarter ||
    addr.city_district ||
    ''
  ).trim();

  const villageOrTown = (addr.village || addr.town || addr.hamlet || '').trim();
  const city = (addr.city || addr.municipality || addr.town || addr.village || '').trim();
  const district = (addr.state_district || addr.county || addr.city_district || '').trim();
  const state = (addr.state || '').trim();
  const postalCode = (addr.postcode || '').trim();
  const country = (addr.country || '').trim();

  const parts = [
    buildingOrStreet,
    locality,
    villageOrTown && villageOrTown !== city ? villageOrTown : '',
    city,
    district && district !== city ? district : '',
    state,
    postalCode,
    country,
  ].filter(Boolean);

  const uniqueParts: string[] = [];
  for (const part of parts) {
    if (!uniqueParts.some((existing) => existing.toLowerCase() === part.toLowerCase())) {
      uniqueParts.push(part);
    }
  }

  const formattedAddress = uniqueParts.length > 0 ? uniqueParts.join(', ') : displayName.trim();

  return {
    buildingOrStreet,
    locality,
    villageOrTown,
    city,
    district,
    state,
    postalCode,
    country,
    formattedAddress,
  };
}

export type AdminMarkerTone = 'red' | 'orange' | 'green';

export function getAdminMarkerTone(
  status: ComplaintStatus,
  priority: PriorityLevel
): { tone: AdminMarkerTone; hex: string; label: string } {
  if (status === 'Resolved') {
    return { tone: 'green', hex: '#16A36A', label: 'Resolved' };
  }
  if (status === 'In Progress' || status === 'Assigned') {
    return { tone: 'orange', hex: '#F28C28', label: 'In Progress' };
  }
  if (priority === 'Critical' || priority === 'High' || status === 'Submitted' || status === 'Under Review' || status === 'Rejected') {
    return { tone: 'red', hex: '#EF4444', label: 'High Priority / Pending' };
  }
  return { tone: 'red', hex: '#EF4444', label: 'High Priority / Pending' };
}

export function normalizeLocationRecord(input: Partial<ComplaintLocation> & { lat: number; lng: number }): ComplaintLocation {
  const source: LocationSource = input.source === 'gps' ? 'gps' : 'manual';
  const capturedAt = input.capturedAt || new Date().toISOString();
  const formattedAddress = (input.formattedAddress || input.address || '').trim();

  return {
    lat: Number(input.lat),
    lng: Number(input.lng),
    address: (input.address || formattedAddress).trim(),
    formattedAddress,
    buildingOrStreet: input.buildingOrStreet || '',
    locality: input.locality || '',
    villageOrTown: input.villageOrTown || '',
    ward: (input.ward || input.locality || input.city || 'Municipal Ward').trim(),
    city: (input.city || input.villageOrTown || input.district || 'Unknown City').trim(),
    district: input.district || '',
    state: input.state || '',
    pincode: input.pincode || '',
    country: input.country || '',
    accuracyMeters:
      typeof input.accuracyMeters === 'number' && Number.isFinite(input.accuracyMeters)
        ? Math.round(input.accuracyMeters)
        : null,
    source,
    capturedAt,
  };
}
