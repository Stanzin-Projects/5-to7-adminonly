import type {
  AppState,
  AttendanceRecord,
  Conflict,
  DayInfo,
  Employee,
  Holiday,
  Leave,
  LeaveType,
  RosterEntry,
  Shift,
} from "../types";
import {
  addDays,
  eachDay,
  endOfMonth,
  fmtRange,
  fmtShort,
  nowMinutes,
  startOfMonth,
  startOfWeek,
  timeToMinutes,
  todayISO,
  weekdayOf,
} from "./date";

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/* ------------------------------------------------------------------ */
/* Lookups                                                            */
/* ------------------------------------------------------------------ */

export function activeEmployees(state: AppState): Employee[] {
  return state.employees.filter((e) => !e.archived && e.status === "Active");
}

export function allEmployees(state: AppState): Employee[] {
  return state.employees.filter((e) => !e.archived);
}

export function archivedEmployees(state: AppState): Employee[] {
  return state.employees.filter((e) => e.archived);
}

export function employeeById(state: AppState, id: string): Employee | undefined {
  return state.employees.find((e) => e.id === id);
}

export function getShift(state: AppState, id?: string | null): Shift | undefined {
  if (!id) return undefined;
  return state.settings.shifts.find((s) => s.id === id);
}

export function leaveType(state: AppState, id: string): LeaveType | undefined {
  return state.settings.leaveTypes.find((t) => t.id === id);
}

export function leaveTypeLabel(state: AppState, id: string): string {
  const t = leaveType(state, id);
  return t ? t.code : id;
}

export function shiftMinutes(shift: Shift): number {
  const start = timeToMinutes(shift.start);
  let end = timeToMinutes(shift.end);
  if (end <= start) end += 1440;
  return end - start;
}

export function shiftHours(shift: Shift): number {
  return Math.max(0, (shiftMinutes(shift) - (shift.breakMinutes || 0)) / 60);
}

export function shiftLabel(shift: Shift): string {
  return `${shift.start} – ${shift.end}`;
}

/* ------------------------------------------------------------------ */
/* Calendar facts                                                     */
/* ------------------------------------------------------------------ */

export function holidayFor(state: AppState, date: string): Holiday | undefined {
  return state.settings.holidays.find((h) => h.date === date);
}

export function entriesFor(state: AppState, employeeId: string, date: string): RosterEntry[] {
  return state.roster.filter((r) => r.employeeId === employeeId && r.date === date);
}

export function isWeeklyOff(state: AppState, employeeId: string, date: string): boolean {
  const entries = entriesFor(state, employeeId, date);
  if (entries.some((e) => e.isWeeklyOff)) return true;
  if (entries.some((e) => e.shiftId)) return false;
  const emp = employeeById(state, employeeId);
  if (!emp) return false;
  if (emp.weeklyOffDay === "rotating") return false;
  return weekdayOf(date) === emp.weeklyOffDay;
}

export function approvedLeavesOn(state: AppState, employeeId: string, date: string): Leave[] {
  return state.leaves.filter(
    (l) => l.employeeId === employeeId && l.status === "Approved" && date >= l.from && date <= l.to
  );
}

/** Dates actually charged against a leave balance (weekly offs and holidays are free). */
export function leaveDates(state: AppState, leave: Leave): string[] {
  if (!leave.from) return [];
  if (leave.halfDay) {
    if (isWeeklyOff(state, leave.employeeId, leave.from)) return [];
    if (holidayFor(state, leave.from)) return [];
    return [leave.from];
  }
  return eachDay(leave.from, leave.to).filter(
    (d) => !isWeeklyOff(state, leave.employeeId, d) && !holidayFor(state, d)
  );
}

export function leaveDays(state: AppState, leave: Leave): number {
  const dates = leaveDates(state, leave);
  return leave.halfDay ? (dates.length ? 0.5 : 0) : dates.length;
}

export function leaveCalendarDays(leave: Leave): number {
  if (!leave.from || !leave.to) return 0;
  if (leave.halfDay) return 0.5;
  return eachDay(leave.from, leave.to).length;
}

