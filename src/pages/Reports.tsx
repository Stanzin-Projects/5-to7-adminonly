import { useMemo, useState, type ComponentType } from "react";
import {
  BarChart3,
  CalendarDays,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Plane,
  Timer,
  TrendingDown,
  UserCheck,
  Users,
} from "lucide-react";
import { useApp } from "../lib/store";
import {
  activeEmployees,
  attendanceMetrics,
  balanceFor,
  dayInfo,
  getShift,
  leaveDays,
  leaveType,
  leaveTypeLabel,
  monthAttendanceSummary,
  shiftHours,
} from "../lib/engine";
import {
  addDays,
  addMonths,
  eachDay,
  endOfMonth,
  fmtDate,
  fmtHours,
  fmtMonth,
  fmtRange,
  fmtShort,
  monthKey,
  startOfMonth,
  startOfWeek,
  todayISO,
  weekdayOf,
  WEEKDAY_SHORT,
} from "../lib/date";
import { exportCSV, exportPDF, slugify, type ReportTable } from "../lib/export";
import { Badge, Button, Card, CardHead, EmptyState, PageHeader, Select, TextInput, cn } from "../components/ui";
import type { AppState } from "../types";

type ReportKey =
  | "monthly-attendance"
  | "leave-balances"
  | "leave-history"
  | "monthly-roster"
  | "weekly-allocation"
  | "overtime"
  | "absenteeism"
  | "working-hours"
  | "availability";

const REPORTS: { key: ReportKey; label: string; description: string; period: "month" | "week" | "day"; icon: ComponentType<{ size?: number | string }> }[] = [
  { key: "monthly-attendance", label: "Monthly attendance", description: "Present, absent, late and leave days per employee", period: "month", icon: CalendarDays },
  { key: "leave-balances", label: "Leave balances", description: "Entitlement, used and remaining balance by type", period: "month", icon: Plane },
  { key: "leave-history", label: "Leave history", description: "Every request with status and decision notes", period: "month", icon: FileText },
  { key: "monthly-roster", label: "Monthly roster", description: "Shift allocation for each employee, day by day", period: "month", icon: Users },
  { key: "weekly-allocation", label: "Weekly staff allocation", description: "One week of shifts with paid hours", period: "week", icon: UserCheck },
  { key: "overtime", label: "Overtime", description: "Hours worked beyond the scheduled shift", period: "month", icon: Timer },
  { key: "absenteeism", label: "Absenteeism", description: "Absences against scheduled days", period: "month", icon: TrendingDown },
  { key: "working-hours", label: "Employee working hours", description: "Total and average hours worked", period: "month", icon: Clock },
  { key: "availability", label: "Staff availability", description: "Who is working, off or on leave on a day", period: "day", icon: BarChart3 },
];

