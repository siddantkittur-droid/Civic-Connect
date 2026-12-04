export interface ComplaintLocation {
  lat: number;
  lng: number;
  address: string;
  ward?: string;
  city: string;
  pincode?: string;
}

export type ComplaintCategory =
  | 'roads_potholes'
  | 'garbage_dumping'
  | 'drainage_sewage'
  | 'water_supply'
  | 'streetlights_electricity'
  | 'public_sanitation'
  | 'illegal_dumping'
  | 'damaged_infrastructure'
  | 'waterlogging_floods';

export type PriorityLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export type ComplaintStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Assigned'
  | 'In Progress'
  | 'Resolved'
  | 'Rejected';

export interface DepartmentInfo {
  id: string;
  name: string;
  shortCode: string;
  icon: string;
  headOfficer: string;
  contactNumber: string;
  email: string;
  avgResolutionDays: number;
}

/**
 * Generate a standard Indian GovTech complaint tracking number
 * Format: CC-[STATE]-[CITY]-[YEAR]-[RANDOM_DIGITS]
 * e.g. CC-KA-BLR-2026-8942
 */
export function generateComplaintId(stateCode: string = 'KA', cityCode: string = 'BLR'): string {
  const year = 2026;
  const randomNum = Math.floor(1000 + Math.random() * 9000);
  return `CC-${stateCode.toUpperCase()}-${cityCode.toUpperCase()}-${year}-${randomNum}`;
}

/**
 * Haversine formula to compute distance in meters between two lat/lng coordinates
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth's radius in metres
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

/**
 * Duplicate Complaint Detection
 * Flags existing active complaints within given radius (default 300m) with same category or text overlap
 */
export function detectDuplicateComplaints<
  T extends {
    id: string;
    category: ComplaintCategory;
    title: string;
    description: string;
    status: ComplaintStatus;
    location: ComplaintLocation;
  }
>(
  newComplaint: {
    category: ComplaintCategory;
    title: string;
    description: string;
    location: ComplaintLocation;
  },
  existingList: T[],
  radiusMeters: number = 350
): { isPotentialDuplicate: boolean; matches: Array<{ complaint: T; distance: number; similarity: string }> } {
  const matches: Array<{ complaint: T; distance: number; similarity: string }> = [];

  const newWords = new Set(
    (newComplaint.title + ' ' + newComplaint.description)
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 3)
  );

  for (const item of existingList) {
    // Only check unresolved complaints
    if (item.status === 'Resolved' || item.status === 'Rejected') continue;

    const dist = calculateDistanceMeters(
      newComplaint.location.lat,
      newComplaint.location.lng,
      item.location.lat,
      item.location.lng
    );

    if (dist <= radiusMeters) {
      const sameCategory = item.category === newComplaint.category;

      const itemWords = (item.title + ' ' + item.description)
        .toLowerCase()
        .replace(/[^a-z0-9 ]/g, '')
        .split(/\s+/)
        .filter((w) => w.length > 3);

      let sharedWordCount = 0;
      for (const w of itemWords) {
        if (newWords.has(w)) sharedWordCount++;
      }

      if (sameCategory || sharedWordCount >= 2) {
        matches.push({
          complaint: item,
          distance: Math.round(dist),
          similarity: sameCategory
            ? `Same issue category reported ${Math.round(dist)}m away`
            : `Similar keywords in close proximity (${Math.round(dist)}m)`,
        });
      }
    }
  }

  return {
    isPotentialDuplicate: matches.length > 0,
    matches,
  };
}

/**
 * Smart Priority Classification Engine
 * Evaluates urgency based on keywords, category, and public safety impact
 */
export function classifyPriority(
  category: ComplaintCategory,
  description: string,
  isMainRoadOrSchool: boolean = false
): { priority: PriorityLevel; reason: string } {
  const lower = description.toLowerCase();

  // Critical indicators: live wire, open manhole, massive waterlogging, hospital, major arterial road
  if (
    lower.includes('live wire') ||
    lower.includes('sparking') ||
    lower.includes('open manhole') ||
    lower.includes('accident') ||
    lower.includes('flooding') ||
    lower.includes('hospital') ||
    lower.includes('danger') ||
    (category === 'drainage_sewage' && lower.includes('open')) ||
    (category === 'roads_potholes' && isMainRoadOrSchool)
  ) {
    return {
      priority: 'Critical',
      reason: 'Immediate safety hazard or high-density risk detected (potential accident or public health crisis).',
    };
  }

  // High priority indicators: school, drinking water contamination, major traffic blockage
  if (
    category === 'water_supply' ||
    category === 'roads_potholes' ||
    lower.includes('school') ||
    lower.includes('arterial') ||
    lower.includes('stinking') ||
    lower.includes('contamination') ||
    lower.includes('blocked')
  ) {
    return {
      priority: 'High',
      reason: 'Significant community disruption affecting basic utility access or traffic flow.',
    };
  }

  // Medium priority: standard garbage, flickering streetlights, footpath damage
  if (
    category === 'garbage_dumping' ||
    category === 'streetlights_electricity' ||
    category === 'public_sanitation'
  ) {
    return {
      priority: 'Medium',
      reason: 'Substantial civic concern requiring standard municipal inspection within 48-72 hours.',
    };
  }

  return {
    priority: 'Low',
    reason: 'Standard routine maintenance issue scheduled for ward service cycle.',
  };
}

/**
 * Smart Department Assignment Logic
 */
export function suggestDepartment(category: ComplaintCategory): {
  departmentId: string;
  departmentName: string;
  rationale: string;
} {
  switch (category) {
    case 'roads_potholes':
    case 'damaged_infrastructure':
      return {
        departmentId: 'pwd',
        departmentName: 'Public Works Department (PWD)',
        rationale: 'Responsible for road resurfacing, asphalt patching, bridges, and municipal infrastructure.',
      };
    case 'garbage_dumping':
    case 'illegal_dumping':
    case 'public_sanitation':
      return {
        departmentId: 'sanitation',
        departmentName: 'Solid Waste Management & Sanitation Board',
        rationale: 'Oversees primary door-to-door collection, dump site clearing, and public hygiene.',
      };
    case 'water_supply':
      return {
        departmentId: 'water',
        departmentName: 'Water Supply & Sewerage Board',
        rationale: 'Manages municipal potable water distribution, pipeline ruptures, and valve regulation.',
      };
    case 'drainage_sewage':
    case 'waterlogging_floods':
      return {
        departmentId: 'drainage',
        departmentName: 'Stormwater Drainage & Flood Control Cell',
        rationale: 'Responsible for desilting culverts, clearing clogged drains, and monsoon flood relief.',
      };
    case 'streetlights_electricity':
      return {
        departmentId: 'electricity',
        departmentName: 'Electricity Supply Company (ESCOM)',
        rationale: 'Maintains street illumination grids, transformers, poles, and public electrical wiring.',
      };
    default:
      return {
        departmentId: 'municipal',
        departmentName: 'City Municipal Corporation General Cell',
        rationale: 'General administrative routing for composite municipal civic grievances.',
      };
  }
}

/**
 * Expected SLA resolution target in hours based on priority
 */
export function calculateResolutionSLA(priority: PriorityLevel): number {
  switch (priority) {
    case 'Critical':
      return 24; // 24 hours
    case 'High':
      return 48; // 48 hours
    case 'Medium':
      return 72; // 3 days
    case 'Low':
      return 120; // 5 days
  }
}