export function dayInfo(state: AppState, employeeId: string, date: string): DayInfo {
  const entries = entriesFor(state, employeeId, date);
  const shiftIds = entries.filter((e) => e.shiftId).map((e) => e.shiftId as string);
  const weeklyOff = isWeeklyOff(state, employeeId, date);
  const holiday = holidayFor(state, date);
  const leaves = approvedLeavesOn(state, employeeId, date);

  let kind: DayInfo["kind"] = "Unassigned";
  if (leaves.length) {
    kind = leaves.some((l) => l.halfDay) && shiftIds.length ? "Half Day" : "Leave";
  } else if (holiday) {
    kind = "Holiday";
  } else if (weeklyOff) {
    kind = "Weekly Off";
  } else if (shiftIds.length) {
    kind = "Shift";
  }

  return { date, kind, shiftIds, leaves, holiday, weeklyOff, entries };
}

export function dayShiftHours(state: AppState, employeeId: string, date: string): number {
  return entriesFor(state, employeeId, date)
    .filter((e) => e.shiftId)
    .reduce((sum, e) => sum + shiftHours(getShift(state, e.shiftId) as Shift), 0);
}

/* ------------------------------------------------------------------ */
/* Leave balances                                                     */
/* ------------------------------------------------------------------ */

export interface Balance {
  typeId: string;
  entitlement: number;
  used: number;
  adjusted: number;
  balance: number;
}

export function balanceFor(state: AppState, employeeId: string, typeId: string): Balance {
  const type = leaveType(state, typeId);
  const entitlement = type && type.deducts ? type.entitlement : 0;
  const used = state.leaves
    .filter((l) => l.employeeId === employeeId && l.typeId === typeId && l.status === "Approved")
    .reduce((sum, l) => sum + leaveDays(state, l), 0);
  const adjusted = state.adjustments
    .filter((a) => a.employeeId === employeeId && a.typeId === typeId)
    .reduce((sum, a) => sum + a.days, 0);
  return { typeId, entitlement, used, adjusted, balance: entitlement + adjusted - used };
}

export function balancesFor(state: AppState, employeeId: string): Balance[] {
  return state.settings.leaveTypes
    .filter((t) => t.active)
    .map((t) => balanceFor(state, employeeId, t.id));
}

export interface LedgerRow {
  at: string;
  label: string;
  days: number;
  kind: "entitlement" | "leave" | "adjustment";
  balance?: number;
}

export function leaveLedger(state: AppState, employeeId: string, typeId: string): LedgerRow[] {
  const type = leaveType(state, typeId);
  if (!type) return [];
  const rows: LedgerRow[] = [];
  if (type.deducts) {
    rows.push({
      at: `${todayISO().slice(0, 4)}-01-01`,
      label: `Annual entitlement — ${type.name}`,
      days: type.entitlement,
      kind: "entitlement",
    });
  }
  for (const a of state.adjustments.filter((a) => a.employeeId === employeeId && a.typeId === typeId)) {
    rows.push({ at: a.at, label: a.reason, days: a.days, kind: "adjustment" });
  }
  for (const l of state.leaves.filter(
    (l) => l.employeeId === employeeId && l.typeId === typeId && l.status === "Approved"
  )) {
    rows.push({
      at: l.from,
      label: `${fmtRange(l.from, l.to)}${l.halfDay ? " (half day)" : ""} — ${l.reason || "No reason recorded"}`,
      days: -leaveDays(state, l),
      kind: "leave",
    });
  }
  rows.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
  let running = 0;
  return rows.map((r) => {
    running += r.days;
    return { ...r, balance: running };
  });
}

export function hasLeaveOverlap(
  state: AppState,
  employeeId: string,
  from: string,
  to: string,
  excludeId?: string
): Leave | undefined {
  return state.leaves.find(
    (l) =>
      l.id !== excludeId &&
      l.employeeId === employeeId &&
      (l.status === "Approved" || l.status === "Pending") &&
      from <= l.to &&
      to >= l.from
  );
}

export function upcomingLeaves(state: AppState, from: string, days = 14): Leave[] {
  const until = addDays(from, days);
  return state.leaves
    .filter((l) => l.status === "Approved" && l.from >= from && l.from <= until)
    .sort((a, b) => (a.from < b.from ? -1 : 1));
}

/* ------------------------------------------------------------------ */
/* Attendance                                                         */
/* ------------------------------------------------------------------ */

export function attendanceFor(state: AppState, employeeId: string, date: string): AttendanceRecord | undefined {
  return state.attendance.find((a) => a.employeeId === employeeId && a.date === date);
}

export interface AttendanceMetrics {
  shift?: Shift;
  scheduledHours: number;
  workedHours: number | null;
  lateMinutes: number;
  earlyMinutes: number;
  overtimeHours: number;
}

