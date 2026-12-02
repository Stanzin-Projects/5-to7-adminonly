import type {
  AppState,
  AttendanceRecord,
  Employee,
  Holiday,
  Leave,
  LeaveAdjustment,
  RosterEntry,
  Settings,
  StaffRecord,
} from "../types";
import { addDays, startOfWeek, timeToMinutes, todayISO, weekdayOf, minutesToTime } from "./date";
import { shiftHours } from "./engine";

const stamp = (offset: number, time = "09:30"): string => {
  const [h, m] = time.split(":").map(Number);
  const d = new Date(`${addDays(todayISO(), offset)}T00:00:00`);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};

export const HOLIDAYS_2026: Holiday[] = [
  { id: "h01", date: "2026-01-26", name: "Republic Day", paid: true },
  { id: "h02", date: "2026-03-04", name: "Holi", paid: true },
  { id: "h03", date: "2026-03-21", name: "Eid-ul-Fitr", paid: true },
  { id: "h04", date: "2026-04-03", name: "Good Friday", paid: true },
  { id: "h05", date: "2026-05-27", name: "Eid-ul-Zuha (Bakrid)", paid: true },
  { id: "h06", date: "2026-08-15", name: "Independence Day", paid: true },
  { id: "h07", date: "2026-10-02", name: "Mahatma Gandhi's Birthday", paid: true },
  { id: "h08", date: "2026-10-20", name: "Dussehra", paid: true },
  { id: "h09", date: "2026-11-08", name: "Diwali", paid: true },
  { id: "h10", date: "2026-11-24", name: "Guru Nanak's Birthday", paid: true },
  { id: "h11", date: "2026-12-25", name: "Christmas", paid: true },
  { id: "h12", date: "2027-01-26", name: "Republic Day", paid: true },
  { id: "h13", date: "2027-03-06", name: "Maha Shivaratri", paid: true },
  { id: "h14", date: "2027-03-10", name: "Eid-ul-Fitr", paid: true },
  { id: "h15", date: "2027-03-22", name: "Holi", paid: true },
  { id: "h16", date: "2027-03-26", name: "Good Friday", paid: true },
  { id: "h17", date: "2027-08-15", name: "Independence Day", paid: true },
  { id: "h18", date: "2027-10-02", name: "Mahatma Gandhi's Birthday", paid: true },
  { id: "h19", date: "2027-12-25", name: "Christmas", paid: true },
];