export default function Reports() {
  const { state } = useApp();
  const [key, setKey] = useState<ReportKey>("monthly-attendance");
  const [month, setMonth] = useState(monthKey(todayISO()));
  const [weekAnchor, setWeekAnchor] = useState(todayISO());
  const [dayDate, setDayDate] = useState(todayISO());

  const def = REPORTS.find((r) => r.key === key)!;

  const table = useMemo(
    () => buildReport(state, key, { month, weekAnchor, dayDate }),
    [state, key, month, weekAnchor, dayDate]
  );

  const periodLabel =
    def.period === "month"
      ? fmtMonth(`${month}-01`)
      : def.period === "week"
        ? fmtRange(startOfWeek(weekAnchor), addDays(startOfWeek(weekAnchor), 6))
        : fmtDate(dayDate);

  const filename = `5to7-${slugify(def.label)}-${def.period === "month" ? month : def.period === "week" ? startOfWeek(weekAnchor) : dayDate}`;

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Pick a report below, then download it as Excel or PDF."
      />

      <div className="grid gap-3 lg:grid-cols-[260px_1fr]">
        <Card className="h-fit">
          <CardHead title="Report" subtitle="Choose what to generate" icon={<BarChart3 size={15} />} />
          <div className="space-y-1 p-2">
            {REPORTS.map((r) => {
              const Icon = r.icon;
              const active = r.key === key;
              return (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setKey(r.key)}
                  className={cn(
                    "flex w-full cursor-pointer items-start gap-2 rounded-lg px-2.5 py-2 text-left transition",
                    active ? "bg-ink text-paper" : "hover:bg-paper"
                  )}
                >
                  <Icon size={14} />
                  <span className="min-w-0">
                    <span className={cn("block text-[12px] font-semibold", active ? "text-paper" : "text-ink")}>
                      {r.label}
                    </span>
                    <span className={cn("block text-[10px] leading-snug", active ? "text-paper/55" : "text-muted")}>
                      {r.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHead
            title={def.label}
            subtitle={`${periodLabel} · ${table.rows.length} rows`}
            action={
              <div className="flex flex-wrap items-center gap-1.5">
                <Button
                  size="sm"
                  icon={<FileSpreadsheet size={13} />}
                  onClick={() => exportCSV(filename, table)}
                >
                  Excel
                </Button>
                <Button
                  size="sm"
                  icon={<FileText size={13} />}
                  onClick={() => exportPDF(filename, table, state.settings.company.name)}
                >
                  PDF
                </Button>
              </div>
            }
          />

          <div className="flex flex-col gap-2 border-b border-line-soft px-3 py-2.5 sm:flex-row sm:items-center">
            {def.period === "month" ? (
              <Select value={month} onChange={(e) => setMonth(e.target.value)} className="sm:w-[190px]">
                {Array.from({ length: 18 }).map((_, i) => {
                  const m = monthKey(addMonths(todayISO(), i - 12));
                  return (
                    <option key={m} value={m}>
                      {fmtMonth(`${m}-01`)}
                    </option>
                  );
                })}
              </Select>
            ) : null}
            {def.period === "week" ? (
              <TextInput
                type="date"
                value={weekAnchor}
                onChange={(e) => setWeekAnchor(e.target.value || todayISO())}
                className="sm:w-[170px]"
              />
            ) : null}
            {def.period === "day" ? (
              <TextInput
                type="date"
                value={dayDate}
                onChange={(e) => setDayDate(e.target.value || todayISO())}
                className="sm:w-[170px]"
              />
            ) : null}
            <p className="text-[11px] text-muted">
              {def.period === "week"
                ? `Week of ${fmtRange(startOfWeek(weekAnchor), addDays(startOfWeek(weekAnchor), 6))}`
                : def.period === "day"
                  ? fmtDate(dayDate)
                  : `Covers ${fmtDate(startOfMonth(`${month}-01`))} to ${fmtDate(endOfMonth(`${month}-01`))}`}
            </p>
            <div className="flex flex-wrap gap-1.5 sm:ml-auto">
              {table.summary?.map((s) => (
                <Badge key={s.label} tone="gray">
                  {s.label}: <strong className="ml-0.5">{s.value}</strong>
                </Badge>
              ))}
            </div>
          </div>

          {table.rows.length === 0 ? (
            <EmptyState title="No data for this period" body="Try another month, week or day." />
          ) : (
            <div className="max-h-[520px] overflow-auto">
              <table className="tbl min-w-full">
                <thead>
                  <tr>
                    {table.columns.map((c, i) => (
                      <th key={c + i} className={cn(i === 0 && "sticky left-0 z-20 bg-paper")}>
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row, ri) => (
                    <tr key={ri}>
                      {row.map((cell, ci) => (
                        <td
                          key={ci}
                          className={cn(
                            "whitespace-nowrap",
                            ci === 0 && "sticky left-0 z-10 bg-white font-medium text-ink",
                            typeof cell === "number" && "text-right tabular-nums"
                          )}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="border-t border-line-soft px-3 py-2 text-[10.5px] text-muted">
            {state.settings.reportFooter} · Generated {new Date().toLocaleString("en-IN")}
          </p>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function buildReport(
  state: AppState,
  key: ReportKey,
  p: { month: string; weekAnchor: string; dayDate: string }
): ReportTable {
  const monthFirst = `${p.month}-01`;
  const summaryRows = monthAttendanceSummary(state, monthFirst);
  const employees = activeEmployees(state);
  const monthStart = startOfMonth(monthFirst);
  const monthEnd = endOfMonth(monthFirst);
  const footer = state.settings.reportFooter;

  switch (key) {
    case "monthly-attendance":
      return {
        title: "Monthly attendance summary",
        subtitle: fmtMonth(monthFirst),
        columns: ["Employee", "ID", "Scheduled", "Present", "Half day", "Absent", "Leave", "Off", "Late", "Early", "OT hrs", "Hours"],
        rows: summaryRows.map((r) => [
          r.employee.name,
          r.employee.code,
          r.scheduled,
          r.present,
          r.halfDays,
          r.absent,
          r.leave,
          r.off,
          r.late,
          r.early,
          r.overtimeHours.toFixed(1),
          r.hours.toFixed(1),
        ]),
        summary: [
          { label: "Staff", value: String(summaryRows.length) },
          { label: "Present marks", value: String(summaryRows.reduce((s, r) => s + r.present, 0)) },
          { label: "Absences", value: String(summaryRows.reduce((s, r) => s + r.absent, 0)) },
        ],
        footer,
      };

    case "leave-balances":
      return {
        title: "Individual leave balances",
        subtitle: `As of ${fmtDate(todayISO())}`,
        columns: [
          "Employee",
          "ID",
          "CL balance",
          "CL used",
          "SL balance",
          "SL used",
          "EL balance",
          "EL used",
          "LWP used",
          "Comp off available",
        ],
        rows: employees.map((e) => {
          const cl = balanceFor(state, e.id, "CL");
          const sl = balanceFor(state, e.id, "SL");
          const el = balanceFor(state, e.id, "EL");
          const lwp = balanceFor(state, e.id, "LWP");
          const co = balanceFor(state, e.id, "COMP_OFF");
          return [
            e.name,
            e.code,
            cl.balance.toFixed(1),
            cl.used.toFixed(1),
            sl.balance.toFixed(1),
            sl.used.toFixed(1),
            el.balance.toFixed(1),
            el.used.toFixed(1),
            lwp.used.toFixed(1),
            (co.adjusted - co.used).toFixed(1),
          ];
        }),
        summary: [{ label: "Employees", value: String(employees.length) }],
        footer,
      };

    case "leave-history": {
      const rows = state.leaves
        .filter((l) => l.from <= monthEnd && l.to >= monthStart)
        .sort((a, b) => (a.from < b.from ? 1 : -1));
      return {
        title: "Leave history",
        subtitle: fmtMonth(monthFirst),
        columns: ["Employee", "Type", "From", "To", "Days", "Half day", "Received", "Status", "Reason", "Decision note"],
        rows: rows.map((l) => [
          state.employees.find((e) => e.id === l.employeeId)?.name ?? "Unknown",
          leaveTypeLabel(state, l.typeId),
          fmtDate(l.from),
          fmtDate(l.to),
          leaveDays(state, l).toFixed(1),
          l.halfDay ? l.halfDaySession ?? "Yes" : "No",
          fmtDate(l.requestedOn),
          l.status,
          l.reason,
          l.decisionNote ?? "",
        ]),
        summary: [
          { label: "Records", value: String(rows.length) },
          { label: "Approved", value: String(rows.filter((l) => l.status === "Approved").length) },
          { label: "Pending", value: String(rows.filter((l) => l.status === "Pending").length) },
        ],
        footer,
      };
    }

    case "monthly-roster": {
      const days = eachDay(monthStart, monthEnd);
      return {
        title: "Monthly roster",
        subtitle: `${fmtMonth(monthFirst)} · O = opening, M = mid, C = closing`,
        columns: ["Employee", ...days.map((d) => String(Number(d.slice(8))))],
        rows: employees.map((e) => [
          e.name,
          ...days.map((d) => {
            const info = dayInfo(state, e.id, d);
            if (info.leaves.length) return leaveTypeLabel(state, info.leaves[0].typeId);
            if (info.holiday) return "HOL";
            if (info.kind === "Weekly Off") return "OFF";
            const shift = getShift(state, info.shiftIds[0]);
            if (!shift) return "—";
            return shift.name.slice(0, 3);
          }),
        ]),
        summary: [{ label: "Employees", value: String(employees.length) }],
        footer,
      };
    }

    case "weekly-allocation": {
      const weekStart = startOfWeek(p.weekAnchor);
      const days = eachDay(weekStart, addDays(weekStart, 6));
      return {
        title: "Weekly staff allocation",
        subtitle: fmtRange(weekStart, addDays(weekStart, 6)),
        columns: ["Employee", ...days.map((d) => `${WEEKDAY_SHORT[weekdayOf(d)]} ${Number(d.slice(8))}`), "Total hrs"],
        rows: employees.map((e) => {
          let total = 0;
          const cells = days.map((d) => {
            const info = dayInfo(state, e.id, d);
            if (info.leaves.length) return leaveTypeLabel(state, info.leaves[0].typeId);
            if (info.holiday) return "Holiday";
            if (info.kind === "Weekly Off") return "Weekly off";
            const shifts = info.shiftIds.map((id) => getShift(state, id)).filter(Boolean);
            if (!shifts.length) return "—";
            const hours = shifts.reduce((s, sh) => s + shiftHours(sh!), 0);
            total += hours;
            return `${shifts.map((s) => s!.name).join(" + ")} (${hours.toFixed(1)}h)`;
          });
          return [e.name, ...cells, total.toFixed(1)];
        }),
        summary: [{ label: "Week", value: fmtRange(weekStart, addDays(weekStart, 6)) }],
        footer,
      };
    }

    case "overtime":
      return {
        title: "Overtime report",
        subtitle: fmtMonth(monthFirst),
        columns: ["Employee", "ID", "Scheduled hrs", "Hours worked", "OT hours", "OT days", "Late marks"],
        rows: summaryRows
          .map((r) => {
            const otDays = eachDay(monthStart, monthEnd).filter((d) => {
              const rec = state.attendance.find((a) => a.employeeId === r.employee.id && a.date === d);
              if (!rec) return false;
              return attendanceMetrics(state, rec).overtimeHours > 0.05;
            }).length;
            return [r, otDays] as const;
          })
          .map(([r, otDays]) => [
            r.employee.name,
            r.employee.code,
            (r.scheduled * 8).toFixed(0),
            r.hours.toFixed(1),
            r.overtimeHours.toFixed(1),
            otDays,
            r.late,
          ]),
        summary: [
          { label: "Total OT", value: `${summaryRows.reduce((s, r) => s + r.overtimeHours, 0).toFixed(1)} h` },
        ],
        footer,
      };

    case "absenteeism":
      return {
        title: "Absenteeism report",
        subtitle: fmtMonth(monthFirst),
        columns: ["Employee", "Department", "Scheduled days", "Absent", "Leave days", "Attendance rate"],
        rows: summaryRows.map((r) => [
          r.employee.name,
          r.employee.department,
          r.scheduled,
          r.absent,
          r.leave,
          `${Math.round(((r.present + r.halfDays * 0.5) / Math.max(1, r.scheduled)) * 100)}%`,
        ]),
        summary: [
          { label: "Absences", value: String(summaryRows.reduce((s, r) => s + r.absent, 0)) },
          {
            label: "Average attendance",
            value: `${Math.round(
              (summaryRows.reduce((s, r) => s + r.present + r.halfDays * 0.5, 0) /
                Math.max(1, summaryRows.reduce((s, r) => s + r.scheduled, 0))) *
                100
            )}%`,
          },
        ],
        footer,
      };

    case "working-hours":
      return {
        title: "Employee working hours",
        subtitle: fmtMonth(monthFirst),
        columns: ["Employee", "ID", "Days recorded", "Total hours", "Average per day", "OT hours"],
        rows: summaryRows.map((r) => {
          const daysRecorded = state.attendance.filter(
            (a) =>
              a.employeeId === r.employee.id &&
              a.date >= monthStart &&
              a.date <= monthEnd &&
              !!a.checkIn
          ).length;
          return [
            r.employee.name,
            r.employee.code,
            daysRecorded,
            r.hours.toFixed(1),
            (r.hours / Math.max(1, daysRecorded)).toFixed(1),
            r.overtimeHours.toFixed(1),
          ];
        }),
        summary: [
          { label: "Total hours", value: `${summaryRows.reduce((s, r) => s + r.hours, 0).toFixed(0)} h` },
        ],
        footer,
      };

    case "availability": {
      const date = p.dayDate;
      const holiday = state.settings.holidays.find((h) => h.date === date);
      return {
        title: "Staff availability",
        subtitle: `${fmtDate(date)}${holiday ? ` · ${holiday.name}` : ""}`,
        columns: ["Employee", "Designation", "Department", "Status", "Shift", "Timing", "Contact"],
        rows: employees.map((e) => {
          const info = dayInfo(state, e.id, date);
          const shift = getShift(state, info.shiftIds[0]);
          const status = info.leaves.length
            ? `${leaveTypeLabel(state, info.leaves[0].typeId)} leave`
            : info.kind === "Weekly Off"
              ? "Weekly off"
              : shift
                ? "Working"
                : holiday
                  ? "Holiday"
                  : "Not rostered";
          return [
            e.name,
            e.designation,
            e.department,
            status,
            shift?.name ?? "—",
            shift ? `${shift.start} – ${shift.end}` : "—",
            e.phone,
          ];
        }),
        summary: [
          {
            label: "Working",
            value: String(
              employees.filter((e) => dayInfo(state, e.id, date).shiftIds.length > 0).length
            ),
          },
          {
            label: "Off / leave",
            value: String(
              employees.filter((e) => {
                const i = dayInfo(state, e.id, date);
                return i.kind === "Weekly Off" || i.leaves.length > 0;
              }).length
            ),
          },
        ],
        footer,
      };
    }
  }
}