export function attendanceMetrics(state: AppState, record: AttendanceRecord): AttendanceMetrics {
  const entries = entriesFor(state, record.employeeId, record.date).filter((e) => e.shiftId);
  const shift = getShift(state, entries[0]?.shiftId);
  const scheduledHours = shift ? shiftHours(shift) : 0;
  if (!record.checkIn || !record.checkOut || !shift) {
    return { shift, scheduledHours, workedHours: null, lateMinutes: 0, earlyMinutes: 0, overtimeHours: 0 };
  }
  const inM = timeToMinutes(record.checkIn);
  let outM = timeToMinutes(record.checkOut);
  if (outM <= inM) outM += 1440;
  const breakM = shift.breakMinutes || 0;
  const worked = Math.max(0, (outM - inM - breakM) / 60);
  const shiftStart = timeToMinutes(shift.start);
  const shiftEnd = shiftStart + shiftMinutes(shift);
  const grace = state.settings.staffing.lateGraceMinutes;
  const lateMinutes = Math.max(0, inM - shiftStart - grace);
  const earlyMinutes = Math.max(0, shiftEnd - breakM - outM);
  const overtimeHours = Math.max(0, worked - scheduledHours);
  return { shift, scheduledHours, workedHours: worked, lateMinutes, earlyMinutes, overtimeHours };
}

export function isLate(state: AppState, record: AttendanceRecord): boolean {
  return attendanceMetrics(state, record).lateMinutes > 0;
}

/* ------------------------------------------------------------------ */
/* Staffing conflicts                                                 */
/* ------------------------------------------------------------------ */

function shiftRanges(shift: Shift): [number, number] {
  const start = timeToMinutes(shift.start);
  return [start, start + shiftMinutes(shift)];
}

function rangesOverlap(a: Shift, b: Shift): boolean {
  const [a1, a2] = shiftRanges(a);
  const [b1, b2] = shiftRanges(b);
  return a1 < b2 && b1 < a2;
}

