// ACROSS-NEXUS Type Definitions

export type FlightStatus =
  | "planned"
  | "confirmed"
  | "in-flight"
  | "finished"
  | "canceled"
  | "pending";

export interface FlightSchedule {
  id: string;
  aircraftId: string;
  scheduledDate: string;
  origin: string;
  destination: string;
  etd: string;
  eta: string;
  ete: string;
  atd?: string;
  ata?: string;
  pax: number;
  status: FlightStatus;
  pic?: string;
  sic?: string;
  routeCode?: string;
  departureFuel?: number;
  arrivalFuel?: number;
  fuelConsumed?: number;
  isDelayed?: boolean;
  delayMinutes?: number;
  delayReason?: string;
  flightRemarks?: string;
  passengers?: PassengerInfo[];
  cancellationReason?: string;
}

export interface FlightSegment {
  id: string;
  registrationMark: string;
  departureDate: string;
  origin: string;
  etd: string;
  destination: string;
  eta: string;
  ete: string;
  pax: number;
  flightStatus: FlightStatus;
}

export interface Reservation {
  id: string;
  // Basic Information
  reservationNo: string;
  reservationDate: string;
  flightPeriodStart: string;
  flightPeriodEnd: string;
  companyName: string;
  contactName: string;
  contactPhone: string;
  consultationAgent: string;
  flightPurpose: string;
  userType: "internal" | "external";
  permitStatus: string;
  department: string;
  flightRegion: string;
  consultationNotes: string;
  attachments: string[];
  // Flight Segments (multiple segments possible)
  flightSegments: FlightSegment[];
  // Passengers (multiple passengers possible)
  passengers: PassengerInfo[];
}

export interface PassengerInfo {
  id: string;
  name: string;
  dob: string;
  phone: string;
  company: string;
  position: string;
  group: "internal" | "external";
  address: string;
  privacyConsent: boolean;
  dataExpiryDate: string;
  deleteFlag: boolean;
}

export interface Passenger {
  id: string;
  name: string;
  dob: string;
  phone: string;
  company: string;
  position: string;
  group: "internal" | "external";
  address: string;
  privacyConsent: boolean;
  dataExpiryDate: string;
  deleteFlag: boolean;
}

export interface CrewMember {
  id: string;
  name: string;
  employeeId: string;
  qualifications: string[];
  flightHours: number;
  contactInfo: string;
  role: "pic" | "sic" | "crew";
}

export interface Aircraft {
  id: string;
  registrationMark: string;
  model: string;
  status: "available" | "in-flight" | "maintenance" | "grounded";
  homeBase: string;
}

export interface Heliport {
  id: string;
  code: string;
  name: string;
  location: string;
  coordinates: { lat: number; lng: number };
  type: "heliport" | "hospital" | "private" | "offshore";
}

export interface Client {
  id: string;
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  contractStatus: "active" | "pending" | "expired";
  flightCount: number;
  totalRevenue: number;
}

export interface User {
  id: string;
  username: string;
  name: string;
  email: string;
  role: string;
  department: string;
  lastLogin?: string;
}

export interface Permission {
  id: string;
  name: string;
  description: string;
  module: string;
}

export interface Role {
  id: string;
  name: string;
  description: string;
  permissions: string[]; // Array of permission IDs
}

export interface SystemSettings {
  siteTitle: string;
  maintenanceMode: boolean;
  allowPublicRegistration: boolean;
  defaultTimezone: string;
  dateFormat: string;
  notificationEmail: string;
}

export interface DashboardStats {
  totalFlightsToday: number;
  scheduledFlights: number;
  inFlightCount: number;
  completedFlights: number;
  canceledFlights: number;
  pendingReservations: number;
  activeAircraft: number;
}

export type FlightPurpose =
  | "All"
  | "VIP"
  | "Medical"
  | "Cargo"
  | "Survey"
  | "Training"
  | "Charter"
  | "Emergency";

export type PermitStatus =
  | "All"
  | "Confirmed"
  | "Requested"
  | "Quoting"
  | "Quoted"
  | "Holding"
  | "Canceled";
