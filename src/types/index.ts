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

export interface ComplaintLocation {
  lat: number;
  lng: number;
  address: string;
  ward: string;
  city: string;
  pincode?: string;
}

export interface ComplaintTimelineEvent {
  status: ComplaintStatus;
  timestamp: string;
  note: string;
  author: string;
}

export interface ComplaintFeedback {
  rating: number; // 1 to 5
  comment: string;
  submittedAt: string;
}

export interface Complaint {
  id: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  priority: PriorityLevel;
  priorityReason: string;
  status: ComplaintStatus;
  createdAt: string;
  updatedAt: string;
  location: ComplaintLocation;
  departmentId: string;
  departmentName: string;
  assignedOfficer: string;
  citizenName: string;
  citizenPhone: string;
  citizenEmail: string;
  photoUrl: string;
  resolutionPhotoUrl?: string;
  officialRemarks?: string;
  timeline: ComplaintTimelineEvent[];
  slaHours: number;
  slaDeadline: string;
  feedback?: ComplaintFeedback;
  upvotes: number;
  duplicateGroup?: string;
}

export interface Department {
  id: string;
  name: string;
  shortCode: string;
  iconName: string;
  headOfficer: string;
  contactNumber: string;
  email: string;
  activeTickets: number;
  resolvedTickets: number;
  avgResolutionHours: number;
  slaCompliancePercent: number;
  description: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'citizen' | 'admin' | 'officer';
  departmentId?: string;
  city: string;
  ward?: string;
}

export type SupportedLanguage = 'en' | 'kn' | 'hi';
