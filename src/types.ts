export type EmployeeStatus = "Active" | "Inactive" | "Terminated";
export type EmploymentType = "Full-time" | "Part-time" | "Contract" | "Intern";
export type Role = "Admin" | "Supervisor";

export type Permission =
  | "employees.view"
  | "employees.edit"
  | "salary.view"
  | "leave.view"
  | "leave.manage"
  | "roster.manage"
  | "attendance.manage"
  | "records.view"
  | "reports.view"
  | "settings.manage"
  | "audit.view";

export const ALL_PERMISSIONS: Permission[] = [
  "employees.view",
  "employees.edit",
  "salary.view",
  "leave.view",
  "leave.manage",
  "roster.manage",
  "attendance.manage",
  "records.view",
  "reports.view",
  "settings.manage",
  "audit.view",
];

export const PERMISSION_LABELS: Record<Permission, string> = {
  "employees.view": "View employee directory",
  "employees.edit": "Add / edit / archive employees",
  "salary.view": "View salary details",
  "leave.view": "View leave records & balances",
  "leave.manage": "Record, approve and cancel leave",
  "roster.manage": "Build, publish and lock rosters",
  "attendance.manage": "Record and correct attendance",
  "records.view": "View staff history & documents",
  "reports.view": "Generate and export reports",
  "settings.manage": "Change management settings",
  "audit.view": "View the audit log",
};

export type ShiftTone = "brand" | "blue" | "violet" | "green" | "amber" | "slate";

export interface Shift {
  id: string;
  name: string;
  start: string; // HH:MM 24h
  end: string; // HH:MM 24h (may be earlier than start for overnight)
  breakMinutes: number;
  tone: ShiftTone;
  active: boolean;
}

export interface LeaveType {
  id: string;
  code: string;
  name: string;
  paid: boolean;
  deducts: boolean;
  entitlement: number;
  tone: string;
  active: boolean;
}

export interface Employee {
  id: string;
  code: string;
  name: string;
  photo?: string | null;
  phone: string;
  email?: string;
  joinDate: string;
  designation: string;
  department: string;
  employmentType: EmploymentType;
  salary: { monthly: number; note?: string };
  emergency: { name: string; phone: string; relation: string };
  status: EmployeeStatus;
  archived: boolean;
  weeklyOffDay: number | "rotating";
  address?: string;
  createdAt: string;
  updatedAt: string;
}

export type LeaveStatus = "Pending" | "Approved" | "Rejected" | "Cancelled";

export interface LeaveEvent {
  at: string;
  by: string;
  action: string;
  note?: string;
}

export interface Leave {
  id: string;
  employeeId: string;
  typeId: string;
  from: string;
  to: string;
  halfDay: boolean;
  halfDaySession?: "First half" | "Second half";
  reason: string;
  requestedOn: string;
  emergency: boolean;
  status: LeaveStatus;
  decidedOn?: string;
  decidedBy?: string;
  decisionNote?: string;
  createdAt: string;
  updatedAt: string;
  history: LeaveEvent[];
}

export interface LeaveAdjustment {
  id: string;
  employeeId: string;
  typeId: string;
  days: number;
  reason: string;
  at: string;
  by: string;
}

export interface RosterEntry {
  id: string;
  employeeId: string;
  date: string;
  shiftId: string | null;
  isWeeklyOff: boolean;
  breakMinutes?: number;
  note?: string;
}

export type AttendanceStatus =
  | "Present"
  | "Absent"
  | "Half Day"
  | "Leave"
  | "Weekly Off"
  | "Holiday";

export interface Correction {
  at: string;
  by: string;
  field: string;
  from: string;
  to: string;
  reason: string;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string;
  status: AttendanceStatus;
  checkIn: string;
  checkOut: string;
  note: string;
  corrections: Correction[];
  updatedAt: string;
  updatedBy: string;
}

export type RecordKind =
  | "Training"
  | "Performance Review"
  | "Appreciation"
  | "Warning"
  | "Disciplinary"
  | "Attendance Issue"
  | "Note"
  | "Document";

export interface StaffRecord {
  id: string;
  employeeId: string;
  kind: RecordKind;
  title: string;
  date: string;
  detail: string;
  severity: "Positive" | "Neutral" | "Serious";
  documentName?: string;
  createdAt: string;
  createdBy: string;
}

export interface Holiday {
  id: string;
  date: string;
  name: string;
  paid: boolean;
}

export interface AuditEntry {
  id: string;
  at: string;
  by: string;
  action: string;
  entity: string;
  entityId?: string;
  detail: string;
}

export interface User {
  id: string;
  name: string;
  username: string;
  role: Role;
  passwordHash: string;
  permissions: Permission[];
  active: boolean;
  createdAt: string;
  lastLogin?: string;
}

export interface Settings {
  company: {
    name: string;
    tagline: string;
    address: string;
    phone: string;
    currency: string;
  };
  shifts: Shift[];
  leaveTypes: LeaveType[];
  accrual: { mode: "Annual" | "Monthly"; note: string };
  approval: {
    autoApprove: boolean;
    maxConsecutiveDays: number;
    maxLeavesPerMonth: number;
    allowNegative: boolean;
  };
  workingDays: number[];
  weeklyOff: { maxOffPerDay: number };
  staffing: {
    minPerShift: number;
    minPerDay: number;
    maxDailyHours: number;
    maxWeeklyHours: number;
    lateGraceMinutes: number;
  };
  breaks: { defaultMinutes: number };
  holidays: Holiday[];
  departments: string[];
  designations: string[];
  employmentTypes: EmploymentType[];
  users: User[];
  backup: { auto: boolean; lastAt?: string };
  reportFooter: string;
}

export interface RosterMeta {
  publishedWeeks: string[];
  lockedWeeks: string[];
}

export interface AppState {
  version: number;
  employees: Employee[];
  leaves: Leave[];
  adjustments: LeaveAdjustment[];
  roster: RosterEntry[];
  attendance: AttendanceRecord[];
  records: StaffRecord[];
  audit: AuditEntry[];
  settings: Settings;
  rosterMeta: RosterMeta;
}

export interface Session {
  userId: string;
  name: string;
  role: Role;
  permissions: Permission[];
  exp: number;
}

export type DayKind = "Holiday" | "Leave" | "Half Day" | "Weekly Off" | "Shift" | "Unassigned";

export interface DayInfo {
  date: string;
  kind: DayKind;
  shiftIds: string[];
  leaves: Leave[];
  holiday?: Holiday;
  weeklyOff: boolean;
  entries: RosterEntry[];
}

export type ConflictType =
  | "leave-clash"
  | "overlap"
  | "excess-hours"
  | "missing-off"
  | "understaffed"
  | "off-limit";

export interface Conflict {
  id: string;
  type: ConflictType;
  severity: "high" | "medium" | "low";
  date?: string;
  employeeId?: string;
  message: string;
}
