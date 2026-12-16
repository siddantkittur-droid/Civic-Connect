import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import {
  Crosshair,
  Loader2,
  MapPin,
  Search,
  AlertCircle,
  CheckCircle2,
  Navigation,
  RefreshCw,
  Shield,
} from 'lucide-react';
import type { ComplaintLocation, LocationSource } from '../../types';
import {
  formatCoordinate,
  isValidCoordinates,
  mapGeolocationError,
  type ParsedGeocodedAddress,
} from '../../utils/locationLogic';

interface SearchResultItem {
  placeId: string;
  displayName: string;
  lat: number;
  lng: number;
  address: ParsedGeocodedAddress;
}

interface LocationPickerMapProps {
  location: ComplaintLocation;
  locationConfirmed: boolean;
  onLocationChange: (nextLocation: ComplaintLocation, confirmed: boolean) => void;
}

const INDIA_OVERVIEW_CENTER: [number, number] = [20.5937, 78.9629];
const INDIA_OVERVIEW_ZOOM = 5;

function createPinIcon(source: LocationSource) {
  const bg = source === 'gps' ? '#16A36A' : '#F28C28';
  return L.divIcon({
    className: 'civic-picker-marker',
    html: `
      <div style="
        width: 34px;
        height: 34px;
        border-radius: 50%;
        background: ${bg};
        border: 3px solid #ffffff;
        box-shadow: 0 4px 12px rgba(16,36,58,0.4);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: grab;
      ">
        <svg style="width: 17px; height: 17px; fill: #ffffff;" viewBox="0 0 24 24">
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
        </svg>
      </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
    popupAnchor: [0, -34],
  });
}

export const LocationPickerMap: React.FC<LocationPickerMapProps> = ({
  location,
  locationConfirmed,
  onLocationChange,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const reverseTimerRef = useRef<number | null>(null);
  const searchTimerRef = useRef<number | null>(null);
  const locationRef = useRef<ComplaintLocation>(location);
  const onLocationChangeRef = useRef(onLocationChange);

  useEffect(() => {
    locationRef.current = location;
  }, [location]);

  useEffect(() => {
    onLocationChangeRef.current = onLocationChange;
  }, [onLocationChange]);

  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsStatusMsg, setGpsStatusMsg] = useState<string | null>(null);
  const [gpsErrorMsg, setGpsErrorMsg] = useState<string | null>(null);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number; accuracy: number | null; timestamp: string } | null>(
    location.source === 'gps' && isValidCoordinates(location.lat, location.lng)
      ? {
          lat: location.lat,
          lng: location.lng,
          accuracy: location.accuracyMeters ?? null,
          timestamp: location.capturedAt || new Date().toISOString(),
        }
      : null
  );

  const [reverseLoading, setReverseLoading] = useState(false);
  const [reverseErrorMsg, setReverseErrorMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const hasValidPin = isValidCoordinates(location.lat, location.lng);

  const fetchReverseGeocode = useCallback(
    async (targetLat: number, targetLng: number, source: LocationSource, accuracy: number | null, capturedAt: string) => {
      setReverseLoading(true);
      setReverseErrorMsg(null);
      try {
        const res = await fetch(
          `/api/location/reverse?lat=${encodeURIComponent(String(targetLat))}&lng=${encodeURIComponent(String(targetLng))}`
        );
        const data = (await res.json()) as {
          address?: ParsedGeocodedAddress;
          displayName?: string;
          error?: string;
        };
        if (!res.ok || !data.address) {
          setReverseErrorMsg(
            data.error || 'Address lookup failed for this point. You can enter or edit the address below.'
          );
          return;
        }

        const parsed = data.address;
        const prev = locationRef.current;
        const nextCity = parsed.city || parsed.villageOrTown || parsed.district || prev.city;
        const nextWard = parsed.locality || parsed.villageOrTown || nextCity || prev.ward;

        const nextLocation: ComplaintLocation = {
          ...prev,
          lat: targetLat,
          lng: targetLng,
          address: parsed.formattedAddress || data.displayName || prev.address,
          formattedAddress: parsed.formattedAddress || data.displayName || '',
          buildingOrStreet: parsed.buildingOrStreet,
          locality: parsed.locality,
          villageOrTown: parsed.villageOrTown,
          ward: nextWard,
          city: nextCity,
          district: parsed.district,
          state: parsed.state,
          pincode: parsed.postalCode,
          country: parsed.country,
          accuracyMeters: accuracy,
          source,
          capturedAt,
        };
        onLocationChangeRef.current(nextLocation, true);
      } catch {
        setReverseErrorMsg(
          'Network error while fetching readable address. Coordinates are saved; please enter the street address manually.'
        );
      } finally {
        setReverseLoading(false);
      }
    },
    []
  );

  const scheduleReverseGeocode = useCallback(
    (targetLat: number, targetLng: number, source: LocationSource, accuracy: number | null, capturedAt: string) => {
      if (reverseTimerRef.current !== null) {
        window.clearTimeout(reverseTimerRef.current);
      }
      reverseTimerRef.current = window.setTimeout(() => {
        void fetchReverseGeocode(targetLat, targetLng, source, accuracy, capturedAt);
      }, 650);
    },
    [fetchReverseGeocode]
  );

  const placeOrMoveMarker = useCallback(
    (
      targetLat: number,
      targetLng: number,
      source: LocationSource,
      accuracy: number | null,
      options?: { recenter?: boolean; zoom?: number; immediateReverse?: boolean; skipReverse?: boolean }
    ) => {
      const map = mapRef.current;
      if (!map || !isValidCoordinates(targetLat, targetLng)) return;

      const capturedAt = new Date().toISOString();

      if (markerRef.current) {
        markerRef.current.setLatLng([targetLat, targetLng]);
        markerRef.current.setIcon(createPinIcon(source));
      } else {
        const marker = L.marker([targetLat, targetLng], {
          draggable: true,
          icon: createPinIcon(source),
        }).addTo(map);

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          const draggedAt = new Date().toISOString();
          marker.setIcon(createPinIcon('manual'));
          if (accuracyCircleRef.current) {
            accuracyCircleRef.current.remove();
            accuracyCircleRef.current = null;
          }
          onLocationChangeRef.current(
            {
              ...locationRef.current,
              lat: pos.lat,
              lng: pos.lng,
              accuracyMeters: null,
              source: 'manual',
              capturedAt: draggedAt,
            },
            true
          );
          scheduleReverseGeocode(pos.lat, pos.lng, 'manual', null, draggedAt);
        });

        markerRef.current = marker;
      }

      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.remove();
        accuracyCircleRef.current = null;
      }

      if (source === 'gps' && typeof accuracy === 'number' && accuracy > 0 && accuracy < 5000) {
        accuracyCircleRef.current = L.circle([targetLat, targetLng], {
          radius: accuracy,
          color: '#16A36A',
          fillColor: '#16A36A',
          fillOpacity: 0.12,
          weight: 1.5,
        }).addTo(map);
      }

      if (options?.recenter !== false) {
        map.flyTo([targetLat, targetLng], options?.zoom || 16, { duration: 0.8 });
      }

      if (!options?.skipReverse) {
        if (options?.immediateReverse) {
          void fetchReverseGeocode(targetLat, targetLng, source, accuracy, capturedAt);
        } else {
          scheduleReverseGeocode(targetLat, targetLng, source, accuracy, capturedAt);
        }
      }
    },
    [fetchReverseGeocode, scheduleReverseGeocode]
  );

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialHasCoords = isValidCoordinates(locationRef.current.lat, locationRef.current.lng);
    const initialCenter: [number, number] = initialHasCoords
      ? [locationRef.current.lat, locationRef.current.lng]
      : INDIA_OVERVIEW_CENTER;
    const initialZoom = initialHasCoords ? 16 : INDIA_OVERVIEW_ZOOM;

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: initialZoom,
      zoomControl: false,
      dragging: true,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    map.on('click', (ev: L.LeafletMouseEvent) => {
      const clickedLat = ev.latlng.lat;
      const clickedLng = ev.latlng.lng;
      const clickedAt = new Date().toISOString();
      setGpsStatusMsg(null);

      onLocationChangeRef.current(
        {
          ...locationRef.current,
          lat: clickedLat,
          lng: clickedLng,
          accuracyMeters: null,
          source: 'manual',
          capturedAt: clickedAt,
        },
        true
      );
      placeOrMoveMarker(clickedLat, clickedLng, 'manual', null, { recenter: false });
    });

    mapRef.current = map;

    if (initialHasCoords) {
      placeOrMoveMarker(
        locationRef.current.lat,
        locationRef.current.lng,
        locationRef.current.source === 'gps' ? 'gps' : 'manual',
        locationRef.current.accuracyMeters ?? null,
        { recenter: false, skipReverse: true }
      );
    }

    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 200);
    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize();
          })
        : null;
    if (observer && mapContainerRef.current) {
      observer.observe(mapContainerRef.current);
    }

    return () => {
      window.clearTimeout(resizeTimer);
      if (reverseTimerRef.current !== null) window.clearTimeout(reverseTimerRef.current);
      if (searchTimerRef.current !== null) window.clearTimeout(searchTimerRef.current);
      observer?.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      accuracyCircleRef.current = null;
    };
  }, [placeOrMoveMarker]);

  const handleDetectCurrentLocation = () => {
    setGpsErrorMsg(null);
    setGpsStatusMsg(null);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsErrorMsg(
        'Geolocation is not supported by your browser. Please search or select your location manually on the map.'
      );
      return;
    }

    setDetectingGps(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setDetectingGps(false);
        const { latitude, longitude, accuracy } = position.coords;
        const capturedAt = new Date(position.timestamp || Date.now()).toISOString();
        const roundedAccuracy = typeof accuracy === 'number' && Number.isFinite(accuracy) ? Math.round(accuracy) : null;

        setGpsCoords({
          lat: latitude,
          lng: longitude,
          accuracy: roundedAccuracy,
          timestamp: capturedAt,
        });

        setGpsStatusMsg(
          roundedAccuracy !== null
            ? `Location detected (GPS accuracy: ±${roundedAccuracy} meters). Drag marker if needed to pinpoint the exact spot.`
            : 'Location detected from device coordinates. Drag marker if needed to pinpoint the exact spot.'
        );

        onLocationChangeRef.current(
          {
            ...locationRef.current,
            lat: latitude,
            lng: longitude,
            accuracyMeters: roundedAccuracy,
            source: 'gps',
            capturedAt,
          },
          true
        );

        placeOrMoveMarker(latitude, longitude, 'gps', roundedAccuracy, {
          recenter: true,
          zoom: 17,
          immediateReverse: true,
        });
      },
      (err) => {
        setDetectingGps(false);
        setGpsErrorMsg(mapGeolocationError(err?.code));
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      }
    );
  };

  const handleRecenterOnGps = () => {
    if (!gpsCoords || !mapRef.current) return;
    mapRef.current.flyTo([gpsCoords.lat, gpsCoords.lng], 17, { duration: 0.7 });
  };

  const runLocationSearch = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setShowSuggestions(false);
      return;
    }

    setSearching(true);
    setSearchError(null);
    try {
      const res = await fetch(`/api/location/search?q=${encodeURIComponent(trimmed)}`);
      const data = (await res.json()) as { results?: SearchResultItem[]; error?: string };
      if (!res.ok) {
        setSearchError(data.error || 'Could not search this location.');
        setSearchResults([]);
        setShowSuggestions(false);
        return;
      }
      const list = data.results || [];
      setSearchResults(list);
      setShowSuggestions(true);
      if (list.length === 0) {
        setSearchError('No matching locations found. Try a street name, locality, city, or 6-digit PIN code.');
      }
    } catch {
      setSearchError('Network unavailable during location search. You can still select a location on the map.');
      setSearchResults([]);
      setShowSuggestions(false);
    } finally {
      setSearching(false);
    }
  };

  const handleSearchInputChange = (val: string) => {
    setSearchQuery(val);
    setSearchError(null);
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current);
    }
    if (val.trim().length < 3) {
      setSearchResults([]);
      setShowSuggestions(false);
      return;
    }
    searchTimerRef.current = window.setTimeout(() => {
      void runLocationSearch(val);
    }, 500);
  };

  const handleSelectSearchResult = (item: SearchResultItem) => {
    const selectedAt = new Date().toISOString();
    setShowSuggestions(false);
    setSearchQuery(item.address.formattedAddress || item.displayName);
    setSearchError(null);
    setGpsStatusMsg(null);
    setReverseErrorMsg(null);

    const parsed = item.address;
    const nextCity = parsed.city || parsed.villageOrTown || parsed.district || locationRef.current.city;
    const nextWard = parsed.locality || parsed.villageOrTown || nextCity || locationRef.current.ward;

    onLocationChangeRef.current(
      {
        ...locationRef.current,
        lat: item.lat,
        lng: item.lng,
        address: parsed.formattedAddress || item.displayName,
        formattedAddress: parsed.formattedAddress || item.displayName,
        buildingOrStreet: parsed.buildingOrStreet,
        locality: parsed.locality,
        villageOrTown: parsed.villageOrTown,
        ward: nextWard,
        city: nextCity,
        district: parsed.district,
        state: parsed.state,
        pincode: parsed.postalCode,
        country: parsed.country,
        accuracyMeters: null,
        source: 'manual',
        capturedAt: selectedAt,
      },
      true
    );

    placeOrMoveMarker(item.lat, item.lng, 'manual', null, {
      recenter: true,
      zoom: 16,
      skipReverse: true,
    });
  };

  return (
    <div className="space-y-4">
      {/* Privacy & GPS Action Bar */}
      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#10243A]">
              <Navigation className="w-4 h-4 text-[#F28C28]" />
              <span>Automatic GPS Location & Manual Map Pin</span>
            </div>
            <p className="text-[11px] text-slate-600 flex items-center gap-1">
              <Shield className="w-3 h-3 text-[#16A36A] shrink-0" />
              <span>
                Requested only when you click below to tag this grievance; never tracked in the background.
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDetectCurrentLocation}
              disabled={detectingGps}
              className="px-4 py-2.5 rounded-xl bg-[#10243A] hover:bg-[#163353] disabled:opacity-70 text-white font-bold text-xs shadow-sm flex items-center gap-2 transition-colors cursor-pointer"
            >
              {detectingGps ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#F28C28]" />
                  <span>Detecting location...</span>
                </>
              ) : (
                <>
                  <Crosshair className="w-4 h-4 text-[#F28C28]" />
                  <span>Detect My Current Location</span>
                </>
              )}
            </button>

            {gpsCoords && (
              <button
                type="button"
                onClick={handleRecenterOnGps}
                className="px-3 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-[#10243A] font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                title="Recenter map view on detected GPS position"
              >
                <Crosshair className="w-3.5 h-3.5 text-[#16A36A]" />
                <span>Recenter GPS</span>
              </button>
            )}
          </div>
        </div>

        {/* GPS Success Status */}
        {gpsStatusMsg && (
          <div
            role="status"
            className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2"
          >
            <CheckCircle2 className="w-4 h-4 text-[#16A36A] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold">{gpsStatusMsg}</p>
              {gpsCoords && (
                <p className="text-[11px] text-emerald-800">
                  Captured at {new Date(gpsCoords.timestamp).toLocaleTimeString()} • Source: Device GPS
                  {gpsCoords.accuracy !== null && gpsCoords.accuracy > 100
                    ? ' (Indoor signal detected — drag the pin to refine your exact street spot)'
                    : ''}
                </p>
              )}
            </div>
          </div>
        )}

        {/* GPS Error State */}
        {gpsErrorMsg && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{gpsErrorMsg}</span>
            </div>
            <button
              type="button"
              onClick={handleDetectCurrentLocation}
              className="shrink-0 px-2.5 py-1 rounded-lg bg-white border border-red-300 text-red-700 font-bold text-[11px] hover:bg-red-100 flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry</span>
            </button>
          </div>
        )}
      </div>

      {/* Location Search Box */}
      <div className="relative space-y-1.5">
        <label htmlFor="location-search-input" className="text-xs font-bold text-slate-700 block">
          Search your complaint location
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="location-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void runLocationSearch(searchQuery);
                }
              }}
              placeholder="Search street, locality, village, town, city, or PIN code (e.g. Belagavi 590006)"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-xs text-[#10243A] focus:outline-none focus:border-[#F28C28]"
            />
          </div>
          <button
            type="button"
            onClick={() => void runLocationSearch(searchQuery)}
            disabled={searching}
            className="px-4 py-2.5 rounded-xl bg-[#F28C28] hover:bg-[#d9771a] text-white font-bold text-xs shrink-0 flex items-center gap-1.5 cursor-pointer"
          >
            {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            <span>Search</span>
          </button>
        </div>

        {searchError && (
          <p className="text-[11px] text-amber-700 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{searchError}</span>
          </p>
        )}

        {/* Search Suggestions Dropdown */}
        {showSuggestions && searchResults.length > 0 && (
          <ul
            role="listbox"
            aria-label="Location search suggestions"
            className="absolute z-30 left-0 right-0 mt-1 bg-white rounded-xl border border-slate-200 shadow-xl max-h-56 overflow-y-auto divide-y divide-slate-100"
          >
            {searchResults.map((item) => (
              <li key={item.placeId}>
                <button
                  type="button"
                  onClick={() => handleSelectSearchResult(item)}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-amber-50/70 transition-colors flex items-start gap-2.5 text-xs cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-[#F28C28] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[#10243A] block">
                      {item.address.formattedAddress || item.displayName}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {formatCoordinate(item.lat)}, {formatCoordinate(item.lng)}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Interactive Leaflet Map */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
          <span>
            Click anywhere on the map or drag the marker to adjust the exact grievance location.
          </span>
          {hasValidPin && (
            <span className="font-mono font-bold text-[#10243A] bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
              {formatCoordinate(location.lat)}, {formatCoordinate(location.lng)}
            </span>
          )}
        </div>

        <div className="relative w-full h-64 sm:h-80 rounded-2xl overflow-hidden border border-slate-300 shadow-inner bg-slate-100">
          <div ref={mapContainerRef} data-testid="complaint-location-map" className="w-full h-full z-10" />

          {!hasValidPin && (
            <div className="pointer-events-none absolute top-3 left-3 z-20 bg-[#10243A]/90 text-white text-[11px] px-3 py-1.5 rounded-lg shadow-md">
              Detect GPS, search a location, or click the map to drop your complaint pin
            </div>
          )}

          {reverseLoading && (
            <div className="absolute bottom-3 left-3 z-20 bg-white/95 backdrop-blur-sm border border-slate-200 px-3 py-1.5 rounded-lg shadow-md text-xs text-[#10243A] font-semibold flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F28C28]" />
              <span>Fetching readable address...</span>
            </div>
          )}
        </div>

        {reverseErrorMsg && (
          <div
            role="alert"
            className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{reverseErrorMsg}</span>
          </div>
        )}
      </div>

      {/* Coordinates, Metadata & Confirmation Status */}
      {hasValidPin && (
        <div className="p-3.5 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded font-bold text-[10px] uppercase ${
                  location.source === 'gps'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {location.source === 'gps' ? 'GPS Detected' : 'Manual Map Selection'}
              </span>
              {typeof location.accuracyMeters === 'number' && (
                <span className="text-[11px] font-mono text-slate-600">
                  Accuracy: ±{location.accuracyMeters} m
                </span>
              )}
              {location.capturedAt && (
                <span className="text-[11px] text-slate-500">
                  • {new Date(location.capturedAt).toLocaleTimeString()}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-700 font-medium">
              {location.formattedAddress || location.address || 'Coordinates pinned — confirm or refine address fields below.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onLocationChangeRef.current(locationRef.current, !locationConfirmed)}
            className={`shrink-0 px-3.5 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer ${
              locationConfirmed
                ? 'bg-emerald-50 text-[#16A36A] border border-emerald-300'
                : 'bg-[#16A36A] text-white hover:bg-[#138d5c]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{locationConfirmed ? 'Location Confirmed' : 'Confirm Selected Location'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
