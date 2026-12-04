import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateComplaintId,
  calculateDistanceMeters,
  detectDuplicateComplaints,
  classifyPriority,
  suggestDepartment,
  calculateResolutionSLA,
  ComplaintCategory,
  ComplaintStatus,
} from './complaintLogic';

test('generateComplaintId creates standard Indian GovTech format', () => {
  const id1 = generateComplaintId('KA', 'BLR');
  assert.match(id1, /^CC-KA-BLR-2026-\d{4}$/);

  const id2 = generateComplaintId('MH', 'PUN');
  assert.match(id2, /^CC-MH-PUN-2026-\d{4}$/);
});

test('calculateDistanceMeters accurately computes geospatial distance', () => {
  // Indiranagar 100ft road to 12th Main (approx 200m)
  const dist = calculateDistanceMeters(12.9716, 77.6412, 12.9725, 77.6425);
  assert.ok(dist > 100 && dist < 300, `Expected ~200m, got ${dist}`);

  // Same coordinates should be 0m
  const zeroDist = calculateDistanceMeters(12.9716, 77.6412, 12.9716, 77.6412);
  assert.equal(Math.round(zeroDist), 0);
});

test('detectDuplicateComplaints identifies nearby active complaints of same category', () => {
  const existingList = [
    {
      id: 'CC-KA-BLR-2026-1001',
      category: 'roads_potholes' as ComplaintCategory,
      title: 'Deep pothole on 100ft road',
      description: 'Dangerous pothole near the signal causing bikes to skid',
      status: 'In Progress' as ComplaintStatus,
      location: {
        lat: 12.9716,
        lng: 77.6412,
        address: '100ft Road, Indiranagar',
        city: 'Bengaluru',
      },
    },
    {
      id: 'CC-KA-BLR-2026-1002',
      category: 'garbage_dumping' as ComplaintCategory,
      title: 'Garbage pile near park',
      description: 'Garbage not collected for three days',
      status: 'Resolved' as ComplaintStatus, // Resolved, should NOT trigger duplicate
      location: {
        lat: 12.9718,
        lng: 77.6414,
        address: '100ft Road, Indiranagar',
        city: 'Bengaluru',
      },
    },
  ];

  // Report another pothole 50m away
  const newReport = {
    category: 'roads_potholes' as ComplaintCategory,
    title: 'Huge crater pothole',
    description: 'Bikes falling down near signal',
    location: {
      lat: 12.9718,
      lng: 77.6414,
      address: '100ft Road, Indiranagar',
      city: 'Bengaluru',
    },
  };

  const result = detectDuplicateComplaints(newReport, existingList, 300);
  assert.equal(result.isPotentialDuplicate, true);
  assert.equal(result.matches.length, 1);
  assert.equal(result.matches[0].complaint.id, 'CC-KA-BLR-2026-1001');

  // Report across the city (10km away) - should NOT be duplicate
  const distantReport = {
    category: 'roads_potholes' as ComplaintCategory,
    title: 'Pothole in Whitefield',
    description: 'Pothole near ITPL',
    location: {
      lat: 12.985,
      lng: 77.73,
      address: 'ITPL Main Road',
      city: 'Bengaluru',
    },
  };

  const distantResult = detectDuplicateComplaints(distantReport, existingList, 300);
  assert.equal(distantResult.isPotentialDuplicate, false);
});

test('classifyPriority properly assigns severity levels and reasons', () => {
  const critical = classifyPriority('electricity_supply' as any, 'Live wire sparking dangerously near playground');
  assert.equal(critical.priority, 'Critical');

  const openManhole = classifyPriority('drainage_sewage', 'Open manhole without cover on dark road');
  assert.equal(openManhole.priority, 'Critical');

  const high = classifyPriority('water_supply', 'No drinking water supply for 48 hours in apartment colony');
  assert.equal(high.priority, 'High');

  const medium = classifyPriority('streetlights_electricity', 'Flickering street lamp pole #42');
  assert.equal(medium.priority, 'Medium');
});

test('suggestDepartment maps categories to appropriate Indian civic authorities', () => {
  assert.equal(suggestDepartment('roads_potholes').departmentId, 'pwd');
  assert.equal(suggestDepartment('garbage_dumping').departmentId, 'sanitation');
  assert.equal(suggestDepartment('water_supply').departmentId, 'water');
  assert.equal(suggestDepartment('drainage_sewage').departmentId, 'drainage');
  assert.equal(suggestDepartment('streetlights_electricity').departmentId, 'electricity');
});

test('calculateResolutionSLA returns accurate turnaround targets in hours', () => {
  assert.equal(calculateResolutionSLA('Critical'), 24);
  assert.equal(calculateResolutionSLA('High'), 48);
  assert.equal(calculateResolutionSLA('Medium'), 72);
  assert.equal(calculateResolutionSLA('Low'), 120);
});
