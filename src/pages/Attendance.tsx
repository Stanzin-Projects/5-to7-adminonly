import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  FileText,
  Pencil,
  Timer,
  Wand2,
} from "lucide-react";
import { useApp } from "../lib/store";
import {
  attendanceFor,
  attendanceMetrics,
  dayInfo,
  getShift,
  leaveTypeLabel,
  monthAttendanceSummary,
} from "../lib/engine";
import {
  addDays,
  addMonths,
  fmtDate,
  fmtDayDate,
  fmtHours,
  fmtMonth,
  fmtTime,
  monthKey,
  startOfMonth,
  todayISO,
} from "../lib/date";
import { exportCSV, exportPDF } from "../lib/export";
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  IconButton,
  Modal,
  PageHeader,
  Select,
  StatCard,
  StatusBadge,
  Tabs,
  TextArea,
  TextInput,
  cn,
} from "../components/ui";
import type { AttendanceRecord, AttendanceStatus, Employee } from "../types";

const STATUSES: AttendanceStatus[] = ["Present", "Absent", "Half Day", "Leave", "Weekly Off", "Holiday"];

export default function Attendance() {
  const { state, can, autoFillAttendance } = useApp();
  const [tab, setTab] = useState<"daily" | "monthly">("daily");
  const [date, setDate] = useState(todayISO());
  const [month, setMonth] = useState(monthKey(todayISO()));
  const [editing, setEditing] = useState<Employee | null>(null);

  const employees = state.employees.filter((e) => !e.archived && e.status === "Active");
  const rows = employees.map((employee) => {
    const info = dayInfo(state, employee.id, date);
    const record = attendanceFor(state, employee.id, date);
    const metrics = record ? attendanceMetrics(state, record) : null;
    const expected: AttendanceStatus = info.leaves.length
      ? "Leave"
      : info.kind === "Weekly Off"
        ? "Weekly Off"
        : info.holiday
          ? "Holiday"
          : info.shiftIds.length
            ? "Present"
            : "Absent";
    return { employee, info, record, metrics, expected };
  });

  const summary = monthAttendanceSummary(state, `${month}-01`);
  const present = rows.filter((r) => r.record?.status === "Present" || r.record?.status === "Half Day").length;
  const absent = rows.filter((r) => r.record?.status === "Absent" || (!r.record && r.expected === "Absent")).length;
  const late = rows.filter((r) => (r.metrics?.lateMinutes ?? 0) > 0).length;
  const overtime = rows.reduce((s, r) => s + (r.metrics?.overtimeHours ?? 0), 0);
  const onLeave = rows.filter((r) => r.info.leaves.length > 0).length;
  const marked = rows.filter((r) => r.record).length;

  const monthTotals = useMemo(() => {
    return summary.reduce(
      (acc, r) => ({
        present: acc.present + r.present,
        absent: acc.absent + r.absent,
        late: acc.late + r.late,
        overtime: acc.overtime + r.overtimeHours,
        hours: acc.hours + r.hours,
      }),
      { present: 0, absent: 0, late: 0, overtime: 0, hours: 0 }
    );
  }, [summary]);

  function monthlyTable() {
    return {
      title: "Monthly attendance summary",
      subtitle: fmtMonth(`${month}-01`),
      columns: [
        "Employee",
        "ID",
        "Scheduled",
        "Present",
        "Half days",
        "Absent",
        "Leave",
        "Weekly off",
        "Late",
        "Early out",
        "OT hours",
        "Hours worked",
      ],
      rows: summary.map((r) => [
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
        { label: "Staff", value: String(summary.length) },
        { label: "Present marks", value: String(monthTotals.present) },
        { label: "Absences", value: String(monthTotals.absent) },
        { label: "OT hours", value: monthTotals.overtime.toFixed(1) },
      ],
      footer: state.settings.reportFooter,
    };
  }

  return (
    <div>
      <PageHeader
        title="Attendance"
        subtitle="Mark who came in, who was late and who did not come. Corrections are kept on record."
        actions={
          <>
            {can("reports.view") ? (
              <>
                <Button icon={<Download size={14} />} onClick={() => exportCSV(`5to7-attendance-${month}`, monthlyTable())}>
                  Excel
                </Button>
                <Button icon={<FileText size={14} />} onClick={() => exportPDF(`5to7-attendance-${month}`, monthlyTable(), state.settings.company.name)}>
                  PDF
                </Button>
              </>
            ) : null}
          </>
        }
      />

      <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatCard label="Came in" value={present} tone="green" hint={`${marked} of ${rows.length} marked`} />
        <StatCard label="Absent" value={absent} tone={absent ? "red" : "gray"} />
        <StatCard label="Late" value={late} tone={late ? "amber" : "gray"} icon={<Timer size={13} />} />
        <StatCard label="On leave" value={onLeave} tone="violet" />
      </div>

      <Card>
        <div className="px-3 pt-2">
          <Tabs
            tabs={[
              { value: "daily", label: "Daily" },
              { value: "monthly", label: "Monthly" },
            ]}
            value={tab}
            onChange={(v) => setTab(v as typeof tab)}
          />
        </div>

        {tab === "daily" ? (
          <>
            <div className="flex flex-col gap-2 border-b border-line-soft p-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-1">
                <IconButton label="Previous day" onClick={() => setDate(addDays(date, -1))}>
                  <ChevronLeft size={14} />
                </IconButton>
                <TextInput
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value || todayISO())}
                  className="w-[150px]"
                />
                <IconButton label="Next day" onClick={() => setDate(addDays(date, 1))}>
                  <ChevronRight size={14} />
                </IconButton>
                <Button size="sm" variant="ghost" onClick={() => setDate(todayISO())}>
                  Today
                </Button>
              </div>
              <p className="text-[12px] font-medium text-ink-soft sm:ml-2">{fmtDayDate(date)}</p>
              <div className="flex items-center gap-1.5 sm:ml-auto">
                <Button size="sm" icon={<Wand2 size={13} />} onClick={() => autoFillAttendance(date)}>
                  Fill from shifts
                </Button>
              </div>
            </div>

            {rows.length === 0 ? (
              <EmptyState title="No active employees" body="Add employees to the directory to record attendance." />
            ) : (
              <div className="scroll-x">
                <table className="tbl min-w-[780px]">
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Shift</th>
                      <th>In / out</th>
                      <th>Status</th>
                      <th className="text-right">Hours</th>
                      <th className="text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ employee, info, record, metrics, expected }) => {
                      const shift = getShift(state, info.shiftIds[0]);
                      return (
                        <tr key={employee.id} className="cursor-pointer" onClick={() => setEditing(employee)}>
                          <td>
                            <div className="flex items-center gap-2">
                              <Avatar name={employee.name} photo={employee.photo} size={26} />
                              <div>
                                <p className="text-[12px] font-semibold text-ink">{employee.name}</p>
                                <p className="text-[10px] text-muted">{employee.designation}</p>
                              </div>
                            </div>
                          </td>
                          <td className="text-[11px] whitespace-nowrap text-ink-soft">
                            {shift ? (
                              <>
                                <p className="font-medium">{shift.name}</p>
                                <p className="text-[10px] text-muted">
                                  {fmtTime(shift.start)} – {fmtTime(shift.end)}
                                </p>
                              </>
                            ) : info.leaves.length ? (
                              <span className="text-violet">{leaveTypeLabel(state, info.leaves[0].typeId)}</span>
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap">
                            {record?.checkIn ? (
                              <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                                <span className={cn(metrics && metrics.lateMinutes > 0 ? "font-semibold text-red" : "text-ink-soft")}>
                                  {fmtTime(record.checkIn)}
                                </span>
                                <span className="text-muted">–</span>
                                {record.checkOut ? (
                                  <span
                                    className={cn(
                                      metrics && metrics.earlyMinutes > 0 ? "font-semibold text-amber" : "text-ink-soft"
                                    )}
                                  >
                                    {fmtTime(record.checkOut)}
                                  </span>
                                ) : (
                                  <Badge tone="green">On duty</Badge>
                                )}
                                {metrics && metrics.lateMinutes > 0 ? (
                                  <Badge tone="red">Late {metrics.lateMinutes}m</Badge>
                                ) : null}
                                {metrics && metrics.earlyMinutes > 0 ? (
                                  <Badge tone="amber">Early {metrics.earlyMinutes}m</Badge>
                                ) : null}
                                {metrics && metrics.overtimeHours > 0.05 ? (
                                  <Badge tone="violet">OT {fmtHours(metrics.overtimeHours)}</Badge>
                                ) : null}
                              </div>
                            ) : (
                              <span className="text-[12px] text-muted">Not marked</span>
                            )}
                          </td>
                          <td>
                            {record ? (
                              <StatusBadge status={record.status} />
                            ) : (
                              <span className="text-[12px] text-muted italic">{expected}</span>
                            )}
                          </td>
                          <td className="text-right text-[12px] text-ink-soft">
                            {metrics?.workedHours != null ? fmtHours(metrics.workedHours) : "—"}
                          </td>
                          <td>
                            <div className="flex items-center justify-end gap-1">
                              {record && record.corrections.length > 0 ? (
                                <Badge tone="gray">{record.corrections.length}</Badge>
                              ) : null}
                              <IconButton label="Record attendance">
                                <Pencil size={12} />
                              </IconButton>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="px-3 py-2 text-[11.5px] text-muted">
              Late means more than {state.settings.staffing.lateGraceMinutes} minutes after the shift starts. Overtime
              today {fmtHours(overtime)} · hours logged {fmtHours(rows.reduce((s, r) => s + (r.metrics?.workedHours ?? 0), 0))}.
            </p>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2 border-b border-line-soft p-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-1">
                <IconButton label="Previous month" onClick={() => setMonth(monthKey(addMonths(`${month}-01`, -1)))}>
                  <ChevronLeft size={14} />
                </IconButton>
                <span className="min-w-[124px] text-center text-[12.5px] font-semibold">{fmtMonth(`${month}-01`)}</span>
                <IconButton label="Next month" onClick={() => setMonth(monthKey(addMonths(`${month}-01`, 1)))}>
                  <ChevronRight size={14} />
                </IconButton>
              </div>
              <div className="flex flex-wrap gap-3 text-[12px] text-muted sm:ml-3">
                <span>Present {monthTotals.present}</span>
                <span>Absent {monthTotals.absent}</span>
                <span>Late {monthTotals.late}</span>
                <span>OT {fmtHours(monthTotals.overtime)}</span>
                <span>Hours {fmtHours(monthTotals.hours)}</span>
              </div>
            </div>
            <div className="scroll-x">
              <table className="tbl min-w-[900px]">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th className="text-right">Scheduled</th>
                    <th className="text-right">Present</th>
                    <th className="text-right">Half day</th>
                    <th className="text-right">Absent</th>
                    <th className="text-right">Leave</th>
                    <th className="text-right">Weekly off</th>
                    <th className="text-right">Late</th>
                    <th className="text-right">Early</th>
                    <th className="text-right">OT</th>
                    <th className="text-right">Hours</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.map((r) => (
                    <tr key={r.employee.id}>
                      <td>
                        <div className="flex items-center gap-2">
                          <Avatar name={r.employee.name} photo={r.employee.photo} size={24} />
                          <div>
                            <p className="text-[12px] font-medium text-ink">{r.employee.name}</p>
                            <p className="text-[10px] text-muted">{r.employee.department}</p>
                          </div>
                        </div>
                      </td>
                      <td className="text-right text-[11.5px]">{r.scheduled}</td>
                      <td className="text-right text-[11.5px] font-semibold text-green">{r.present}</td>
                      <td className="text-right text-[11.5px]">{r.halfDays}</td>
                      <td className="text-right text-[11.5px] font-semibold text-red">{r.absent}</td>
                      <td className="text-right text-[11.5px]">{r.leave}</td>
                      <td className="text-right text-[11.5px] text-muted">{r.off}</td>
                      <td className="text-right text-[11.5px]">{r.late}</td>
                      <td className="text-right text-[11.5px]">{r.early}</td>
                      <td className="text-right text-[11.5px]">{r.overtimeHours.toFixed(1)}</td>
                      <td className="text-right text-[11.5px] font-medium">{fmtHours(r.hours)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="px-3 py-2 text-[10.5px] text-muted">
              Summary covers {fmtDate(startOfMonth(`${month}-01`))} to {fmtDate(todayISO())}. Export the Excel or PDF
              copy from the top of the page.
            </p>
          </>
        )}
      </Card>

      <AttendanceModal employee={editing} date={date} onClose={() => setEditing(null)} />
    </div>
  );
}

/* ------------------------------------------------------------------ */

function AttendanceModal({
  employee,
  date,
  onClose,
}: {
  employee: Employee | null;
  date: string;
  onClose: () => void;
}) {
  const { state, saveAttendance } = useApp();
  const record = employee ? attendanceFor(state, employee.id, date) : undefined;
  const info = employee ? dayInfo(state, employee.id, date) : null;
  const shift = getShift(state, info?.shiftIds[0]);

  const [status, setStatus] = useState<AttendanceStatus>("Present");
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!employee) return;
    setStatus(record?.status ?? (info?.leaves.length ? "Leave" : info?.kind === "Weekly Off" ? "Weekly Off" : "Present"));
    setCheckIn(record?.checkIn ?? shift?.start ?? "");
    setCheckOut(record?.checkOut ?? "");
    setNote(record?.note ?? "");
    setReason("");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employee?.id, date, record?.id]);

  if (!employee) return null;

  const changed =
    !!record &&
    (record.status !== status || record.checkIn !== checkIn || record.checkOut !== checkOut || record.note !== note);

  const preview: AttendanceRecord = {
    id: "preview",
    employeeId: employee.id,
    date,
    status,
    checkIn,
    checkOut,
    note,
    corrections: [],
    updatedAt: "",
    updatedBy: "",
  };
  const metrics = attendanceMetrics(state, preview);

  const submit = () => {
    if (changed && reason.trim().length < 3) {
      setError("Add a reason for the correction — it is stored in the audit history.");
      return;
    }
    saveAttendance(
      { employeeId: employee.id, date, status, checkIn, checkOut, note },
      changed ? reason.trim() : reason.trim() || undefined
    );
    onClose();
  };

  return (
    <Modal
      open={!!employee}
      onClose={onClose}
      title={employee.name}
      subtitle={`${fmtDayDate(date)}${shift ? ` · ${shift.name} ${fmtTime(shift.start)} – ${fmtTime(shift.end)}` : ""}`}
      width={560}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit}>
            Save attendance
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Status">
          <Select value={status} onChange={(e) => setStatus(e.target.value as AttendanceStatus)}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex items-end">
          <Button
            size="sm"
            className="mb-1"
            icon={<Clock size={12} />}
            onClick={() => {
              if (shift) {
                setCheckIn(shift.start);
                setCheckOut(shift.end);
              }
            }}
            disabled={!shift}
          >
            Use shift times
          </Button>
        </div>
        <Field label="Check-in">
          <TextInput type="time" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
        </Field>
        <Field label="Check-out">
          <TextInput type="time" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
        </Field>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["Hours", metrics.workedHours != null ? fmtHours(metrics.workedHours) : "—"],
          ["Late", metrics.lateMinutes ? `${metrics.lateMinutes}m` : "—"],
          ["Early out", metrics.earlyMinutes ? `${metrics.earlyMinutes}m` : "—"],
          ["Overtime", metrics.overtimeHours > 0 ? fmtHours(metrics.overtimeHours) : "—"],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border border-line bg-paper/60 px-2.5 py-1.5">
            <p className="text-[9.5px] font-semibold tracking-wide text-muted uppercase">{label}</p>
            <p className="text-[13px] font-semibold text-ink">{value}</p>
          </div>
        ))}
      </div>

      <Field label="Note" className="mt-3">
        <TextInput value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Informed about a traffic delay" />
      </Field>

      <Field
        label={changed ? "Reason for correction (required)" : "Reason (optional)"}
        className="mt-3"
        hint="Every manual change keeps the previous value, the new value, the reason and your name."
      >
        <TextArea
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Forgot to punch out — verified with the closing checklist"
        />
      </Field>

      {record && record.corrections.length > 0 ? (
        <div className="mt-3">
          <p className="eyebrow mb-1.5">Correction history</p>
          <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-line">
            {[...record.corrections].reverse().map((c, i) => (
              <div key={i} className="border-b border-line-soft px-2.5 py-1.5 last:border-b-0">
                <p className="text-[11px] text-ink-soft">
                  <span className="font-semibold capitalize">{c.field}</span> {c.from} → {c.to}
                </p>
                <p className="text-[10px] text-muted">
                  {c.reason} · {c.by} · {new Date(c.at).toLocaleString("en-IN")}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {error ? (
        <p className="mt-3 flex items-center gap-1.5 rounded-lg border border-red/20 bg-red-soft px-3 py-2 text-[12px] text-red">
          <AlertTriangle size={13} /> {error}
        </p>
      ) : null}
    </Modal>
  );
}
