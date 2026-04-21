import type {
  DashboardStats,
  Permission,
  Role,
  SystemSettings,
  User,
} from "../types/mock-types";

// 🟩 대시보드 통계 데이터 확장
export const mockDashboardStats: DashboardStats = {
  totalFlightsToday: 24,
  scheduledFlights: 8,
  inFlightCount: 5,
  completedFlights: 10,
  canceledFlights: 1,
  pendingReservations: 15,
  activeAircraft: 12,
};

// 🟩 운항 스케줄 데이터 확장 (2026-03-10 ~ 2026-03-16)
// NOTE: mockFlightSchedules 는 Phase 3 API 연동 완료 후 제거되었습니다. (src/services/schedule.ts)
// NOTE: 예약 도메인 mock 은 Phase 2 API 연동 완료 후 제거되었습니다. (src/services/reservation.ts)

// NOTE: 자원 도메인(Aircraft/CrewMember/Client/Heliport/Passenger) mock 은
// Phase 1 API 연동 완료 후 제거되었습니다. 관련 데이터는 백엔드에서 조회하세요:
//   - src/services/aircraft.ts
//   - src/services/heliport.ts
//   - src/services/crew.ts
//   - src/services/passenger.ts
//   - src/services/company.ts

// 🟩 유저 데이터
export const mockUsers: User[] = [
  {
    id: "USR001",
    username: "admin",
    name: "System Admin",
    email: "admin@k-aviation.com",
    role: "Administrator",
    department: "IT",
    lastLogin: "2026-03-10 09:00",
  },
  {
    id: "USR002",
    username: "dispatcher1",
    name: "John Dispatcher",
    email: "john.d@k-aviation.com",
    role: "Dispatcher",
    department: "Operations",
    lastLogin: "2026-03-10 08:30",
  },
  {
    id: "USR003",
    username: "pilot1",
    name: "Capt. Kim",
    email: "kim.pilot@k-aviation.com",
    role: "Pilot",
    department: "Flight Ops",
    lastLogin: "2026-03-09 17:45",
  },
  {
    id: "USR004",
    username: "manager1",
    name: "Sarah Manager",
    email: "sarah.m@k-aviation.com",
    role: "Manager",
    department: "Management",
    lastLogin: "2026-03-10 10:15",
  },
];

// 🟩 권한 데이터
export const mockPermissions: Permission[] = [
  { id: "P001", name: "view_dashboard", description: "Access to dashboard", module: "Core" },
  { id: "P002", name: "manage_flights", description: "Create/Edit/Delete flight schedules", module: "Ops" },
  { id: "P003", name: "manage_reservations", description: "Access to charter reservations", module: "Sales" },
  { id: "P004", name: "manage_crew", description: "Manage crew profiles and documents", module: "HR" },
  { id: "P005", name: "manage_users", description: "Create/Edit system users", module: "Admin" },
  { id: "P006", name: "system_settings", description: "Edit global system configurations", module: "Admin" },
];

// 🟩 역할 데이터
export const mockRoles: Role[] = [
  {
    id: "R001",
    name: "Administrator",
    description: "Full system access",
    permissions: ["P001", "P002", "P003", "P004", "P005", "P006"],
  },
  {
    id: "R002",
    name: "Dispatcher",
    description: "Flight operations and scheduling",
    permissions: ["P001", "P002", "P003", "P004"],
  },
  {
    id: "R003",
    name: "Pilot",
    description: "View schedules and personal documents",
    permissions: ["P001", "P002"],
  },
  {
    id: "R004",
    name: "Viewer",
    description: "Read-only access to schedules",
    permissions: ["P001"],
  },
];

// 🟩 시스템 설정 데이터
export const mockSystemSettings: SystemSettings = {
  siteTitle: "ACROSS AIRDECK",
  maintenanceMode: false,
  allowPublicRegistration: false,
  defaultTimezone: "Asia/Seoul",
  dateFormat: "YYYY-MM-DD",
  notificationEmail: "notifications@k-aviation.com",
};

