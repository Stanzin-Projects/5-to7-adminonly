import { useMemo, useState } from "react";
import { AlertTriangle, CalendarOff, ChevronLeft, ChevronRight, History, Moon, Sun } from "lucide-react";
import { useApp } from "../lib/store";
import { activeEmployees, entriesFor, isWeeklyOff, weeklyOffCounts, DAY_NAMES } from "../lib/engine";
import {
  addDays,
  eachDay,
  fmtDate,
  fmtRange,
  fmtShort,
  fmtStamp,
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
  IconButton,
  PageHeader,
  StatCard,
  cn,
  useConfirm,
} from "../components/ui";

export default function WeeklyOffs() {
  const { state, setRosterDay } = useApp();
  const confirm = useConfirm();
  const today = todayISO();
  const [anchor, setAnchor] = useState(today);

  const weekStart = startOfWeek(anchor);
  const days = eachDay(weekStart, addDays(weekStart, 6));
  const employees = activeEmployees(state);
  const maxOff = state.settings.weeklyOff.maxOffPerDay;
  const counts = useMemo(() => weeklyOffCounts(state, weekStart, addDays(weekStart, 6)), [state, weekStart]);
  const totalOff = counts.reduce((s, c) => s + c.count, 0);
  const overDays = counts.filter((c) => c.count > maxOff);
  const locked = state.rosterMeta.lockedWeeks.includes(weekStart);

  const history = state.audit
    .filter((a) => a.entity === "Roster")
    .slice(0, 12);

  async function toggle(employeeId: string, date: string) {
    const emp = state.employees.find((e) => e.id === employeeId);
    if (!emp || locked) return;
    const off = isWeeklyOff(state, employeeId, date);

    if (!off) {
      const dayCount = counts.find((c) => c.date === date)?.count ?? 0;
      if (dayCount + 1 > maxOff) {
        const ok = await confirm({
          title: "Too many staff off on one day",
          body: `${dayCount} staff are already off on ${fmtShort(date)} and the limit is ${maxOff}. Adding another will leave the floor short. Continue anyway?`,
          confirmLabel: "Set weekly off",
          tone: "danger",
        });
        if (!ok) return;
      }
      setRosterDay(employeeId, date, "off");
    } else {
      const recent = state.roster
        .filter((r) => r.employeeId === employeeId && r.shiftId)
        .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
      const shiftId = recent?.shiftId ?? state.settings.shifts.find((s) => s.active)?.id ?? null;
      setRosterDay(employeeId, date, shiftId);
    }
  }

  return (
    <div>
      <PageHeader
        title="Weekly offs"
        subtitle="Everyone's weekly day off, and how many people are off each day."
        actions={
          <div className="flex items-center gap-1">
            <IconButton label="Previous week" onClick={() => setAnchor(addDays(anchor, -7))}>
              <ChevronLeft size={14} />
            </IconButton>
            <span className="min-w-[170px] text-center text-[12.5px] font-semibold">
              {fmtRange(weekStart, addDays(weekStart, 6))}
            </span>
            <IconButton label="Next week" onClick={() => setAnchor(addDays(anchor, 7))}>
              <ChevronRight size={14} />
            </IconButton>
            <Button size="sm" variant="ghost" onClick={() => setAnchor(today)}>
              This week
            </Button>
          </div>
        }
      />

      <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatCard label="Weekly offs this week" value={totalOff} tone="blue" icon={<CalendarOff size={13} />} />
        <StatCard label="Limit per day" value={maxOff} tone="gray" hint="editable in settings" />
        <StatCard
          label="Days over limit"
          value={overDays.length}
          tone={overDays.length ? "red" : "green"}
          icon={<AlertTriangle size={13} />}
        />
        <StatCard
          label="Working days"
          value={state.settings.workingDays.length}
          tone="gray"
          hint="days the café operates"
        />
      </div>

      <Card className="mb-3">
        <CardHead
          title="Rest day distribution"
          subtitle="Hover a day to see who is off"
          icon={<Moon size={15} />}
          action={<Badge tone={overDays.length ? "amber" : "green"}>{overDays.length ? "Rebalance needed" : "Balanced"}</Badge>}
        />
        <div className="grid grid-cols-7 gap-1.5 p-3">
          {counts.map((c) => {
            const over = c.count > maxOff;
            return (
              <div
                key={c.date}
                title={c.employees.map((e) => e.name).join(", ") || "Nobody off"}
                className={cn(
                  "rounded-lg border px-1.5 py-2 text-center",
                  over ? "border-red/25 bg-red-soft" : "border-line bg-paper/50"
                )}
              >
                <p className="text-[9.5px] font-semibold tracking-wide text-muted uppercase">
                  {WEEKDAY_SHORT[weekdayOf(c.date)]}
                </p>
                <p className="text-[15px] font-semibold text-ink">{c.count}</p>
                <div className="mt-1 h-1 overflow-hidden rounded-full bg-white">
                  <div
                    className={cn("h-full", over ? "bg-red" : "bg-blue/60")}
                    style={{ width: `${Math.min(100, (c.count / Math.max(1, maxOff)) * 100)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card>
        <CardHead
          title="Team weekly offs"
          subtitle={`Click a day to switch between weekly off and working · ${fmtDate(weekStart)}`}
          icon={<Sun size={15} />}
          action={locked ? <Badge tone="amber">Week locked</Badge> : null}
        />
        <div className="scroll-x">
          <table className="tbl min-w-[820px]">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Default off</th>
                {days.map((d) => (
                  <th key={d} className={cn("text-center", d === today && "bg-brand-soft text-brand-deep")}>
                    {WEEKDAY_SHORT[weekdayOf(d)]} {Number(d.slice(8))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {employees.map((emp) => (
                <tr key={emp.id}>
                  <td>
                    <div className="flex items-center gap-2">
                      <Avatar name={emp.name} photo={emp.photo} size={26} />
                      <div>
                        <p className="text-[12px] font-medium text-ink">{emp.name}</p>
                        <p className="text-[10px] text-muted">{emp.designation}</p>
                      </div>
                    </div>
                  </td>
                  <td className="text-[11.5px] text-muted">
                    {emp.weeklyOffDay === "rotating" ? "Rotating" : DAY_NAMES[emp.weeklyOffDay]}
                  </td>
                  {days.map((d) => {
                    const off = isWeeklyOff(state, emp.id, d);
                    const explicit = entriesFor(state, emp.id, d).some((e) => e.isWeeklyOff);
                    const working = entriesFor(state, emp.id, d).some((e) => e.shiftId);
                    return (
                      <td key={d} className="text-center">
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => toggle(emp.id, d)}
                          className={cn(
                            "inline-flex h-7 w-9 cursor-pointer items-center justify-center rounded-md border text-[10px] font-semibold transition",
                            locked && "cursor-not-allowed opacity-60",
                            off
                              ? "border-blue/25 bg-blue-soft text-blue hover:bg-blue/15"
                              : working
                                ? "border-green/20 bg-green-soft text-green hover:bg-green/15"
                                : "border-dashed border-line bg-white text-muted hover:border-ink/25"
                          )}
                          title={
                            off
                              ? `Weekly off${explicit ? " (set for this week)" : " (default)"}`
                              : working
                                ? "Working — click to set a weekly off"
                                : "Not rostered — click to set a weekly off"
                          }
                        >
                          {off ? "OFF" : working ? "ON" : "—"}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid gap-2 border-t border-line-soft px-4 py-3 text-[11px] text-muted sm:grid-cols-3">
          <p>
            <strong className="text-ink-soft">Weekly off</strong> is a paid rest day. It is never deducted from a leave
            balance.
          </p>
          <p>
            <strong className="text-ink-soft">Paid leave</strong> (CL, SL, EL) is deducted from the employee's balance
            and shown on the calendar.
          </p>
          <p>
            <strong className="text-ink-soft">Unpaid leave (LWP)</strong> is tracked separately and does not use a
            balance.
          </p>
        </div>
      </Card>

      <Card className="mt-3">
        <CardHead title="Weekly off change history" subtitle="Every roster change is kept in the audit trail" icon={<History size={15} />} />
        {history.length === 0 ? (
          <p className="px-4 py-4 text-[12px] text-muted">No roster changes recorded yet.</p>
        ) : (
          <div className="divide-y divide-line-soft">
            {history.map((h) => (
              <div key={h.id} className="flex flex-col gap-0.5 px-4 py-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[11.5px] text-ink-soft">{h.detail}</p>
                <p className="text-[10px] text-muted">
                  {h.by} · {fmtStamp(h.at)}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
