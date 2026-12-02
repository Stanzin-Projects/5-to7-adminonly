import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type {
  AppState,
  AttendanceRecord,
  AttendanceStatus,
  Employee,
  Leave,
  LeaveStatus,
  Permission,
  Session,
  Settings,
  StaffRecord,
  User,
} from "../types";
import { seedState } from "./seed";
import { isoNow, todayISO } from "./date";
import { uid } from "./id";
import { toast } from "./toast";

const STORAGE_KEY = "5to7.workforce.v1";
const BACKUP_KEY = "5to7.workforce.backups";
const SESSION_KEY = "5to7.workforce.session";
const SESSION_HOURS = 12;

export interface BackupSnapshot {
  id: string;
  at: string;
  label: string;
  bytes: number;
  data: string;
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.employees) && parsed.settings) return parsed;
    }
  } catch {
    /* fall through to seed */
  }
  return seedState();
}

function loadSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    if (!s.exp || s.exp < Date.now()) return null;
    return s;
  } catch {
    return null;
  }
}

export function readBackups(): BackupSnapshot[] {
  try {
    const raw = localStorage.getItem(BACKUP_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as BackupSnapshot[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeBackups(list: BackupSnapshot[]) {
  try {
    localStorage.setItem(BACKUP_KEY, JSON.stringify(list.slice(0, 4)));
  } catch {
    /* storage full — keep running */
  }
}

export async function hashPassword(username: string, password: string): Promise<string> {
  const text = `5to7|${username.trim().toLowerCase()}|${password}`;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export interface LeaveInput {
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
}

export interface AttendanceInput {
  employeeId: string;
  date: string;
  status: AttendanceStatus;
  checkIn: string;
  checkOut: string;
  note: string;
}

interface AppContextValue {
  state: AppState;
  session: Session | null;
  user: User | null;
  can: (p: Permission) => boolean;
  login: (username: string, password: string) => Promise<string | null>;
  logout: () => void;
  changePassword: (current: string, next: string) => Promise<string | null>;
  resetUserPassword: (userId: string, next: string) => Promise<string | null>;
  saveEmployee: (employee: Employee) => void;
  setEmployeeArchived: (id: string, archived: boolean) => void;
  clearEmployees: () => void;
  createLeave: (input: LeaveInput) => string;
  updateLeave: (id: string, input: LeaveInput) => void;
  decideLeave: (id: string, status: "Approved" | "Rejected", note?: string) => void;
  cancelLeave: (id: string, note?: string) => void;
  adjustBalance: (input: { employeeId: string; typeId: string; days: number; reason: string }) => void;
  setRosterDay: (employeeId: string, date: string, value: string | "off" | null) => void;
  addSplitShift: (employeeId: string, date: string, shiftId: string) => void;
  removeRosterEntry: (entryId: string) => void;
  bulkAssign: (employeeIds: string[], dates: string[], value: string | "off" | null) => void;
  copyWeek: (fromWeekStart: string, toWeekStart: string) => number;
  publishWeek: (weekStart: string) => void;
  toggleWeekLock: (weekStart: string) => void;
  saveAttendance: (input: AttendanceInput, reason?: string) => void;
  autoFillAttendance: (date: string) => number;
  saveRecord: (record: StaffRecord) => void;
  deleteRecord: (id: string) => void;
  saveSettings: (next: Settings) => void;
  saveUser: (user: User) => void;
  deleteUser: (id: string) => void;
  logAudit: (action: string, entity: string, detail: string, entityId?: string) => void;
  backups: BackupSnapshot[];
  createBackup: (label?: string) => void;
  restoreBackup: (id: string) => void;
  deleteBackup: (id: string) => void;
  exportState: () => string;
  importState: (json: string) => string | null;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(loadState);
  const [session, setSession] = useState<Session | null>(loadSession);
  const [backups, setBackups] = useState<BackupSnapshot[]>(readBackups);
  const initial = useRef(state);

  const user = useMemo(
    () => state.settings.users.find((u) => u.id === session?.userId) ?? null,
    [state.settings.users, session]
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      toast("Local storage is full — export a backup to free space.", "error");
    }
  }, [state]);

  useEffect(() => {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  }, [session]);

  const can = useCallback(
    (p: Permission) => {
      if (!user || !user.active) return false;
      if (user.role === "Admin") return true;
      return user.permissions.includes(p);
    },
    [user]
  );

  const actor = user?.name ?? "System";

  const mutate = useCallback(
    (
      fn: (draft: AppState) => void,
      audit?: { action: string; entity: string; detail: string; entityId?: string }
    ) => {
      setState((prev) => {
        const draft: AppState = structuredClone(prev);
        fn(draft);
        if (audit) {
          draft.audit.unshift({
            id: uid("au"),
            at: isoNow(),
            by: actor,
            action: audit.action,
            entity: audit.entity,
            entityId: audit.entityId,
            detail: audit.detail,
          });
          draft.audit = draft.audit.slice(0, 3000);
        }
        return draft;
      });
    },
    [actor]
  );

  /* ---------------- auth ---------------- */

  const login = useCallback(
    async (username: string, password: string): Promise<string | null> => {
      const found = state.settings.users.find(
        (u) => u.username.toLowerCase() === username.trim().toLowerCase()
      );
      if (!found) return "No management account with that username.";
      if (!found.active) return "This account has been disabled. Contact the administrator.";
      const hash = await hashPassword(username, password);
      if (hash !== found.passwordHash) return "Incorrect password. Please try again.";
      const next: Session = {
        userId: found.id,
        name: found.name,
        role: found.role,
        permissions: found.permissions,
        exp: Date.now() + SESSION_HOURS * 3600 * 1000,
      };
      setSession(next);
      mutate(
        (draft) => {
          const u = draft.settings.users.find((x) => x.id === found.id);
          if (u) u.lastLogin = isoNow();
        },
        { action: "Signed in", entity: "Access", detail: `${found.name} signed in` }
      );
      return null;
    },
    [state.settings.users, mutate]
  );

  const logout = useCallback(() => {
    setSession(null);
  }, []);

  const changePassword = useCallback(
    async (current: string, next: string): Promise<string | null> => {
      if (!user) return "Not signed in.";
      const currentHash = await hashPassword(user.username, current);
      if (currentHash !== user.passwordHash) return "Current password is incorrect.";
      if (next.length < 6) return "New password must be at least 6 characters.";
      const hash = await hashPassword(user.username, next);
      mutate(
        (draft) => {
          const u = draft.settings.users.find((x) => x.id === user.id);
          if (u) u.passwordHash = hash;
        },
        { action: "Password changed", entity: "Access", detail: `${user.name} changed their password` }
      );
      return null;
    },
    [user, mutate]
  );

  const resetUserPassword = useCallback(
    async (userId: string, next: string): Promise<string | null> => {
      const target = state.settings.users.find((u) => u.id === userId);
      if (!target) return "Account not found.";
      if (next.length < 6) return "Password must be at least 6 characters.";
      const hash = await hashPassword(target.username, next);
      mutate(
        (draft) => {
          const u = draft.settings.users.find((x) => x.id === userId);
          if (u) u.passwordHash = hash;
        },
        {
          action: "Password reset",
          entity: "Access",
          entityId: userId,
          detail: `Password reset for ${target.username}`,
        }
      );
      return null;
    },
    [state.settings.users, mutate]
  );

  /* ---------------- employees ---------------- */

  const saveEmployee = useCallback(
    (employee: Employee) => {
      const exists = state.employees.some((e) => e.id === employee.id);
      mutate(
        (draft) => {
          const idx = draft.employees.findIndex((e) => e.id === employee.id);
          if (idx >= 0) draft.employees[idx] = { ...employee, updatedAt: isoNow() };
          else draft.employees.push({ ...employee, updatedAt: isoNow() });
        },
        {
          action: exists ? "Employee updated" : "Employee added",
          entity: "Employee",
          entityId: employee.id,
          detail: `${employee.name} (${employee.code}) — ${employee.designation}`,
        }
      );
      toast(exists ? "Employee record updated." : "Employee added to the directory.");
    },
    [state.employees, mutate]
  );

  const setEmployeeArchived = useCallback(
    (id: string, archived: boolean) => {
      mutate(
        (draft) => {
          const emp = draft.employees.find((e) => e.id === id);
          if (emp) {
            emp.archived = archived;
            emp.updatedAt = isoNow();
          }
        },
        {
          action: archived ? "Employee archived" : "Employee restored",
          entity: "Employee",
          entityId: id,
          detail: `${state.employees.find((e) => e.id === id)?.name ?? id} ${
            archived ? "archived from" : "restored to"
          } the directory`,
        }
      );
      toast(archived ? "Employee archived." : "Employee restored.");
    },
    [mutate, state.employees]
  );

  const clearEmployees = useCallback(() => {
    const count = state.employees.length;
    mutate(
      (draft) => {
        draft.employees = [];
        draft.leaves = [];
        draft.adjustments = [];
        draft.roster = [];
        draft.attendance = [];
        draft.records = [];
        draft.rosterMeta = { publishedWeeks: [], lockedWeeks: [] };
      },
      {
        action: "All staff removed",
        entity: "Employee",
        detail: `${count} employee record(s) removed with their leave, roster, attendance and staff notes`,
      }
    );
    toast("Staff list cleared. Add your own team from the Staff page.");
  }, [mutate, state.employees.length]);

  /* ---------------- leave ---------------- */

  const createLeave = useCallback(
    (input: LeaveInput) => {
      const id = uid("lv");
      mutate(
        (draft) => {
          const now = isoNow();
          const leave: Leave = {
            ...input,
            id,
            createdAt: now,
            updatedAt: now,
            decidedOn: input.status === "Pending" ? undefined : now,
            decidedBy: input.status === "Pending" ? undefined : actor,
            history: [
              {
                at: now,
                by: actor,
                action: "Request recorded",
                note: `Received on ${input.requestedOn}`,
              },
              ...(input.status === "Pending"
                ? []
                : [{ at: now, by: actor, action: `Marked ${input.status}` }]),
            ],
          };
          draft.leaves.unshift(leave);
        },
        {
          action: input.status === "Approved" ? "Leave approved" : "Leave recorded",
          entity: "Leave",
          entityId: id,
          detail: `${state.employees.find((e) => e.id === input.employeeId)?.name ?? input.employeeId} — ${
            input.typeId
          }, ${input.from} to ${input.to}`,
        }
      );
      toast(input.status === "Approved" ? "Leave approved and balance updated." : "Leave request recorded.");
      return id;
    },
    [mutate, state.employees, actor]
  );

  const updateLeave = useCallback(
    (id: string, input: LeaveInput) => {
      mutate(
        (draft) => {
          const leave = draft.leaves.find((l) => l.id === id);
          if (!leave) return;
          const now = isoNow();
          Object.assign(leave, input, {
            updatedAt: now,
            decidedOn: input.status === "Pending" ? leave.decidedOn : now,
            decidedBy: input.status === "Pending" ? leave.decidedBy : actor,
          });
          leave.history.push({ at: now, by: actor, action: "Request modified" });
        },
        {
          action: "Leave modified",
          entity: "Leave",
          entityId: id,
          detail: `${state.employees.find((e) => e.id === input.employeeId)?.name ?? input.employeeId} — ${
            input.typeId
          }, ${input.from} to ${input.to}`,
        }
      );
      toast("Leave updated.");
    },
    [mutate, state.employees, actor]
  );

  const decideLeave = useCallback(
    (id: string, status: "Approved" | "Rejected", note?: string) => {
      const leave = state.leaves.find((l) => l.id === id);
      mutate(
        (draft) => {
          const l = draft.leaves.find((x) => x.id === id);
          if (!l) return;
          const now = isoNow();
          l.status = status;
          l.decidedOn = now;
          l.decidedBy = actor;
          l.decisionNote = note;
          l.updatedAt = now;
          l.history.push({ at: now, by: actor, action: `Marked ${status}`, note });
        },
        {
          action: status === "Approved" ? "Leave approved" : "Leave rejected",
          entity: "Leave",
          entityId: id,
          detail: `${state.employees.find((e) => e.id === leave?.employeeId)?.name ?? ""} — ${leave?.typeId ?? ""}`,
        }
      );
      toast(
        status === "Approved"
          ? "Leave approved — balance deducted automatically."
          : "Leave rejected — no balance change."
      );
    },
    [mutate, state.leaves, state.employees, actor]
  );

  const cancelLeave = useCallback(
    (id: string, note?: string) => {
      const leave = state.leaves.find((l) => l.id === id);
      mutate(
        (draft) => {
          const l = draft.leaves.find((x) => x.id === id);
          if (!l) return;
          const now = isoNow();
          l.status = "Cancelled";
          l.updatedAt = now;
          l.decisionNote = note ?? l.decisionNote;
          l.history.push({ at: now, by: actor, action: "Cancelled", note });
        },
        {
          action: "Leave cancelled",
          entity: "Leave",
          entityId: id,
          detail: `${state.employees.find((e) => e.id === leave?.employeeId)?.name ?? ""} — balance restored`,
        }
      );
      toast("Leave cancelled — the balance has been restored.");
    },
    [mutate, state.leaves, state.employees, actor]
  );

  const adjustBalance = useCallback(
    (input: { employeeId: string; typeId: string; days: number; reason: string }) => {
      mutate(
        (draft) => {
          draft.adjustments.unshift({
            id: uid("adj"),
            employeeId: input.employeeId,
            typeId: input.typeId,
            days: input.days,
            reason: input.reason,
            at: isoNow(),
            by: actor,
          });
        },
        {
          action: "Leave balance adjusted",
          entity: "Leave",
          entityId: input.employeeId,
          detail: `${state.employees.find((e) => e.id === input.employeeId)?.name ?? ""} — ${
            input.days > 0 ? "+" : ""
          }${input.days} ${input.typeId} (${input.reason})`,
        }
      );
      toast("Balance adjusted with a recorded reason.");
    },
    [mutate, state.employees, actor]
  );

  /* ---------------- roster ---------------- */

  const setRosterDay = useCallback(
    (employeeId: string, date: string, value: string | "off" | null) => {
      mutate(
        (draft) => {
          draft.roster = draft.roster.filter((r) => !(r.employeeId === employeeId && r.date === date));
          if (value !== null) {
            draft.roster.push({
              id: uid("r"),
              employeeId,
              date,
              shiftId: value === "off" ? null : value,
              isWeeklyOff: value === "off",
            });
          }
        },
        {
          action: "Roster changed",
          entity: "Roster",
          entityId: `${employeeId}_${date}`,
          detail: `${state.employees.find((e) => e.id === employeeId)?.name ?? employeeId} on ${date} — ${
            value === null ? "cleared" : value === "off" ? "weekly off" : state.settings.shifts.find((s) => s.id === value)?.name ?? value
          }`,
        }
      );
    },
    [mutate, state.employees, state.settings.shifts]
  );

  const addSplitShift = useCallback(
    (employeeId: string, date: string, shiftId: string) => {
      mutate(
        (draft) => {
          draft.roster = draft.roster.filter((r) => !(r.employeeId === employeeId && r.date === date && r.isWeeklyOff));
          draft.roster.push({ id: uid("r"), employeeId, date, shiftId, isWeeklyOff: false });
        },
        {
          action: "Split shift added",
          entity: "Roster",
          entityId: `${employeeId}_${date}`,
          detail: `${state.employees.find((e) => e.id === employeeId)?.name ?? employeeId} — extra shift on ${date}`,
        }
      );
    },
    [mutate, state.employees]
  );

  const removeRosterEntry = useCallback(
    (entryId: string) => {
      const entry = state.roster.find((r) => r.id === entryId);
      mutate(
        (draft) => {
          draft.roster = draft.roster.filter((r) => r.id !== entryId);
        },
        {
          action: "Roster entry removed",
          entity: "Roster",
          entityId: entryId,
          detail: `${entry ? state.employees.find((e) => e.id === entry.employeeId)?.name ?? "" : ""} — ${entry?.date ?? ""}`,
        }
      );
    },
    [mutate, state.roster, state.employees]
  );

  const bulkAssign = useCallback(
    (employeeIds: string[], dates: string[], value: string | "off" | null) => {
      mutate(
        (draft) => {
          for (const employeeId of employeeIds) {
            for (const date of dates) {
              draft.roster = draft.roster.filter((r) => !(r.employeeId === employeeId && r.date === date));
              if (value !== null) {
                draft.roster.push({
                  id: uid("r"),
                  employeeId,
                  date,
                  shiftId: value === "off" ? null : value,
                  isWeeklyOff: value === "off",
                });
              }
            }
          }
        },
        {
          action: "Roster bulk updated",
          entity: "Roster",
          detail: `${employeeIds.length} staff × ${dates.length} day(s) set to ${
            value === null ? "unassigned" : value === "off" ? "weekly off" : state.settings.shifts.find((s) => s.id === value)?.name ?? value
          }`,
        }
      );
      toast(`Roster updated for ${employeeIds.length} staff across ${dates.length} day(s).`);
    },
    [mutate, state.settings.shifts]
  );

  const copyWeek = useCallback(
    (fromWeekStart: string, toWeekStart: string) => {
      let count = 0;
      mutate(
        (draft) => {
          const source = draft.roster.filter((r) => r.date >= fromWeekStart && r.date <= addDaysStr(fromWeekStart, 6));
          for (let i = 0; i < 7; i++) {
            const targetDate = addDaysStr(toWeekStart, i);
            draft.roster = draft.roster.filter((r) => r.date !== targetDate);
            const daySource = source.filter((r) => r.date === addDaysStr(fromWeekStart, i));
            for (const r of daySource) {
              draft.roster.push({ ...r, id: uid("r"), date: targetDate });
              count++;
            }
          }
        },
        {
          action: "Roster copied",
          entity: "Roster",
          entityId: toWeekStart,
          detail: `Week of ${fromWeekStart} copied to ${toWeekStart}`,
        }
      );
      toast(`Copied ${count} roster entries into the week of ${toWeekStart}.`);
      return count;
    },
    [mutate]
  );

  const publishWeek = useCallback(
    (weekStart: string) => {
      mutate(
        (draft) => {
          if (!draft.rosterMeta.publishedWeeks.includes(weekStart)) {
            draft.rosterMeta.publishedWeeks.push(weekStart);
          }
        },
        { action: "Roster published", entity: "Roster", entityId: weekStart, detail: `Week of ${weekStart} published to the team` }
      );
      toast("Roster published.");
    },
    [mutate]
  );

  const toggleWeekLock = useCallback(
    (weekStart: string) => {
      const locked = state.rosterMeta.lockedWeeks.includes(weekStart);
      mutate(
        (draft) => {
          if (locked) draft.rosterMeta.lockedWeeks = draft.rosterMeta.lockedWeeks.filter((w) => w !== weekStart);
          else draft.rosterMeta.lockedWeeks.push(weekStart);
        },
        {
          action: locked ? "Roster unlocked" : "Roster locked",
          entity: "Roster",
          entityId: weekStart,
          detail: `Week of ${weekStart} ${locked ? "unlocked for editing" : "locked"}`,
        }
      );
      toast(locked ? "Week unlocked." : "Week locked — edits are disabled.");
    },
    [mutate, state.rosterMeta.lockedWeeks]
  );

  /* ---------------- attendance ---------------- */

  const saveAttendance = useCallback(
    (input: AttendanceInput, reason?: string) => {
      mutate(
        (draft) => {
          const now = isoNow();
          const existing = draft.attendance.find(
            (a) => a.employeeId === input.employeeId && a.date === input.date
          );
          if (!existing) {
            draft.attendance.push({
              ...input,
              id: uid("at"),
              corrections: reason
                ? [{ at: now, by: actor, field: "record", from: "—", to: input.status, reason }]
                : [],
              updatedAt: now,
              updatedBy: actor,
            });
            return;
          }
          const fields: Array<[string, string, string]> = [
            ["check-in", existing.checkIn, input.checkIn],
            ["check-out", existing.checkOut, input.checkOut],
            ["status", existing.status, input.status],
          ];
          for (const [field, from, to] of fields) {
            if (from !== to) {
              existing.corrections.push({
                at: now,
                by: actor,
                field,
                from: from || "—",
                to: to || "—",
                reason: reason || "Manual entry",
              });
            }
          }
          if (existing.note !== input.note) {
            existing.corrections.push({
              at: now,
              by: actor,
              field: "note",
              from: existing.note || "—",
              to: input.note || "—",
              reason: reason || "Note updated",
            });
          }
          Object.assign(existing, input, { updatedAt: now, updatedBy: actor });
        },
        {
          action: "Attendance saved",
          entity: "Attendance",
          entityId: `${input.employeeId}_${input.date}`,
          detail: `${state.employees.find((e) => e.id === input.employeeId)?.name ?? input.employeeId} — ${
            input.date
          } ${input.status}${reason ? ` (${reason})` : ""}`,
        }
      );
      toast("Attendance saved.");
    },
    [mutate, state.employees, actor]
  );

  const autoFillAttendance = useCallback(
    (date: string) => {
      let created = 0;
      mutate(
        (draft) => {
          const now = isoNow();
          for (const emp of draft.employees.filter((e) => !e.archived && e.status === "Active")) {
            const exists = draft.attendance.some((a) => a.employeeId === emp.id && a.date === date);
            if (exists) continue;
            const entries = draft.roster.filter((r) => r.employeeId === emp.id && r.date === date && r.shiftId);
            if (!entries.length) continue;
            const shift = draft.settings.shifts.find((s) => s.id === entries[0].shiftId);
            if (!shift) continue;
            draft.attendance.push({
              id: uid("at"),
              employeeId: emp.id,
              date,
              status: "Present",
              checkIn: shift.start,
              checkOut: shift.end,
              note: "Auto-filled from roster",
              corrections: [],
              updatedAt: now,
              updatedBy: actor,
            });
            created++;
          }
        },
        {
          action: "Attendance auto-filled",
          entity: "Attendance",
          entityId: date,
          detail: `${created} records created from the roster for ${date}`,
        }
      );
      toast(created ? `${created} attendance records created from the roster.` : "Nothing to fill — all rostered staff already recorded.");
      return created;
    },
    [mutate, actor]
  );

  /* ---------------- staff records ---------------- */

  const saveRecord = useCallback(
    (record: StaffRecord) => {
      const exists = state.records.some((r) => r.id === record.id);
      mutate(
        (draft) => {
          const idx = draft.records.findIndex((r) => r.id === record.id);
          if (idx >= 0) draft.records[idx] = record;
          else draft.records.unshift(record);
        },
        {
          action: exists ? "Staff record updated" : "Staff record added",
          entity: "Staff record",
          entityId: record.employeeId,
          detail: `${record.kind} — ${record.title}`,
        }
      );
      toast("Staff record saved.");
    },
    [mutate, state.records]
  );

  const deleteRecord = useCallback(
    (id: string) => {
      const rec = state.records.find((r) => r.id === id);
      mutate(
        (draft) => {
          draft.records = draft.records.filter((r) => r.id !== id);
        },
        {
          action: "Staff record deleted",
          entity: "Staff record",
          entityId: rec?.employeeId,
          detail: `${rec?.kind ?? ""} — ${rec?.title ?? id}`,
        }
      );
      toast("Record removed.");
    },
    [mutate, state.records]
  );

  /* ---------------- settings ---------------- */

  const saveSettings = useCallback(
    (next: Settings) => {
      mutate(
        (draft) => {
          draft.settings = next;
        },
        { action: "Settings updated", entity: "Settings", detail: "Management settings saved" }
      );
      toast("Settings saved.");
    },
    [mutate]
  );

  const saveUser = useCallback(
    (u: User) => {
      mutate(
        (draft) => {
          const idx = draft.settings.users.findIndex((x) => x.id === u.id);
          if (idx >= 0) draft.settings.users[idx] = u;
          else draft.settings.users.push(u);
        },
        {
          action: "Access updated",
          entity: "Access",
          entityId: u.id,
          detail: `${u.name} — ${u.role}${u.active ? "" : " (disabled)"}`,
        }
      );
      toast("Access settings saved.");
    },
    [mutate]
  );

  const deleteUser = useCallback(
    (id: string) => {
      mutate(
        (draft) => {
          draft.settings.users = draft.settings.users.filter((u) => u.id !== id);
        },
        { action: "Access removed", entity: "Access", entityId: id, detail: "Supervisor account removed" }
      );
      toast("Account removed.");
    },
    [mutate]
  );

  const logAudit = useCallback(
    (action: string, entity: string, detail: string, entityId?: string) => {
      mutate(() => {}, { action, entity, detail, entityId });
    },
    [mutate]
  );

  /* ---------------- backups ---------------- */

  const createBackup = useCallback(
    (label?: string) => {
      const data = JSON.stringify(state);
      const snapshot: BackupSnapshot = {
        id: uid("bk"),
        at: isoNow(),
        label: label ?? "Manual backup",
        bytes: data.length,
        data,
      };
      const next = [snapshot, ...readBackups()].slice(0, 4);
      writeBackups(next);
      setBackups(next);
      mutate(
        (draft) => {
          draft.settings.backup.lastAt = snapshot.at;
        },
        { action: "Backup created", entity: "Backup", entityId: snapshot.id, detail: label ?? "Manual backup" }
      );
      toast("Backup snapshot created.");
    },
    [state, mutate]
  );

  const restoreBackup = useCallback(
    (id: string) => {
      const snap = readBackups().find((b) => b.id === id);
      if (!snap) return;
      try {
        const parsed = JSON.parse(snap.data) as AppState;
        setState(parsed);
        toast(`Restored snapshot from ${new Date(snap.at).toLocaleString()}.`);
      } catch {
        toast("That snapshot could not be read.", "error");
      }
    },
    []
  );

  const deleteBackup = useCallback((id: string) => {
    const next = readBackups().filter((b) => b.id !== id);
    writeBackups(next);
    setBackups(next);
  }, []);

  const exportState = useCallback(() => JSON.stringify(state, null, 2), [state]);

  const importState = useCallback((json: string): string | null => {
    try {
      const parsed = JSON.parse(json) as AppState;
      if (!parsed.employees || !parsed.settings) return "That file is not a 5to7 workforce backup.";
      setState(parsed);
      toast("Data imported successfully.");
      return null;
    } catch {
      return "That file is not valid JSON.";
    }
  }, []);

  const resetDemoData = useCallback(() => {
    setState(seedState());
    toast("Workspace reset to the sample dataset.");
  }, []);

  /* automatic daily backup */
  useEffect(() => {
    const snap = initial.current;
    if (!snap.settings.backup.auto) return;
    const today = todayISO();
    const existing = readBackups();
    if (existing.some((b) => b.at.slice(0, 10) === today)) return;
    const data = JSON.stringify(snap);
    const snapshot: BackupSnapshot = {
      id: uid("bk"),
      at: isoNow(),
      label: "Automatic daily backup",
      bytes: data.length,
      data,
    };
    const next = [snapshot, ...existing].slice(0, 4);
    writeBackups(next);
    setBackups(next);
  }, []);

  const value: AppContextValue = {
    state,
    session,
    user,
    can,
    login,
    logout,
    changePassword,
    resetUserPassword,
    saveEmployee,
    setEmployeeArchived,
    clearEmployees,
    createLeave,
    updateLeave,
    decideLeave,
    cancelLeave,
    adjustBalance,
    setRosterDay,
    addSplitShift,
    removeRosterEntry,
    bulkAssign,
    copyWeek,
    publishWeek,
    toggleWeekLock,
    saveAttendance,
    autoFillAttendance,
    saveRecord,
    deleteRecord,
    saveSettings,
    saveUser,
    deleteUser,
    logAudit,
    backups,
    createBackup,
    restoreBackup,
    deleteBackup,
    exportState,
    importState,
    resetDemoData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

function addDaysStr(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