function baseSettings(): Settings {
  return {
    company: {
      name: "5to7 India",
      tagline: "Time to be free",
      address: "5to7 India, Ground Floor, 14 Brigade Road, Bengaluru 560001",
      phone: "+91 80 4123 5670",
      currency: "₹",
    },
    shifts: [
      { id: "sh-open", name: "Opening", start: "07:00", end: "16:00", breakMinutes: 60, tone: "brand", active: true },
      { id: "sh-mid", name: "Mid", start: "10:00", end: "19:00", breakMinutes: 45, tone: "blue", active: true },
      { id: "sh-close", name: "Closing", start: "13:00", end: "22:00", breakMinutes: 45, tone: "violet", active: true },
    ],
    leaveTypes: [
      { id: "CL", code: "CL", name: "Casual Leave", paid: true, deducts: true, entitlement: 5, tone: "blue", active: true },
      { id: "SL", code: "SL", name: "Sick Leave", paid: true, deducts: true, entitlement: 7, tone: "amber", active: true },
      { id: "EL", code: "EL", name: "Earned / Privilege Leave", paid: true, deducts: true, entitlement: 12, tone: "green", active: true },
      { id: "LWP", code: "LWP", name: "Unpaid Leave", paid: false, deducts: false, entitlement: 0, tone: "gray", active: true },
      { id: "EMERGENCY", code: "EMG", name: "Emergency Leave", paid: true, deducts: false, entitlement: 0, tone: "red", active: true },
      { id: "COMP_OFF", code: "CO", name: "Compensatory Off", paid: true, deducts: false, entitlement: 0, tone: "violet", active: true },
      { id: "WEEKLY_OFF", code: "WO", name: "Weekly Off", paid: true, deducts: false, entitlement: 0, tone: "gray", active: true },
    ],
    accrual: {
      mode: "Annual",
      note: "EL/PL: 1 day credited per 20 days worked. CL and SL are credited in full every January. Comp-off is credited for each public holiday worked.",
    },
    approval: { autoApprove: false, maxConsecutiveDays: 10, maxLeavesPerMonth: 4, allowNegative: false },
    workingDays: [0, 1, 2, 3, 4, 5, 6],
    weeklyOff: { maxOffPerDay: 3 },
    staffing: { minPerShift: 2, minPerDay: 6, maxDailyHours: 9, maxWeeklyHours: 52, lateGraceMinutes: 10 },
    breaks: { defaultMinutes: 45 },
    holidays: HOLIDAYS_2026,
    departments: ["Operations", "Bar", "Kitchen", "Service", "Admin"],
    designations: [
      "Store Manager",
      "Assistant Manager",
      "Head Barista",
      "Barista",
      "Sous Chef",
      "Commis Chef",
      "Front of House",
      "Server",
      "Steward",
      "Cashier",
      "Marketing & Events",
    ],
    employmentTypes: ["Full-time", "Part-time", "Contract", "Intern"],
    users: [
      {
        id: "u-admin",
        name: "5to7 Management",
        username: "admin",
        role: "Admin",
        passwordHash: "343b2c1f20ca25417b558c1ab4bfad58e1ff7a5ea512c94da412464cfb41b4ff",
        permissions: [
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
        ],
        active: true,
        createdAt: stamp(-420, "10:00"),
      },
      {
        id: "u-super",
        name: "Priya Nair",
        username: "priya",
        role: "Supervisor",
        passwordHash: "79cb57a1a51bbba0df5e9c822518324c17d25ff6b279e43e15c2c14f250ec4fa",
        permissions: [
          "employees.view",
          "leave.view",
          "leave.manage",
          "roster.manage",
          "attendance.manage",
          "reports.view",
        ],
        active: true,
        createdAt: stamp(-200, "11:00"),
      },
    ],
    backup: { auto: true, lastAt: stamp(0, "06:00") },
    reportFooter: "5to7 India — internal management report. Confidential.",
  };
}

function emp(
  id: string,
  code: string,
  name: string,
  designation: string,
  department: string,
  joinDate: string,
  employmentType: Employee["employmentType"],
  monthly: number,
  phone: string,
  weeklyOffDay: number | "rotating",
  emergency: { name: string; phone: string; relation: string },
  status: Employee["status"] = "Active"
): Employee {
  return {
    id,
    code,
    name,
    photo: null,
    phone,
    email: `${name.split(" ")[0].toLowerCase()}@5to7.in`,
    joinDate,
    designation,
    department,
    employmentType,
    salary: { monthly, note: "Paid on the 7th of every month" },
    emergency,
    status,
    archived: false,
    weeklyOffDay,
    address: "Bengaluru, Karnataka",
    createdAt: stamp(-400, "10:00"),
    updatedAt: stamp(-30, "10:00"),
  };
}

