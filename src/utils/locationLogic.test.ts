import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAdminMarkerTone,
  isValidCoordinates,
  mapGeolocationError,
  normalizeLocationRecord,
  parseNominatimAddress,
} from './locationLogic';

test('isValidCoordinates validates bounds and rejects null island or non-finite values', () => {
  assert.equal(isValidCoordinates(15.8497, 74.4977), true);
  assert.equal(isValidCoordinates(0, 0), false);
  assert.equal(isValidCoordinates(95, 77), false);
  assert.equal(isValidCoordinates(12, 185), false);
  assert.equal(isValidCoordinates(NaN, 77), false);
});

test('mapGeolocationError returns exact user-friendly guidance for each GeolocationPositionError code', () => {
  assert.equal(
    mapGeolocationError(1),
    'Location access was denied. Please enable location permission or select your location manually on the map.'
  );
  assert.equal(
    mapGeolocationError(2),
    'Your current location could not be detected. Please check your device location settings.'
  );
  assert.equal(
    mapGeolocationError(3),
    'Location detection is taking too long. Please try again or select your location manually.'
  );
});

test('parseNominatimAddress extracts Indian civic address hierarchy cleanly without inventing fields', () => {
  const parsed = parseNominatimAddress(
    {
      house_number: '42',
      road: 'Khanapur Road',
      neighbourhood: 'Tilakwadi',
      city: 'Belagavi',
      state_district: 'Belagavi District',
      state: 'Karnataka',
      postcode: '590006',
      country: 'India',
    },
    '42, Khanapur Road, Tilakwadi, Belagavi, Karnataka, India'
  );

  assert.equal(parsed.buildingOrStreet, '42, Khanapur Road');
  assert.equal(parsed.locality, 'Tilakwadi');
  assert.equal(parsed.city, 'Belagavi');
  assert.equal(parsed.district, 'Belagavi District');
  assert.equal(parsed.state, 'Karnataka');
  assert.equal(parsed.postalCode, '590006');
  assert.equal(parsed.country, 'India');
  assert.match(parsed.formattedAddress, /Belagavi/);
  assert.match(parsed.formattedAddress, /590006/);
});

test('parseNominatimAddress handles sparse rural or missing fields gracefully', () => {
  const parsed = parseNominatimAddress(
    {
      village: 'Bailhongal',
      state: 'Karnataka',
      country: 'India',
    },
    'Bailhongal, Karnataka, India'
  );

  assert.equal(parsed.buildingOrStreet, '');
  assert.equal(parsed.villageOrTown, 'Bailhongal');
  assert.equal(parsed.city, 'Bailhongal');
  assert.equal(parsed.postalCode, '');
  assert.equal(parsed.formattedAddress, 'Bailhongal, Karnataka, India');
});

test('getAdminMarkerTone maps statuses to Red, Orange, and Green correctly', () => {
  assert.equal(getAdminMarkerTone('Resolved', 'High').tone, 'green');
  assert.equal(getAdminMarkerTone('In Progress', 'High').tone, 'orange');
  assert.equal(getAdminMarkerTone('Assigned', 'Medium').tone, 'orange');
  assert.equal(getAdminMarkerTone('Submitted', 'Low').tone, 'red');
  assert.equal(getAdminMarkerTone('Under Review', 'Critical').tone, 'red');
});

test('normalizeLocationRecord preserves source, accuracy, and formatted address', () => {
  const loc = normalizeLocationRecord({
    lat: 15.8497,
    lng: 74.4977,
    address: 'Tilakwadi, Belagavi, Karnataka',
    city: 'Belagavi',
    district: 'Belagavi',
    state: 'Karnataka',
    pincode: '590006',
    country: 'India',
    ward: 'Tilakwadi',
    accuracyMeters: 18.7,
    source: 'gps',
    capturedAt: '2026-12-16T10:00:00.000Z',
  });

  assert.equal(loc.accuracyMeters, 19);
  assert.equal(loc.source, 'gps');
  assert.equal(loc.capturedAt, '2026-12-16T10:00:00.000Z');
  assert.equal(loc.formattedAddress, 'Tilakwadi, Belagavi, Karnataka');
});