export function rosterConflicts(state: AppState, from: string, to: string): Conflict[] {
  const out: Conflict[] = [];
  const dates = eachDay(from, to);
  const emps = activeEmployees(state);
  if (!emps.length) return out;
  const { minPerShift, minPerDay, maxDailyHours, maxWeeklyHours } = state.settings.staffing;
  const maxOff = state.settings.weeklyOff.maxOffPerDay;

  for (const date of dates) {
    const holiday = holidayFor(state, date);
    let offCount = 0;
    let scheduledCount = 0;

    for (const emp of emps) {
      const entries = entriesFor(state, emp.id, date);
      const shiftEntries = entries.filter((e) => e.shiftId);
      if (isWeeklyOff(state, emp.id, date)) offCount++;
      if (!shiftEntries.length) continue;
      scheduledCount++;

      const leaves = approvedLeavesOn(state, emp.id, date);
      if (leaves.length) {
        out.push({
          id: `lc_${emp.id}_${date}`,
          type: "leave-clash",
          severity: "high",
          date,
          employeeId: emp.id,
          message: `${emp.name} is rostered while on approved ${leaveTypeLabel(state, leaves[0].typeId)} leave`,
        });
      }

      const shifts = shiftEntries.map((e) => getShift(state, e.shiftId)).filter(Boolean) as Shift[];
      for (let i = 0; i < shifts.length; i++) {
        for (let j = i + 1; j < shifts.length; j++) {
          if (rangesOverlap(shifts[i], shifts[j])) {
            out.push({
              id: `ov_${emp.id}_${date}`,
              type: "overlap",
              severity: "high",
              date,
              employeeId: emp.id,
              message: `${emp.name} has overlapping shifts (${shifts[i].name} & ${shifts[j].name})`,
            });
          }
        }
      }

      const hours = shifts.reduce((s, sh) => s + shiftHours(sh), 0);
      if (hours > maxDailyHours) {
        out.push({
          id: `dh_${emp.id}_${date}`,
          type: "excess-hours",
          severity: "medium",
          date,
          employeeId: emp.id,
          message: `${emp.name} is rostered ${hours.toFixed(1)}h on ${fmtShort(date)} (limit ${maxDailyHours}h)`,
        });
      }
    }

    if (!holiday) {
      if (scheduledCount < minPerDay) {
        out.push({
          id: `ud_${date}`,
          type: "understaffed",
          severity: scheduledCount === 0 ? "high" : "medium",
          date,
          message: `Only ${scheduledCount} of ${minPerDay} required staff rostered on ${fmtShort(date)}`,
        });
      }
      for (const shift of state.settings.shifts.filter((s) => s.active)) {
        const count = emps.filter((e) =>
          entriesFor(state, e.id, date).some((en) => en.shiftId === shift.id)
        ).length;
        if (count < minPerShift) {
          out.push({
            id: `us_${shift.id}_${date}`,
            type: "understaffed",
            severity: "low",
            date,
            message: `${shift.name} on ${fmtShort(date)} has ${count} of ${minPerShift} required`,
          });
        }
      }
    }

    if (offCount > maxOff) {
      out.push({
        id: `ol_${date}`,
        type: "off-limit",
        severity: "medium",
        date,
        message: `${offCount} staff have a weekly off on ${fmtShort(date)} (max ${maxOff})`,
      });
    }
  }

  const weeks = Array.from(new Set(dates.map((d) => startOfWeek(d))));
  for (const ws of weeks) {
    const weekDates = eachDay(ws, addDays(ws, 6));
    for (const emp of emps) {
      let hours = 0;
      let hasOff = false;
      for (const d of weekDates) {
        if (isWeeklyOff(state, emp.id, d)) hasOff = true;
        hours += dayShiftHours(state, emp.id, d);
      }
      if (hours > maxWeeklyHours) {
        out.push({
          id: `wh_${emp.id}_${ws}`,
          type: "excess-hours",
          severity: "medium",
          date: ws,
          employeeId: emp.id,
          message: `${emp.name} is rostered ${hours.toFixed(1)}h this week (limit ${maxWeeklyHours}h)`,
        });
      }
      if (!hasOff) {
        out.push({
          id: `mo_${emp.id}_${ws}`,
          type: "missing-off",
          severity: "low",
          date: ws,
          employeeId: emp.id,
          message: `${emp.name} has no weekly off in the week of ${fmtShort(ws)}`,
        });
      }
    }
  }

  const severityRank = { high: 0, medium: 1, low: 2 } as const;
  return out.sort((a, b) => {
    if (a.date && b.date && a.date !== b.date) return a.date < b.date ? -1 : 1;
    return severityRank[a.severity] - severityRank[b.severity];
  });
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                          */
/* ------------------------------------------------------------------ */

export interface DashboardData {
  date: string;
  totalActive: number;
  working: Employee[];
  weeklyOff: Employee[];
  onLeave: { employee: Employee; leave: Leave }[];
  absent: Employee[];
  onDuty: { employee: Employee; record: AttendanceRecord }[];
  unrostered: Employee[];
  pending: Leave[];
  upcoming: Leave[];
  shiftGroups: { shift: Shift; employees: Employee[] }[];
  conflicts: Conflict[];
  weekConflicts: Conflict[];
  holiday?: Holiday;
  attendanceMarked: number;
  scheduledToday: number;
}

export function dashboard(state: AppState, date: string): DashboardData {
  const emps = activeEmployees(state);
  const working: Employee[] = [];
  const weeklyOff: Employee[] = [];
  const onLeave: { employee: Employee; leave: Leave }[] = [];
  const absent: Employee[] = [];
  const onDuty: { employee: Employee; record: AttendanceRecord }[] = [];
  const unrostered: Employee[] = [];

  for (const emp of emps) {
    const info = dayInfo(state, emp.id, date);
    const record = attendanceFor(state, emp.id, date);
    const onLeaveToday = info.leaves.length > 0 && info.kind !== "Half Day";

    if (onLeaveToday) {
      onLeave.push({ employee: emp, leave: info.leaves[0] });
    } else if (info.kind === "Half Day") {
      onLeave.push({ employee: emp, leave: info.leaves[0] });
    } else if (info.kind === "Weekly Off") {
      weeklyOff.push(emp);
    } else if (info.shiftIds.length) {
      working.push(emp);
    } else if (!info.holiday) {
      unrostered.push(emp);
    }

    if (record?.checkIn && !record.checkOut) onDuty.push({ employee: emp, record });
    if (record?.status === "Absent") absent.push(emp);
    else if (
      record?.status !== "Leave" &&
      record?.status !== "Weekly Off" &&
      record?.status !== "Holiday" &&
      !record?.checkIn &&
      info.shiftIds.length &&
      !info.leaves.length
    ) {
      const shift = getShift(state, info.shiftIds[0]);
      if (shift) {
        const start = timeToMinutes(shift.start);
        const isPast = date < todayISO();
        const isToday = date === todayISO();
        if (isPast || (isToday && nowMinutes() > start + state.settings.staffing.lateGraceMinutes + 30)) {
          absent.push(emp);
        }
      }
    }
  }

  const shiftGroups = state.settings.shifts
    .filter((s) => s.active)
    .map((shift) => ({
      shift,
      employees: working.filter((e) =>
        entriesFor(state, e.id, date).some((en) => en.shiftId === shift.id)
      ),
    }));

  const pending = state.leaves
    .filter((l) => l.status === "Pending")
    .sort((a, b) => (a.from < b.from ? -1 : 1));

  return {
    date,
    totalActive: emps.length,
    working,
    weeklyOff,
    onLeave,
    absent,
    onDuty,
    unrostered,
    pending,
    upcoming: upcomingLeaves(state, date, 21),
    shiftGroups,
    conflicts: rosterConflicts(state, date, date),
    weekConflicts: rosterConflicts(state, startOfWeek(date), addDays(startOfWeek(date), 6)),
    holiday: holidayFor(state, date),
    attendanceMarked: state.attendance.filter((a) => a.date === date).length,
    scheduledToday: working.length,
  };
}

/* ------------------------------------------------------------------ */
/* Weekly off distribution                                            */
/* ------------------------------------------------------------------ */

export function weeklyOffCounts(
  state: AppState,
  from: string,
  to: string
): { date: string; count: number; employees: Employee[] }[] {
  return eachDay(from, to).map((date) => {
    const employees = activeEmployees(state).filter((e) => isWeeklyOff(state, e.id, date));
    return { date, count: employees.length, employees };
  });
}

/* ------------------------------------------------------------------ */
/* Monthly attendance summary                                         */
/* ------------------------------------------------------------------ */

export interface AttendanceSummaryRow {
  employee: Employee;
  present: number;
  halfDays: number;
  absent: number;
  leave: number;
  off: number;
  holiday: number;
  late: number;
  early: number;
  overtimeHours: number;
  hours: number;
  scheduled: number;
}

export function monthAttendanceSummary(state: AppState, month: string): AttendanceSummaryRow[] {
  const from = startOfMonth(month);
  const to = endOfMonth(month);
  const today = todayISO();
  const dates = eachDay(from, to).filter((d) => d <= today);

  return activeEmployees(state).map((employee) => {
    const row: AttendanceSummaryRow = {
      employee,
      present: 0,
      halfDays: 0,
      absent: 0,
      leave: 0,
      off: 0,
      holiday: 0,
      late: 0,
      early: 0,
      overtimeHours: 0,
      hours: 0,
      scheduled: 0,
    };
    for (const date of dates) {
      const info = dayInfo(state, employee.id, date);
      const record = attendanceFor(state, employee.id, date);
      if (info.shiftIds.length) row.scheduled++;
      if (info.holiday) {
        row.holiday++;
        continue;
      }
      if (info.leaves.length) row.leave++;
      else if (info.kind === "Weekly Off") {
        row.off++;
        continue;
      }
      if (record) {
        if (record.status === "Present") row.present++;
        if (record.status === "Half Day") row.halfDays++;
        if (record.status === "Absent") row.absent++;
        if (record.checkIn) {
          const m = attendanceMetrics(state, record);
          if (m.lateMinutes > 0) row.late++;
          if (m.earlyMinutes > 0) row.early++;
          row.overtimeHours += m.overtimeHours;
          row.hours += m.workedHours || 0;
        }
      }
    }
    return row;
  });
}

/* ------------------------------------------------------------------ */
/* Misc                                                               */
/* ------------------------------------------------------------------ */

export function staffOnDate(state: AppState, date: string): { working: Employee[]; off: Employee[]; leave: Employee[] } {
  const working: Employee[] = [];
  const off: Employee[] = [];
  const leave: Employee[] = [];
  for (const emp of activeEmployees(state)) {
    const info = dayInfo(state, emp.id, date);
    if (info.leaves.length) leave.push(emp);
    else if (info.kind === "Weekly Off") off.push(emp);
    else if (info.shiftIds.length) working.push(emp);
  }
  return { working, off, leave };
}

export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join("");
}

export function tenure(joinDate: string): string {
  const start = new Date(joinDate);
  const now = new Date();
  let months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  if (now.getDate() < start.getDate()) months--;
  months = Math.max(0, months);
  const y = Math.floor(months / 12);
  const m = months % 12;
  if (y === 0) return `${m} mo`;
  return m === 0 ? `${y} yr` : `${y} yr ${m} mo`;
}