export function seedState(): AppState {
  const employees: Employee[] = [
    emp("e01", "5T7-001", "Aarav Mehta", "Store Manager", "Operations", "2022-04-11", "Full-time", 48000, "+91 98450 11221", 1, { name: "Kavita Mehta", phone: "+91 98450 11222", relation: "Spouse" }),
    emp("e02", "5T7-002", "Priya Nair", "Assistant Manager", "Operations", "2022-08-01", "Full-time", 38000, "+91 98450 22332", 2, { name: "Suresh Nair", phone: "+91 98450 22333", relation: "Father" }),
    emp("e03", "5T7-003", "Rohan Kulkarni", "Head Barista", "Bar", "2023-01-16", "Full-time", 28000, "+91 98450 33443", 3, { name: "Anita Kulkarni", phone: "+91 98450 33444", relation: "Mother" }),
    emp("e04", "5T7-004", "Sneha Iyer", "Barista", "Bar", "2023-06-05", "Full-time", 22000, "+91 98450 44554", 0, { name: "Ramesh Iyer", phone: "+91 98450 44555", relation: "Father" }),
    emp("e05", "5T7-005", "Imran Sheikh", "Barista", "Bar", "2024-02-19", "Full-time", 21000, "+91 98450 55665", 4, { name: "Shabana Sheikh", phone: "+91 98450 55666", relation: "Mother" }),
    emp("e06", "5T7-006", "Ananya Desai", "Sous Chef", "Kitchen", "2023-03-13", "Full-time", 32000, "+91 98450 66776", 1, { name: "Mihir Desai", phone: "+91 98450 66777", relation: "Spouse" }),
    emp("e07", "5T7-007", "Vikram Rana", "Commis Chef", "Kitchen", "2024-07-08", "Full-time", 19000, "+91 98450 77887", 2, { name: "Sunita Rana", phone: "+91 98450 77888", relation: "Mother" }),
    emp("e08", "5T7-008", "Meera Joshi", "Front of House", "Service", "2023-09-25", "Full-time", 20000, "+91 98450 88998", 3, { name: "Prakash Joshi", phone: "+91 98450 88999", relation: "Father" }),
    emp("e09", "5T7-009", "Kabir Shah", "Server", "Service", "2024-11-04", "Full-time", 18000, "+91 98450 99009", 4, { name: "Naina Shah", phone: "+91 98450 99010", relation: "Sister" }),
    emp("e10", "5T7-010", "Riya Sen", "Server", "Service", "2025-01-20", "Part-time", 18000, "+91 98450 10110", 0, { name: "Amit Sen", phone: "+91 98450 10111", relation: "Father" }),
    emp("e11", "5T7-011", "Daniel Fernandes", "Steward", "Service", "2025-06-02", "Full-time", 17000, "+91 98450 21120", "rotating", { name: "Maria Fernandes", phone: "+91 98450 21121", relation: "Mother" }),
    emp("e12", "5T7-012", "Tanya Bhat", "Cashier", "Service", "2025-08-18", "Full-time", 19500, "+91 98450 32130", 5, { name: "Rohit Bhat", phone: "+91 98450 32131", relation: "Spouse" }),
    emp("e13", "5T7-013", "Arjun Rao", "Commis Chef", "Kitchen", "2025-11-10", "Contract", 18500, "+91 98450 43140", 6, { name: "Lata Rao", phone: "+91 98450 43141", relation: "Mother" }),
    emp("e14", "5T7-014", "Neha Gupta", "Marketing & Events", "Admin", "2024-05-06", "Full-time", 30000, "+91 98450 54150", 6, { name: "Vivek Gupta", phone: "+91 98450 54151", relation: "Spouse" }),
    emp("e15", "5T7-015", "Farhan Ali", "Steward", "Service", "2023-11-20", "Full-time", 17000, "+91 98450 65160", 2, { name: "Rukhsana Ali", phone: "+91 98450 65161", relation: "Mother" }, "Terminated"),
  ];

  const today = todayISO();
  const roster: RosterEntry[] = [];
  const attendance: AttendanceRecord[] = [];
  const active = employees.filter((e) => e.status === "Active");
  const shiftIds = ["sh-open", "sh-mid", "sh-close"];

  for (let offset = -21; offset <= 14; offset++) {
    const date = addDays(today, offset);
    const weekIndex = Math.floor(offset / 7);
    active.forEach((e, i) => {
      const offDay = e.weeklyOffDay === "rotating" ? (weekdayOf(date) + 3) % 7 : e.weeklyOffDay;
      if (weekdayOf(date) === offDay) {
        if (e.weeklyOffDay === "rotating") {
          roster.push({ id: `r_${e.id}_${date}_off`, employeeId: e.id, date, shiftId: null, isWeeklyOff: true });
        }
        return;
      }
      const idx = (i + weekIndex + 3) % 3;
      roster.push({
        id: `r_${e.id}_${date}`,
        employeeId: e.id,
        date,
        shiftId: shiftIds[idx],
        isWeeklyOff: false,
      });
    });
  }

  const leavePlan: Array<{
    employeeId: string;
    typeId: string;
    from: number;
    to: number;
    status: Leave["status"];
    reason: string;
    requestedOn: number;
    halfDay?: boolean;
    halfDaySession?: Leave["halfDaySession"];
    emergency?: boolean;
    decisionNote?: string;
  }> = [
    { employeeId: "e04", typeId: "CL", from: 2, to: 3, status: "Approved", reason: "Family function at home town", requestedOn: -4 },
    { employeeId: "e05", typeId: "SL", from: -1, to: 0, status: "Approved", reason: "Viral fever, doctor advised rest", requestedOn: -2 },
    { employeeId: "e09", typeId: "EL", from: 7, to: 9, status: "Approved", reason: "Travel to hometown for a wedding", requestedOn: -6 },
    { employeeId: "e10", typeId: "CL", from: 4, to: 5, status: "Pending", reason: "Sister's wedding", requestedOn: -1 },
    { employeeId: "e11", typeId: "CL", from: 1, to: 1, status: "Pending", reason: "Bank work", requestedOn: 0, halfDay: true, halfDaySession: "Second half" },
    { employeeId: "e08", typeId: "EL", from: 10, to: 12, status: "Pending", reason: "Family holiday", requestedOn: -2 },
    { employeeId: "e07", typeId: "CL", from: -5, to: -5, status: "Rejected", reason: "Personal errand", requestedOn: -7, decisionNote: "Closing shift already short-staffed that day." },
    { employeeId: "e12", typeId: "EMERGENCY", from: -3, to: -3, status: "Approved", reason: "Family emergency at home", requestedOn: -3, emergency: true },
    { employeeId: "e06", typeId: "COMP_OFF", from: -6, to: -6, status: "Approved", reason: "Worked the Diwali service", requestedOn: -8 },
    { employeeId: "e13", typeId: "LWP", from: -8, to: -7, status: "Approved", reason: "Unpaid leave requested during relocation", requestedOn: -10 },
    { employeeId: "e03", typeId: "CL", from: -12, to: -11, status: "Approved", reason: "Personal work", requestedOn: -14 },
    { employeeId: "e02", typeId: "SL", from: -16, to: -15, status: "Approved", reason: "Migraine", requestedOn: -16 },
    { employeeId: "e01", typeId: "EL", from: 16, to: 18, status: "Approved", reason: "Annual family trip", requestedOn: -9 },
  ];

  const leaves: Leave[] = leavePlan.map((l, i) => ({
    id: `lv_${i + 1}`,
    employeeId: l.employeeId,
    typeId: l.typeId,
    from: addDays(today, l.from),
    to: addDays(today, l.to),
    halfDay: !!l.halfDay,
    halfDaySession: l.halfDaySession,
    reason: l.reason,
    requestedOn: addDays(today, l.requestedOn),
    emergency: !!l.emergency,
    status: l.status,
    decidedOn: l.status === "Pending" ? undefined : stamp(Math.max(l.requestedOn, -1), "17:20"),
    decidedBy: l.status === "Pending" ? undefined : "5to7 Management",
    decisionNote: l.decisionNote,
    createdAt: stamp(l.requestedOn, "09:10"),
    updatedAt: stamp(Math.max(l.requestedOn, -1), "17:20"),
    history: [
      { at: stamp(l.requestedOn, "09:10"), by: "5to7 Management", action: "Request recorded" },
      ...(l.status === "Pending"
        ? []
        : [
            {
              at: stamp(Math.max(l.requestedOn, -1), "17:20"),
              by: "5to7 Management",
              action: `Marked ${l.status}`,
              note: l.decisionNote,
            },
          ]),
    ],
  }));

  const adjustments: LeaveAdjustment[] = [
    { id: "adj_1", employeeId: "e01", typeId: "EL", days: 2, reason: "Carry-forward from 2025 balance", at: stamp(-40, "12:00"), by: "5to7 Management" },
    { id: "adj_2", employeeId: "e05", typeId: "CL", days: -1, reason: "Late arrival deduction as per policy", at: stamp(-18, "16:00"), by: "5to7 Management" },
    { id: "adj_3", employeeId: "e12", typeId: "COMP_OFF", days: 1, reason: "Comp-off credited for Republic Day service", at: stamp(-10, "11:15"), by: "5to7 Management" },
    { id: "adj_4", employeeId: "e02", typeId: "SL", days: 1, reason: "Medical certificate verified, extra sick day approved", at: stamp(-25, "10:40"), by: "5to7 Management" },
  ];

  const leaveByEmpDate = new Set<string>();
  for (const l of leaves) {
    if (l.status !== "Approved") continue;
    for (let d = l.from; d <= l.to; d = addDays(d, 1)) leaveByEmpDate.add(`${l.employeeId}|${d}`);
  }

  const isOffDay = (e: Employee, date: string) => {
    const off = e.weeklyOffDay === "rotating" ? (weekdayOf(date) + 3) % 7 : e.weeklyOffDay;
    return weekdayOf(date) === off;
  };

  for (let offset = -21; offset <= 0; offset++) {
    const date = addDays(today, offset);
    active.forEach((e, i) => {
      if (isOffDay(e, date) || leaveByEmpDate.has(`${e.id}|${date}`)) return;
      const entry = roster.find((r) => r.employeeId === e.id && r.date === date && r.shiftId);
      if (!entry) return;
      const shift = baseSettings().shifts.find((s) => s.id === entry.shiftId)!;
      const start = timeToMinutes(shift.start);
      const end = start + Math.round(shiftHours(shift) * 60) + shift.breakMinutes;
      const seed = (offset + i * 7 + 40) % 100;
      if (seed < 4) {
        attendance.push({
          id: `at_${e.id}_${date}`,
          employeeId: e.id,
          date,
          status: "Absent",
          checkIn: "",
          checkOut: "",
          note: "No show — not informed",
          corrections: [],
          updatedAt: stamp(offset, "10:00"),
          updatedBy: "5to7 Management",
        });
        return;
      }
      const lateDelta = seed % 11 === 0 ? 12 + (seed % 20) : -4 + (seed % 5);
      const outDelta = seed % 9 === 0 ? -(10 + (seed % 25)) : seed % 5;
      const inMin = start + lateDelta;
      let outMin = end + outDelta;
      const isToday = offset === 0;
      const stillOnDuty = isToday && inMin < 1440;
      if (isToday && end > start + 300) {
        // today: keep later shifts on duty
        const now = new Date().getHours() * 60 + new Date().getMinutes();
        if (now < end) {
          attendance.push({
            id: `at_${e.id}_${date}`,
            employeeId: e.id,
            date,
            status: "Present",
            checkIn: minutesToTime(inMin),
            checkOut: "",
            note: "",
            corrections: [],
            updatedAt: stamp(offset, minutesToTime(inMin)),
            updatedBy: "5to7 Management",
          });
          return;
        }
        outMin = Math.min(end + outDelta, now);
      }
      if (!stillOnDuty && outMin <= inMin) outMin = inMin + 60;
      attendance.push({
        id: `at_${e.id}_${date}`,
        employeeId: e.id,
        date,
        status: "Present",
        checkIn: minutesToTime(inMin),
        checkOut: minutesToTime(outMin),
        note: lateDelta > 10 ? "Informed about traffic delay" : "",
        corrections: [],
        updatedAt: stamp(offset, minutesToTime(outMin)),
        updatedBy: "5to7 Management",
      });
    });
  }

  const records: StaffRecord[] = [
    { id: "sr_1", employeeId: "e01", kind: "Performance Review", title: "Quarterly review — Q3 FY26", date: addDays(today, -42), detail: "Exceeded the bar revenue target by 12%. Strong team retention. Focus next quarter: reduce opening-shift overtime.", severity: "Positive", createdAt: stamp(-42), createdBy: "5to7 Management" },
    { id: "sr_2", employeeId: "e01", kind: "Note", title: "Handled Diwali weekend independently", date: addDays(today, -19), detail: "Ran three days of festival service while the owners were travelling. No escalations, stock counts matched.", severity: "Positive", createdAt: stamp(-19), createdBy: "5to7 Management" },
    { id: "sr_3", employeeId: "e03", kind: "Appreciation", title: "Best customer feedback score — October", date: addDays(today, -33), detail: "Named in 14 Google reviews for coffee quality and warmth.", severity: "Positive", createdAt: stamp(-33), createdBy: "5to7 Management" },
    { id: "sr_4", employeeId: "e05", kind: "Warning", title: "Repeated late arrivals", date: addDays(today, -12), detail: "Fourth late mark in 30 days. Verbal warning issued; written warning on file. Attendance to be reviewed monthly.", severity: "Serious", createdAt: stamp(-12), createdBy: "5to7 Management" },
    { id: "sr_5", employeeId: "e05", kind: "Attendance Issue", title: "Late marks — November", date: addDays(today, -5), detail: "Two late arrivals this month. Counselled on shift start time; grace period is 10 minutes.", severity: "Neutral", createdAt: stamp(-5), createdBy: "5to7 Management" },
    { id: "sr_6", employeeId: "e07", kind: "Training", title: "Food safety & hygiene refresher", date: addDays(today, -20), detail: "Completed the FSSAI refresher module and kitchen audit walkthrough. Score 88%.", severity: "Positive", createdAt: stamp(-20), createdBy: "5to7 Management" },
    { id: "sr_7", employeeId: "e09", kind: "Disciplinary", title: "Mobile phone on the service floor", date: addDays(today, -27), detail: "Seen using a phone during peak service. Counselling recorded; policy re-briefed to the whole service team.", severity: "Serious", createdAt: stamp(-27), createdBy: "5to7 Management" },
    { id: "sr_8", employeeId: "e02", kind: "Document", title: "Appointment letter", date: addDays(today, -120), detail: "Signed appointment letter and role scope on file.", severity: "Neutral", documentName: "priya-nair-appointment-letter.pdf", createdAt: stamp(-120), createdBy: "5to7 Management" },
    { id: "sr_9", employeeId: "e04", kind: "Training", title: "Latte art level 2", date: addDays(today, -55), detail: "Completed pour technique assessment. Cleared for solo bar shifts.", severity: "Positive", createdAt: stamp(-55), createdBy: "5to7 Management" },
    { id: "sr_10", employeeId: "e10", kind: "Appreciation", title: "Covered three closing shifts in one week", date: addDays(today, -8), detail: "Volunteered to cover short-staffed closing shifts. Customer handover notes were thorough.", severity: "Positive", createdAt: stamp(-8), createdBy: "5to7 Management" },
    { id: "sr_11", employeeId: "e13", kind: "Training", title: "Espresso calibration onboarding", date: addDays(today, -11), detail: "Induction completed: grinder calibration, recipe cards, hygiene checklist.", severity: "Neutral", createdAt: stamp(-11), createdBy: "5to7 Management" },
    { id: "sr_12", employeeId: "e12", kind: "Document", title: "Aadhaar & PAN verification", date: addDays(today, -70), detail: "Identity documents verified and stored in the employee file.", severity: "Neutral", documentName: "tanya-bhat-id-verification.pdf", createdAt: stamp(-70), createdBy: "5to7 Management" },
    { id: "sr_13", employeeId: "e06", kind: "Performance Review", title: "Kitchen probation review", date: addDays(today, -60), detail: "Cleared probation. Strong on prep planning; needs support on wastage tracking.", severity: "Positive", createdAt: stamp(-60), createdBy: "5to7 Management" },
  ];

  const settings = baseSettings();
  const weekStart = startOfWeek(today);

  return {
    version: 1,
    employees,
    leaves,
    adjustments,
    roster,
    attendance,
    records,
    audit: [
      { id: "au_1", at: stamp(-1, "18:40"), by: "5to7 Management", action: "Leave approved", entity: "Leave", entityId: "lv_3", detail: "Kabir Shah — EL, 3 days" },
      { id: "au_2", at: stamp(-2, "11:05"), by: "5to7 Management", action: "Roster published", entity: "Roster", entityId: weekStart, detail: `Week of ${weekStart} published` },
      { id: "au_3", at: stamp(-2, "10:20"), by: "Priya Nair", action: "Attendance corrected", entity: "Attendance", entityId: "at_e05", detail: "Imran Sheikh — check-in 07:18 → 07:08" },
      { id: "au_4", at: stamp(-3, "09:15"), by: "5to7 Management", action: "Employee updated", entity: "Employee", entityId: "e13", detail: "Arjun Rao — contract extended" },
      { id: "au_5", at: stamp(-5, "16:30"), by: "5to7 Management", action: "Leave rejected", entity: "Leave", entityId: "lv_7", detail: "Vikram Rana — CL, 1 day" },
    ],
    settings,
    rosterMeta: {
      publishedWeeks: [weekStart],
      lockedWeeks: [addDays(weekStart, -7)],
    },
  };
}
