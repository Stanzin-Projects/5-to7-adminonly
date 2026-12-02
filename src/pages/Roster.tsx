import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Lock,
  LockOpen,
  MoreHorizontal,
  Plus,
  Send,
  Split,
  Trash2,
  Users,
  Wand2,
} from "lucide-react";
import { useApp } from "../lib/store";
import {
  activeEmployees,
  dayInfo,
  entriesFor,
  getShift,
  leaveTypeLabel,
  rosterConflicts,
  shiftHours,
} from "../lib/engine";
import {
  addDays,
  addMonths,
  daysInMonth,
  eachDay,
  fmtMonth,
  fmtRange,
  fmtShort,
  fmtTime,
  monthKey,
  startOfMonth,
  startOfWeek,
  todayISO,
  WEEKDAY_SHORT,
  weekdayOf,
} from "../lib/date";
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHead,
  Field,
  IconButton,
  Modal,
  PageHeader,
  Segmented,
  Select,
  cn,
  useConfirm,
} from "../components/ui";
import { TONE_SOFT } from "../components/ui";
import type { Employee, Shift } from "../types";

export default function Roster() {
  const { state, can, setRosterDay, addSplitShift, removeRosterEntry, copyWeek, publishWeek, toggleWeekLock, bulkAssign } =
    useApp();
  const confirm = useConfirm();
  const today = todayISO();
  const [view, setView] = useState<"week" | "month">("week");
  const [anchor, setAnchor] = useState(today);
  const [cell, setCell] = useState<{ employeeId: string; date: string } | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [showAllConflicts, setShowAllConflicts] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const weekStart = startOfWeek(anchor);
  const weekDays = eachDay(weekStart, addDays(weekStart, 6));
  const monthFirst = startOfMonth(anchor);
  const monthDays = eachDay(monthFirst, addDays(monthFirst, daysInMonth(monthFirst) - 1));

  const employees = activeEmployees(state);
  const locked = state.rosterMeta.lockedWeeks.includes(weekStart);
  const published = state.rosterMeta.publishedWeeks.includes(weekStart);

  const rangeFrom = view === "week" ? weekStart : monthFirst;
  const rangeTo = view === "week" ? addDays(weekStart, 6) : addDays(monthFirst, daysInMonth(monthFirst) - 1);

  const conflicts = useMemo(
    () => rosterConflicts(state, rangeFrom, rangeTo),
    [state, rangeFrom, rangeTo]
  );
  const highConflicts = conflicts.filter((c) => c.severity === "high");

  const visibleConflicts = showAllConflicts ? conflicts : conflicts.slice(0, 8);
  const cellEmployee = cell ? state.employees.find((e) => e.id === cell.employeeId) ?? null : null;

  const dayStaffing = (date: string) =>
    state.settings.shifts
      .filter((s) => s.active)
      .map((shift) => ({
        shift,
        count: employees.filter((e) => entriesFor(state, e.id, date).some((en) => en.shiftId === shift.id)).length,
      }));

  return (
    <div>
      <PageHeader
        title="Shifts"
        subtitle="Choose a shift for each person, day by day. Press Publish when the week is ready."
        actions={
          <Segmented
            value={view}
            onChange={(v) => setView(v)}
            options={[
              { value: "week", label: "Week" },
              { value: "month", label: "Month" },
            ]}
          />
        }
      />

      <div className="mb-3 flex flex-col gap-2 rounded-xl border border-line bg-white p-2.5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-1">
          <IconButton
            label="Previous"
            onClick={() => setAnchor(view === "week" ? addDays(anchor, -7) : addMonths(anchor, -1))}
          >
            <ChevronLeft size={14} />
          </IconButton>
          <div className="min-w-[170px] text-center">
            <p className="text-[12.5px] font-semibold text-ink">
              {view === "week" ? fmtRange(weekStart, addDays(weekStart, 6)) : fmtMonth(monthFirst)}
            </p>
            <p className="text-[11px] text-muted">
              {view === "week" ? "Monday to Sunday" : "Whole month"}
            </p>
          </div>
          <IconButton
            label="Next"
            onClick={() => setAnchor(view === "week" ? addDays(anchor, 7) : addMonths(anchor, 1))}
          >
            <ChevronRight size={14} />
          </IconButton>
          <Button size="sm" variant="ghost" onClick={() => setAnchor(today)}>
            Today
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
          {published ? <Badge tone="green">Published</Badge> : <Badge tone="gray">Draft</Badge>}
          {locked ? <Badge tone="amber">Locked</Badge> : null}
          {view === "week" ? (
            <Button
              size="sm"
              variant="primary"
              icon={<Send size={13} />}
              onClick={() => publishWeek(weekStart)}
              disabled={locked && published}
            >
              {published ? "Republish" : "Publish"}
            </Button>
          ) : null}
          <div className="relative">
            <Button size="sm" icon={<MoreHorizontal size={14} />} onClick={() => setMoreOpen((v) => !v)}>
              More
            </Button>
            {moreOpen ? (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMoreOpen(false)} />
                <div className="absolute right-0 z-20 mt-1.5 w-64 rounded-xl border border-line bg-white p-1 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      setBulkOpen(true);
                    }}
                    className="menu-item"
                  >
                    <Wand2 size={14} /> Assign many at once
                  </button>
                  {view === "week" ? (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          setMoreOpen(false);
                          const ok = await confirm({
                            title: "Copy the previous week?",
                            body: `This replaces all entries in the week of ${fmtShort(weekStart)} with the week before it.`,
                            confirmLabel: "Copy week",
                          });
                          if (ok) copyWeek(addDays(weekStart, -7), weekStart);
                        }}
                        disabled={locked}
                        className="menu-item disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Copy size={14} /> Copy last week
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMoreOpen(false);
                          toggleWeekLock(weekStart);
                        }}
                        className="menu-item"
                      >
                        {locked ? <LockOpen size={14} /> : <Lock size={14} />}
                        {locked ? "Unlock this week" : "Lock this week"}
                      </button>
                    </>
                  ) : null}
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2 text-[11.5px] text-muted">
        {state.settings.shifts.map((s) => (
          <span key={s.id} className="flex items-center gap-1">
            <span className={cn("h-2.5 w-2.5 rounded-sm border", TONE_SOFT[s.tone] ?? TONE_SOFT.gray)} />
            {s.name} {fmtTime(s.start)}–{fmtTime(s.end)}
          </span>
        ))}
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm border border-line bg-paper" /> Weekly off
        </span>
        {highConflicts.length ? (
          <span className="ml-auto flex items-center gap-1 font-semibold text-red">
            <AlertTriangle size={12} /> {highConflicts.length} serious problem{highConflicts.length === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>

      {view === "week" ? (
        <Card className="overflow-hidden">
          {locked ? (
            <div className="flex items-center gap-2 border-b border-amber/20 bg-amber-soft px-3 py-1.5 text-[11.5px] text-amber">
              <Lock size={12} /> This week is locked. Unlock it to make changes.
            </div>
          ) : null}
          <div className="scroll-x">
            <table className="min-w-[940px] border-collapse">
              <thead>
                <tr>
                  <th className="sticky left-0 z-20 w-[186px] border-b border-line bg-paper px-3 py-2 text-left text-[10px] font-bold tracking-wide text-muted uppercase">
                    Employee
                  </th>
                  {weekDays.map((d) => (
                    <th
                      key={d}
                      className={cn(
                        "border-b border-l border-line px-1 py-1.5 text-center",
                        d === today ? "bg-brand-soft" : "bg-paper"
                      )}
                    >
                      <div className="text-[9.5px] font-semibold tracking-wide text-muted uppercase">
                        {WEEKDAY_SHORT[weekdayOf(d)]}
                      </div>
                      <div className={cn("text-[12px] font-semibold", d === today ? "text-brand-deep" : "text-ink")}>
                        {Number(d.slice(8))}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr key={emp.id}>
                    <td className="sticky left-0 z-10 border-b border-line-soft bg-white px-3 py-1.5">
                      <div className="flex items-center gap-2">
                        <Avatar name={emp.name} photo={emp.photo} size={24} />
                        <div className="min-w-0">
                          <p className="truncate text-[11.5px] font-semibold text-ink">{emp.name}</p>
                          <p className="text-[9.5px] text-muted">{emp.designation}</p>
                        </div>
                      </div>
                    </td>
                    {weekDays.map((date) => {
                      const info = dayInfo(state, emp.id, date);
                      const shifts = info.shiftIds
                        .map((id) => getShift(state, id))
                        .filter(Boolean) as Shift[];
                      const leave = info.leaves[0];
                      const hasLeaveClash = !!leave && shifts.length > 0;
                      return (
                        <td key={date} className="border-b border-l border-line-soft p-0 align-top">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => setCell({ employeeId: emp.id, date })}
                            className={cn(
                              "group relative flex h-[54px] w-full cursor-pointer flex-col items-stretch justify-center gap-0.5 px-1 py-1 text-left transition",
                              locked && "cursor-not-allowed",
                              !locked && "hover:bg-paper",
                              date === today && "bg-brand-soft/25"
                            )}
                          >
                            {shifts.length > 0 ? (
                              shifts.slice(0, 2).map((s, i) => (
                                <span
                                  key={`${s.id}-${i}`}
                                  className={cn(
                                    "flex items-center justify-between gap-1 truncate rounded border px-1 py-0.5 text-[9.5px] font-semibold",
                                    TONE_SOFT[s.tone] ?? TONE_SOFT.gray
                                  )}
                                >
                                  <span className="truncate">{s.name}</span>
                                  <span className="text-[8.5px] font-normal opacity-80">{s.start}</span>
                                </span>
                              ))
                            ) : info.kind === "Weekly Off" ? (
                              <span className="rounded border border-line bg-paper px-1 py-0.5 text-center text-[9.5px] font-semibold text-muted">
                                Weekly off
                              </span>
                            ) : info.holiday ? (
                              <span className="rounded border border-violet/20 bg-violet-soft px-1 py-0.5 text-center text-[9.5px] font-semibold text-violet">
                                {info.holiday.name}
                              </span>
                            ) : info.kind === "Leave" ? (
                              <span className="rounded border border-blue/20 bg-blue-soft px-1 py-0.5 text-center text-[9.5px] font-semibold text-blue">
                                {leaveTypeLabel(state, info.leaves[0].typeId)}
                              </span>
                            ) : (
                              <span className="text-center text-[13px] text-muted/0 transition group-hover:text-muted">
                                +
                              </span>
                            )}
                            {shifts.length > 2 ? (
                              <span className="text-[8.5px] text-muted">+{shifts.length - 2} more</span>
                            ) : null}
                            {hasLeaveClash ? (
                              <span className="absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full bg-red" title="Rostered during approved leave" />
                            ) : null}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="sticky left-0 z-10 border-t border-line bg-paper px-3 py-2 text-[10.5px] font-bold tracking-wide text-muted uppercase">
                    People on
                  </td>
                  {weekDays.map((date) => {
                    const staffing = dayStaffing(date);
                    const total = employees.filter((e) => entriesFor(state, e.id, date).some((en) => en.shiftId)).length;
                    return (
                      <td key={date} className="border-t border-l border-line bg-paper px-1 py-1.5 text-center">
                        <p
                          className={cn(
                            "text-[11px] font-bold",
                            total < state.settings.staffing.minPerDay ? "text-red" : "text-ink"
                          )}
                        >
                          {total}
                        </p>
                        <p className="text-[8.5px] leading-tight text-muted">
                          {staffing.map((s) => `${s.shift.name[0]}${s.count}`).join(" ")}
                        </p>
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="scroll-x">
            <table className="min-w-[1100px] border-collapse">
              <thead>
                <tr>
                  <th className="sticky left-0 z-20 w-[150px] border-b border-line bg-paper px-3 py-1.5 text-left text-[10px] font-bold tracking-wide text-muted uppercase">
                    Employee
                  </th>
                  {monthDays.map((d) => (
                    <th
                      key={d}
                      className={cn(
                        "border-b border-line px-0 py-1 text-center text-[8.5px] font-semibold text-muted",
                        d === today && "bg-brand-soft text-brand-deep"
                      )}
                    >
                      {Number(d.slice(8))}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr key={emp.id}>
                    <td className="sticky left-0 z-10 border-b border-line-soft bg-white px-2 py-1">
                      <p className="truncate text-[11px] font-medium text-ink">{emp.name}</p>
                    </td>
                    {monthDays.map((d) => {
                      const info = dayInfo(state, emp.id, d);
                      const shift = getShift(state, info.shiftIds[0]);
                      const weekLocked = state.rosterMeta.lockedWeeks.includes(startOfWeek(d));
                      return (
                        <td key={d} className="border-b border-line-soft p-0">
                          <button
                            type="button"
                            disabled={weekLocked}
                            onClick={() => setCell({ employeeId: emp.id, date: d })}
                            title={`${emp.name} · ${fmtShort(d)} · ${info.kind}`}
                            className={cn(
                              "flex h-7 w-full items-center justify-center text-[8.5px] font-bold transition",
                              weekLocked ? "cursor-not-allowed" : "cursor-pointer hover:opacity-80",
                              shift
                                ? cn("border", TONE_SOFT[shift.tone] ?? TONE_SOFT.gray)
                                : info.leaves.length
                                  ? "bg-blue-soft text-blue"
                                  : info.holiday
                                    ? "bg-violet-soft text-violet"
                                    : info.kind === "Weekly Off"
                                      ? "bg-paper-deep text-ink/30"
                                      : "text-transparent hover:bg-paper"
                            )}
                          >
                            {shift
                              ? shift.name[0]
                              : info.leaves.length
                                ? leaveTypeLabel(state, info.leaves[0].typeId)
                                : info.holiday
                                  ? "H"
                                  : info.kind === "Weekly Off"
                                    ? "—"
                                    : "·"}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="px-3 py-2 text-[10.5px] text-muted">
            O = Opening, M = Mid, C = Closing. Click any cell to change the shift. Leave days are never overwritten.
          </p>
        </Card>
      )}

      <Card className="mt-3">
        <CardHead
          title="Problems to fix"
          subtitle={`${conflicts.length} to check · ${fmtRange(rangeFrom, rangeTo)}`}
          icon={<AlertTriangle size={15} />}
          action={
            conflicts.length > 8 ? (
              <button type="button" className="link text-[11.5px]" onClick={() => setShowAllConflicts((v) => !v)}>
                {showAllConflicts ? "Show less" : `Show all ${conflicts.length}`}
              </button>
            ) : null
          }
        />
        {conflicts.length === 0 ? (
          <div className="flex items-center gap-2 px-4 py-4 text-[12.5px] text-green">
            <Check size={15} /> No problems in this range.
          </div>
        ) : (
          <div className="grid gap-x-4 gap-y-1.5 px-4 py-3 sm:grid-cols-2">
            {visibleConflicts.map((c) => (
              <div key={c.id} className="flex items-start gap-2">
                <span
                  className={cn(
                    "mt-1 h-1.5 w-1.5 shrink-0 rounded-full",
                    c.severity === "high" ? "bg-red" : c.severity === "medium" ? "bg-amber" : "bg-blue"
                  )}
                />
                <div>
                  <p className="text-[11.5px] leading-snug text-ink-soft">{c.message}</p>
                  <p className="text-[9.5px] text-muted capitalize">{c.type.replace("-", " ")}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <CellEditor
        cell={cell}
        employee={cellEmployee}
        onClose={() => setCell(null)}
        onSet={(value) => {
          if (!cell) return;
          setRosterDay(cell.employeeId, cell.date, value);
          setCell(null);
        }}
        onAddSplit={(shiftId) => {
          if (!cell) return;
          addSplitShift(cell.employeeId, cell.date, shiftId);
          setCell(null);
        }}
        onRemove={(entryId) => {
          removeRosterEntry(entryId);
          setCell(null);
        }}
      />

      <BulkAssignModal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        employees={employees}
        weekStart={weekStart}
        onApply={(ids, dates, value) => {
          bulkAssign(ids, dates, value);
          setBulkOpen(false);
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */

function CellEditor({
  cell,
  employee,
  onClose,
  onSet,
  onAddSplit,
  onRemove,
}: {
  cell: { employeeId: string; date: string } | null;
  employee: Employee | null;
  onClose: () => void;
  onSet: (value: string | "off" | null) => void;
  onAddSplit: (shiftId: string) => void;
  onRemove: (entryId: string) => void;
}) {
  const { state } = useApp();
  const [splitMode, setSplitMode] = useState(false);
  if (!cell || !employee) return null;

  const info = dayInfo(state, employee.id, cell.date);
  const entries = entriesFor(state, employee.id, cell.date);
  const shiftEntries = entries.filter((e) => e.shiftId);
  const totalHours = info.shiftIds.reduce((s, id) => {
    const sh = getShift(state, id);
    return s + (sh ? shiftHours(sh) : 0);
  }, 0);

  return (
    <Modal
      open={!!cell}
      onClose={() => {
        setSplitMode(false);
        onClose();
      }}
      title={`${employee.name}`}
      subtitle={`${fmtRange(cell.date, cell.date)} · ${info.kind}`}
      width={520}
    >
      {info.leaves.length ? (
        <div className="mb-3 rounded-lg border border-blue/20 bg-blue-soft px-3 py-2 text-[11.5px] text-blue">
          On approved {leaveTypeLabel(state, info.leaves[0].typeId)} leave ({fmtRange(info.leaves[0].from, info.leaves[0].to)}). Rostering this day will raise a clash flag.
        </div>
      ) : null}
      {info.holiday ? (
        <div className="mb-3 rounded-lg border border-violet/20 bg-violet-soft px-3 py-2 text-[11.5px] text-violet">
          {info.holiday.name} — paid public holiday. Working staff earn a comp-off.
        </div>
      ) : null}

      <p className="eyebrow mb-2">Choose a shift</p>
      <div className="grid gap-2 sm:grid-cols-3">
        {state.settings.shifts
          .filter((s) => s.active)
          .map((s) => {
            const active = info.shiftIds.includes(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => (splitMode ? onAddSplit(s.id) : onSet(s.id))}
                className={cn(
                  "cursor-pointer rounded-xl border px-2.5 py-2 text-left transition hover:-translate-y-0.5",
                  active ? TONE_SOFT[s.tone] ?? TONE_SOFT.gray : "border-line bg-white hover:border-ink/25"
                )}
              >
                <p className="text-[12px] font-semibold">{s.name}</p>
                <p className="text-[10.5px] opacity-75">
                  {fmtTime(s.start)} – {fmtTime(s.end)}
                </p>
                <p className="text-[9.5px] opacity-60">{shiftHours(s).toFixed(1)}h paid</p>
              </button>
            );
          })}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => onSet("off")}>
          Set weekly off
        </Button>
        <Button size="sm" icon={<Split size={12} />} onClick={() => setSplitMode((v) => !v)}>
          {splitMode ? "Split mode on — pick a shift" : "Add split shift"}
        </Button>
        <Button size="sm" variant="ghost" icon={<Trash2 size={12} />} onClick={() => onSet(null)}>
          Clear day
        </Button>
      </div>

      {shiftEntries.length > 0 ? (
        <div className="mt-4">
          <p className="eyebrow mb-2">Entries on this day · {totalHours.toFixed(1)}h total</p>
          <div className="space-y-1.5">
            {shiftEntries.map((e) => {
              const s = getShift(state, e.shiftId);
              return (
                <div key={e.id} className="flex items-center justify-between rounded-lg border border-line bg-paper/50 px-2.5 py-1.5">
                  <span className="text-[11.5px] text-ink-soft">
                    {s?.name} · {fmtTime(s?.start)} – {fmtTime(s?.end)}
                  </span>
                  <IconButton label="Remove entry" onClick={() => onRemove(e.id)}>
                    <Trash2 size={12} />
                  </IconButton>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
      {entries.some((e) => e.isWeeklyOff) ? (
        <p className="mt-3 rounded-lg border border-line bg-paper px-3 py-1.5 text-[11.5px] text-muted">
          This day is explicitly marked as a weekly off.
        </p>
      ) : null}
    </Modal>
  );
}

/* ------------------------------------------------------------------ */

function BulkAssignModal({
  open,
  onClose,
  employees,
  weekStart,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  employees: Employee[];
  weekStart: string;
  onApply: (ids: string[], dates: string[], value: string | "off" | null) => void;
}) {
  const { state } = useApp();
  const [selected, setSelected] = useState<string[]>([]);
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [value, setValue] = useState<string>("sh-open");

  const dates = eachDay(weekStart, addDays(weekStart, 6)).filter((d) => days.includes(weekdayOf(d)));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assign many at once"
      subtitle={`Week of ${fmtRange(weekStart, addDays(weekStart, 6))}`}
      width={560}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={!selected.length || !dates.length}
            onClick={() => onApply(selected, dates, value)}
          >
            Apply to {selected.length} staff · {dates.length} days
          </Button>
        </>
      }
    >
      <div className="mb-3">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="label mb-0">Employees</span>
          <button
            type="button"
            className="link text-[11px]"
            onClick={() => setSelected(selected.length === employees.length ? [] : employees.map((e) => e.id))}
          >
            {selected.length === employees.length ? "Clear all" : "Select all"}
          </button>
        </div>
        <div className="max-h-48 overflow-y-auto rounded-lg border border-line">
          {employees.map((e) => (
            <label
              key={e.id}
              className="flex cursor-pointer items-center gap-2 border-b border-line-soft px-2.5 py-1.5 last:border-b-0 hover:bg-paper"
            >
              <input
                type="checkbox"
                className="accent-brand"
                checked={selected.includes(e.id)}
                onChange={(ev) =>
                  setSelected((prev) => (ev.target.checked ? [...prev, e.id] : prev.filter((id) => id !== e.id)))
                }
              />
              <Avatar name={e.name} photo={e.photo} size={20} />
              <span className="text-[11.5px] text-ink">{e.name}</span>
              <span className="ml-auto text-[10px] text-muted">{e.department}</span>
            </label>
          ))}
        </div>
      </div>

      <Field label="Days of the week">
        <div className="flex flex-wrap gap-1.5">
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]))}
              className={cn(
                "cursor-pointer rounded-lg border px-2.5 py-1 text-[11.5px] font-semibold transition",
                days.includes(d) ? "border-ink bg-ink text-paper" : "border-line bg-white text-muted hover:border-ink/30"
              )}
            >
              {WEEKDAY_SHORT[d]}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Assign" className="mt-3">
        <Select value={value} onChange={(e) => setValue(e.target.value)}>
          {state.settings.shifts
            .filter((s) => s.active)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({fmtTime(s.start)} – {fmtTime(s.end)})
              </option>
            ))}
          <option value="off">Weekly off</option>
          <option value="clear">Clear / unassigned</option>
        </Select>
      </Field>
      <p className="mt-2 text-[11px] text-muted">
        Existing entries for the selected staff and days are replaced. Locked weeks still need to be unlocked first.
      </p>
    </Modal>
  );
}
